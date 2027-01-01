"""账号认证与用户数据云同步接口。

- 认证基于 Django Session + CSRF Cookie（同源部署，无 Token 存储风险）
- 写接口必须携带 `X-CSRFToken`；前端先 GET /api/auth/csrf/ 拿 Cookie
- 错题本与打印记录按账号存在服务端，由客户端以「全量替换」方式同步
"""

import hmac
import json
import logging
import re
import secrets
import time
from datetime import timedelta
from functools import wraps
from hashlib import sha256

from django.conf import settings
from django.contrib.auth import (
    authenticate,
    login as auth_login,
    logout as auth_logout,
    update_session_auth_hash,
)
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.mail import EmailMultiAlternatives, mailers
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import F
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils import timezone
from django.utils.html import escape
from django.views.decorators.csrf import ensure_csrf_cookie

from .models import AuthToken, PhoneCode, PrintRecord, UserProfile, WrongBookItem
from .sms import is_console_backend, send_sms

logger = logging.getLogger(__name__)

MAX_BODY_BYTES = 3_000_000
VERIFY_TOKEN_TTL = 24 * 3600
RESET_TOKEN_TTL = 30 * 60
TOKEN_MIN_LEN = 20
TOKEN_MAX_LEN = 200
EMAIL_VERIFY_SUBJECT = '【习题练习】请验证你的邮箱'
PASSWORD_RESET_SUBJECT = '【习题练习】重置密码'
MAX_WRONG_ITEMS = 5000
MAX_WRONG_ID_LEN = 80
MAX_PRINT_RECORDS = 80
MAX_RECORD_BYTES = 2_500_000
MAX_PASSWORD_LEN = 128
USERNAME_RE = re.compile(r'^[A-Za-z0-9_\u4e00-\u9fff]{3,20}$')
PHONE_RE = re.compile(r'^1[3-9]\d{9}$')
PHONE_CODE_TTL = 5 * 60
PHONE_CODE_LEN = 6
PHONE_CODE_MAX_ATTEMPTS = 5
PHONE_CODE_COOLDOWN = 60
PHONE_CODE_DAILY_LIMIT = 5
PHONE_SMS_PREFIX = '【习题练习】'
FORBIDDEN_KEYS = frozenset({'__proto__', 'constructor', 'prototype'})
QUERY_KEY_RE = re.compile(r'^[a-zA-Z][a-zA-Z0-9_-]{0,24}$')
JSON_KEY_RE = re.compile(r'^[\w #.\-]{1,80}$')
TEMPLATE_PATH_RE = re.compile(r'^/templates/[a-z0-9-]{1,40}$')
ALLOWED_PATHS = frozenset({
    '/', '/math', '/chinese', '/english',
    '/math/paper', '/chinese/paper', '/english/paper',
    '/math/arith', '/chinese/hanzi', '/templates', '/contact',
})
GRADE_CHOICES = {1, 2, 3, 4, 5, 6}


class ApiException(Exception):
    def __init__(self, message, status=400, errors=None):
        super().__init__(message)
        self.message = message
        self.status = status
        self.errors = errors


def _json(payload, status=200):
    return JsonResponse(payload, status=status, json_dumps_params={'ensure_ascii': False})


def api_view(methods, auth=False):
    """统一方法检查、登录检查与错误响应格式的轻量 API 装饰器。"""

    def decorator(fn):
        @wraps(fn)
        def wrapped(request, *args, **kwargs):
            if request.method not in methods:
                return _json({'error': '不支持的请求方法'}, 405)
            if auth and not request.user.is_authenticated:
                return _json({'error': '请先登录'}, 401)
            try:
                return fn(request, *args, **kwargs)
            except ApiException as exc:
                body = {'error': exc.message}
                if exc.errors:
                    body['errors'] = exc.errors
                return _json(body, exc.status)

        return wrapped

    return decorator


def _read_json(request):
    body = request.body
    if len(body) > MAX_BODY_BYTES:
        raise ApiException('请求内容过大', 413)
    if not body:
        raise ApiException('请求内容不能为空')
    try:
        data = json.loads(body.decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise ApiException('请求内容不是有效的 JSON')
    if not isinstance(data, dict):
        raise ApiException('请求内容必须是 JSON 对象')
    return data


def _client_ip(request):
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '')
    if forwarded:
        return forwarded.split(',')[0].strip()[:64] or 'unknown'
    return (request.META.get('REMOTE_ADDR') or 'unknown')[:64]


def _too_many(key, limit, window):
    """滑窗限流：同一 key 在 window 秒内最多 limit 次，返回 True 表示超限。"""
    now = time.time()
    hits = cache.get(key)
    if not isinstance(hits, list):
        hits = []
    hits = [t for t in hits if isinstance(t, (int, float)) and now - t < window]
    if len(hits) >= limit:
        return True
    hits.append(now)
    cache.set(key, hits, window)
    return False


def _rate_limit(request, scope, limit, window):
    return _too_many(f'rl:{scope}:ip:{_client_ip(request)}', limit, window)


def _serialize_user(user):
    profile, _ = UserProfile.objects.get_or_create(user=user)
    joined = timezone.localtime(user.date_joined).strftime('%Y-%m-%d') if user.date_joined else ''
    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'emailVerified': bool(user.email and profile.email_verified),
        'phone': profile.phone,
        'phoneVerified': bool(profile.phone and profile.phone_verified),
        'nickname': profile.nickname,
        'grade': profile.grade,
        'isStaff': bool(user.is_staff),
        'dateJoined': joined,
    }


def _check_email(email, errors):
    if not email:
        return
    if len(email) > 254:
        errors['email'] = '邮箱过长'
        return
    try:
        validate_email(email)
    except ValidationError:
        errors['email'] = '邮箱格式不正确'


def _normalize_phone(raw):
    """规范化手机号：去空格/连字符/括号，去掉 +86 / 86 前缀。"""
    value = re.sub(r'[\s\-()]', '', str(raw or ''))
    if value.startswith('+86'):
        value = value[3:]
    elif value.startswith('86') and len(value) == 13:
        value = value[2:]
    return value


def _check_phone(phone, errors, field='phone'):
    if not phone:
        errors[field] = '请填写手机号'
    elif not PHONE_RE.match(phone):
        errors[field] = '请输入正确的 11 位手机号'


def _phone_taken(phone, exclude_user_id=None):
    qs = UserProfile.objects.filter(phone=phone)
    if exclude_user_id:
        qs = qs.exclude(user_id=exclude_user_id)
    return qs.exists()


def _parse_grade(value, errors):
    """年级允许为空（None / ''），否则必须是 1–6 的整数。"""
    if value is None or value == '':
        return None
    if isinstance(value, bool):
        errors['grade'] = '年级格式不正确'
        return None
    try:
        grade = int(value)
    except (TypeError, ValueError):
        errors['grade'] = '年级格式不正确'
        return None
    if grade not in GRADE_CHOICES:
        errors['grade'] = '年级需在 1–6 之间'
        return None
    return grade


# ---------------------------------------------------------------------------
# 邮箱验证 / 找回密码：令牌与邮件
# ---------------------------------------------------------------------------

def _token_hash(raw):
    return sha256(raw.encode('utf-8')).hexdigest()


def _valid_token_format(raw):
    return isinstance(raw, str) and TOKEN_MIN_LEN <= len(raw) <= TOKEN_MAX_LEN


def _new_token(user, purpose, email='', ttl=3600):
    """签发一次性令牌（仅返回明文，库里只存哈希）；同一用户同用途只保留最新一枚。"""
    now = timezone.now()
    AuthToken.objects.filter(user=user, purpose=purpose, used_at__isnull=True).delete()
    AuthToken.objects.filter(user=user, expires_at__lt=now - timedelta(days=1)).delete()
    raw = secrets.token_urlsafe(32)
    AuthToken.objects.create(
        user=user,
        purpose=purpose,
        token_hash=_token_hash(raw),
        email=(email or '')[:254],
        expires_at=now + timedelta(seconds=ttl),
    )
    return raw


def _site_url(request):
    configured = (getattr(settings, 'SITE_URL', '') or '').strip().rstrip('/')
    if configured:
        return configured
    if settings.DEBUG:
        return 'http://127.0.0.1:5173'
    return f'https://{request.get_host()}'


def _dev_mail_hints():
    """仅本地开发（DEBUG + 控制台邮件后端）在响应里附带邮件链接，方便未配 SMTP 时自测。"""
    if not settings.DEBUG:
        return False
    backend = str(settings.MAILERS.get('default', {}).get('BACKEND', ''))
    return backend.endswith('console.EmailBackend')


def _send_email(to_email, subject, text_body, html_body):
    message = EmailMultiAlternatives(subject, text_body, settings.DEFAULT_FROM_EMAIL, [to_email])
    message.attach_alternative(html_body, 'text/html')
    mailers['default'].send_messages([message])


def _mail_html(heading, paragraphs, url, action, footer):
    body = ''.join(
        f'<p style="margin:0 0 14px;line-height:1.7">{item}</p>'
        for item in paragraphs
    )
    return (
        '<div style="max-width:520px;margin:0 auto;padding:24px;'
        'font-family:Arial,\'Microsoft YaHei\',sans-serif;font-size:15px;color:#1a1a1a">'
        f'<h2 style="font-size:18px;margin:0 0 18px">{escape(heading)}</h2>'
        f'{body}'
        f'<p style="margin:22px 0"><a href="{escape(url)}" style="display:inline-block;'
        f'padding:12px 22px;background:#111111;color:#ffffff;text-decoration:none">'
        f'{escape(action)}</a></p>'
        f'<p style="margin:0 0 14px;font-size:13px;color:#555555;word-break:break-all">{escape(url)}</p>'
        f'<p style="margin:18px 0 0;font-size:13px;color:#777777">{escape(footer)}</p>'
        '</div>'
    )


def _send_verification_mail(user, link):
    name_html = escape(user.username)
    text = (
        f'{user.username}，你好：\n\n'
        '欢迎注册「习题练习」。请打开下面的链接验证你的邮箱：\n\n'
        f'{link}\n\n'
        '链接 24 小时内有效。如果这不是你本人的操作，请忽略本邮件。\n\n'
        '— 习题练习'
    )
    html = _mail_html(
        '验证你的邮箱',
        [
            f'{name_html}，你好：',
            '欢迎注册「习题练习」。请点击下面的按钮验证你的邮箱，链接 24 小时内有效。',
        ],
        link,
        '验证邮箱',
        '如果这不是你本人的操作，请忽略本邮件。',
    )
    _send_email(user.email, EMAIL_VERIFY_SUBJECT, text, html)


def _send_reset_mail(user, link):
    name_html = escape(user.username)
    text = (
        f'{user.username}，你好：\n\n'
        f'我们收到了重置「习题练习」账号（{user.username}）密码的请求。请打开下面的链接设置新密码：\n\n'
        f'{link}\n\n'
        '链接 30 分钟内有效，且只能使用一次。如果这不是你本人的操作，请忽略本邮件，你的密码不会被修改。\n\n'
        '— 习题练习'
    )
    html = _mail_html(
        '重置密码',
        [
            f'{name_html}，你好：',
            f'我们收到了重置「习题练习」账号（{name_html}）密码的请求。'
            '请点击下面的按钮设置新密码，链接 30 分钟内有效且只能使用一次。',
        ],
        link,
        '设置新密码',
        '如果这不是你本人的操作，请忽略本邮件，你的密码不会被修改。',
    )
    _send_email(user.email, PASSWORD_RESET_SUBJECT, text, html)


# ---------------------------------------------------------------------------
# 手机号注册 / 绑定：短信验证码
# ---------------------------------------------------------------------------

def _dev_sms_hints():
    """仅本地开发（DEBUG + 控制台短信后端）在响应里附带验证码，方便未接网关时自测。"""
    return bool(settings.DEBUG) and is_console_backend()


def _code_hash(salt, phone, purpose, code):
    return sha256(f'{salt}:{phone}:{purpose}:{code}'.encode('utf-8')).hexdigest()


def _new_phone_code(phone, purpose):
    """签发 6 位数字验证码（库里只存加盐哈希）；同一手机号同用途只保留最新一条。"""
    now = timezone.now()
    PhoneCode.objects.filter(phone=phone, purpose=purpose, used_at__isnull=True).delete()
    PhoneCode.objects.filter(expires_at__lt=now - timedelta(days=1)).delete()
    code = f'{secrets.randbelow(10 ** PHONE_CODE_LEN):0{PHONE_CODE_LEN}d}'
    salt = secrets.token_hex(8)
    PhoneCode.objects.create(
        phone=phone,
        purpose=purpose,
        code_hash=_code_hash(salt, phone, purpose, code),
        salt=salt,
        expires_at=now + timedelta(seconds=PHONE_CODE_TTL),
    )
    return code


def _code_invalid(message='验证码错误或已过期，请重新获取'):
    return ApiException(message, 400, {'code': message})


def _check_phone_code(phone, purpose, code):
    """校验验证码但不消耗（返回 PhoneCode 行）；错误时累计次数后抛 400。"""
    code = str(code or '').strip()
    if not re.fullmatch(r'\d{6}', code):
        raise _code_invalid('请输入 6 位数字验证码')
    now = timezone.now()
    row = PhoneCode.objects.filter(phone=phone, purpose=purpose).order_by('-id').first()
    if row is None or row.used_at is not None or row.expires_at <= now:
        raise _code_invalid()
    if row.attempts >= PHONE_CODE_MAX_ATTEMPTS:
        raise _code_invalid('验证码错误次数过多，请重新获取')
    expected = _code_hash(row.salt, row.phone, row.purpose, code)
    if not hmac.compare_digest(row.code_hash, expected):
        PhoneCode.objects.filter(pk=row.pk).update(attempts=F('attempts') + 1)
        if row.attempts + 1 >= PHONE_CODE_MAX_ATTEMPTS:
            raise _code_invalid('验证码错误次数过多，请重新获取')
        raise _code_invalid('验证码错误，请重新输入')
    return row


def _consume_phone_code(row):
    """在事务内把验证码标记为已使用；若已被并发消耗则返回 False。"""
    updated = PhoneCode.objects.filter(pk=row.pk, used_at__isnull=True).update(used_at=timezone.now())
    return bool(updated)


def _sms_text(purpose, code):
    if purpose == PhoneCode.PURPOSE_BIND:
        action = '绑定手机号'
    elif purpose == PhoneCode.PURPOSE_RESET:
        action = '找回密码'
    else:
        action = '注册账号'
    minutes = PHONE_CODE_TTL // 60
    return f'{PHONE_SMS_PREFIX}验证码 {code}，用于{action}，{minutes} 分钟内有效，请勿泄露给他人。'



# ---------------------------------------------------------------------------
# 认证
# ---------------------------------------------------------------------------

@ensure_csrf_cookie
@api_view(['GET'])
def csrf_token(request):
    return _json({'csrfToken': get_token(request)})


@api_view(['POST'])
def register(request):
    if _rate_limit(request, 'register', 20, 600):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    data = _read_json(request)
    username = str(data.get('username') or '').strip()
    password = str(data.get('password') or '')
    password2 = data.get('password2')
    email = str(data.get('email') or '').strip()
    phone = _normalize_phone(data.get('phone'))
    code = str(data.get('code') or '').strip()
    nickname = str(data.get('nickname') or '').strip()
    phone_mode = bool(phone)

    errors = {}
    if phone_mode:
        _check_phone(phone, errors)
        if 'phone' not in errors:
            if _phone_taken(phone):
                errors['phone'] = '该手机号已被注册'
            elif not code:
                errors['code'] = '请填写短信验证码'

    if username:
        if not USERNAME_RE.match(username):
            errors['username'] = '用户名需为 3–20 位中文、字母、数字或下划线'
        elif User.objects.filter(username__iexact=username).exists():
            errors['username'] = '该用户名已被注册'
    elif phone_mode:
        # 手机号注册可以不填用户名，默认用手机号作为用户名
        if 'phone' not in errors:
            username = phone
            if User.objects.filter(username__iexact=username).exists():
                errors['username'] = '该手机号已被其他账号用作用户名，请填写用户名'
    else:
        errors['username'] = '用户名需为 3–20 位中文、字母、数字或下划线'

    if not password:
        errors['password'] = '请设置密码'
    elif len(password) > MAX_PASSWORD_LEN:
        errors['password'] = f'密码不能超过 {MAX_PASSWORD_LEN} 位'
    else:
        candidate = User(username=username, email=email)
        try:
            validate_password(password, candidate)
        except ValidationError as exc:
            errors['password'] = ' '.join(exc.messages)

    if password2 is not None and password != str(password2):
        errors['password2'] = '两次输入的密码不一致'

    if email:
        _check_email(email, errors)
        if 'email' not in errors and User.objects.filter(email__iexact=email).exists():
            errors['email'] = '该邮箱已被其他账号使用'
    elif not phone_mode:
        errors['email'] = '请填写邮箱，用于邮箱验证与找回密码'
    if len(nickname) > 30:
        errors['nickname'] = '昵称不能超过 30 个字符'
    grade = _parse_grade(data.get('grade'), errors)

    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)

    code_row = None
    if phone_mode:
        code_row = _check_phone_code(phone, PhoneCode.PURPOSE_REGISTER, code)

    created_at = timezone.now()
    defaults = {'nickname': nickname, 'grade': grade}
    if phone_mode:
        defaults.update({
            'phone': phone,
            'phone_verified': True,
            'phone_verified_at': created_at,
        })
    try:
        with transaction.atomic():
            if code_row is not None and not _consume_phone_code(code_row):
                raise _code_invalid('验证码已失效，请重新获取')
            user = User.objects.create_user(username=username, email=email, password=password)
            UserProfile.objects.update_or_create(user=user, defaults=defaults)
    except IntegrityError:
        if phone_mode and _phone_taken(phone) and not User.objects.filter(username__iexact=username).exists():
            raise ApiException('请修正表单中的错误', 400, {'phone': '该手机号已被注册'})
        raise ApiException('请修正表单中的错误', 400, {'username': '该用户名已被注册'})

    email_sent = False
    if email:
        try:
            raw = _new_token(user, AuthToken.PURPOSE_VERIFY, email=email, ttl=VERIFY_TOKEN_TTL)
            _send_verification_mail(user, f'{_site_url(request)}/verify-email?token={raw}')
            email_sent = True
        except Exception:
            logger.exception('注册后发送验证邮件失败')
            AuthToken.objects.filter(user=user, purpose=AuthToken.PURPOSE_VERIFY, used_at__isnull=True).delete()

    auth_login(request, user, backend='django.contrib.auth.backends.ModelBackend')
    return _json({'user': _serialize_user(user), 'emailSent': email_sent}, 201)


def _resolve_login_user(request, identifier, password):
    """登录标识支持用户名、邮箱、手机号；找不到时返回 None（由调用方统一提示）。"""
    user = authenticate(request, username=identifier, password=password)
    if user is not None:
        return user
    candidate = None
    if '@' in identifier:
        candidate = User.objects.filter(email__iexact=identifier, is_active=True).order_by('id').first()
    else:
        phone = _normalize_phone(identifier)
        if PHONE_RE.match(phone):
            profile = UserProfile.objects.select_related('user').filter(phone=phone).first()
            if profile and profile.user.is_active:
                candidate = profile.user
    if candidate is None or candidate.username.lower() == identifier.lower():
        return None
    return authenticate(request, username=candidate.username, password=password)


@api_view(['POST'])
def login_view(request):
    if _rate_limit(request, 'login', 30, 300):
        raise ApiException('登录尝试过于频繁，请稍后再试', 429)
    data = _read_json(request)
    username = str(data.get('username') or '').strip()
    password = str(data.get('password') or '')
    if not username or not password:
        raise ApiException('请输入账号和密码')
    login_key = sha256(username.lower().encode('utf-8')).hexdigest()[:32]
    if _too_many(f'rl:login-user:{login_key}', 10, 300):
        raise ApiException('该账号尝试登录过于频繁，请稍后再试', 429)
    user = _resolve_login_user(request, username, password)
    if user is None or not user.is_active:
        raise ApiException('用户名或密码错误', 400)
    auth_login(request, user)
    return _json({'user': _serialize_user(user)})


@api_view(['POST'])
def logout_view(request):
    auth_logout(request)
    return _json({'ok': True})


@api_view(['GET'])
def me(request):
    user = request.user if request.user.is_authenticated else None
    return _json({'user': _serialize_user(user) if user else None})


@api_view(['POST'], auth=True)
def change_password(request):
    if _too_many(f'rl:password-user:{request.user.id}', 10, 600):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    data = _read_json(request)
    old_password = str(data.get('old_password') or '')
    new_password = str(data.get('new_password') or '')
    errors = {}
    if not request.user.check_password(old_password):
        errors['old_password'] = '当前密码不正确'
    if not new_password:
        errors['new_password'] = '请设置新密码'
    elif len(new_password) > MAX_PASSWORD_LEN:
        errors['new_password'] = f'密码不能超过 {MAX_PASSWORD_LEN} 位'
    else:
        try:
            validate_password(new_password, request.user)
        except ValidationError as exc:
            errors['new_password'] = ' '.join(exc.messages)
    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)
    request.user.set_password(new_password)
    request.user.save()
    update_session_auth_hash(request, request.user)
    return _json({'ok': True})


@api_view(['POST'], auth=True)
def update_profile(request):
    data = _read_json(request)
    errors = {}
    user = request.user
    profile, _ = UserProfile.objects.get_or_create(user=user)

    email_changed = False
    new_email = ''
    if 'email' in data:
        email = str(data.get('email') or '').strip()
        current_email = (user.email or '').strip()
        if not email:
            # 已绑定手机号的账号可以不填邮箱；未绑定手机号则邮箱仍为必填（用于验证与找回密码）
            if not profile.phone:
                errors['email'] = '请填写邮箱，用于邮箱验证与找回密码'
            elif current_email:
                user.email = ''
                email_changed = True
        else:
            _check_email(email, errors)
            if 'email' not in errors and email.lower() != current_email.lower():
                if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
                    errors['email'] = '该邮箱已被其他账号使用'
                else:
                    user.email = email
                    new_email = email
                    email_changed = True
    if 'nickname' in data:
        nickname = str(data.get('nickname') or '').strip()
        if len(nickname) > 30:
            errors['nickname'] = '昵称不能超过 30 个字符'
        else:
            profile.nickname = nickname
    if 'grade' in data:
        grade = _parse_grade(data.get('grade'), errors)
        if 'grade' not in errors:
            profile.grade = grade
    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)

    profile_fields = ['nickname', 'grade']
    if email_changed:
        # 换邮箱后原验证状态作废，旧验证链接一并失效
        profile.email_verified = False
        profile.email_verified_at = None
        profile_fields += ['email_verified', 'email_verified_at']
    user.save(update_fields=['email'])
    profile.save(update_fields=profile_fields)

    payload = {'user': _serialize_user(user)}
    if email_changed:
        AuthToken.objects.filter(user=user, purpose=AuthToken.PURPOSE_VERIFY).delete()
        email_sent = False
        if new_email:
            try:
                raw = _new_token(user, AuthToken.PURPOSE_VERIFY, email=new_email, ttl=VERIFY_TOKEN_TTL)
                _send_verification_mail(user, f'{_site_url(request)}/verify-email?token={raw}')
                email_sent = True
            except Exception:
                logger.exception('更换邮箱后发送验证邮件失败')
                AuthToken.objects.filter(user=user, purpose=AuthToken.PURPOSE_VERIFY, used_at__isnull=True).delete()
        payload['emailSent'] = email_sent
    return _json(payload)


# ---------------------------------------------------------------------------
# 邮箱验证
# ---------------------------------------------------------------------------

@api_view(['POST'], auth=True)
def send_verification_email(request):
    if _rate_limit(request, 'verify-mail-ip', 40, 600):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    if _too_many(f'rl:verify-mail-user:{request.user.id}', 5, 600):
        raise ApiException('验证邮件发送过于频繁，请稍后再试', 429)
    user = request.user
    email = (user.email or '').strip()
    if not email:
        raise ApiException('请先在「我的账号」填写邮箱地址', 400)
    profile, _ = UserProfile.objects.get_or_create(user=user)
    if profile.email_verified:
        return _json({'ok': True, 'alreadyVerified': True, 'email': email})
    raw = _new_token(user, AuthToken.PURPOSE_VERIFY, email=email, ttl=VERIFY_TOKEN_TTL)
    link = f'{_site_url(request)}/verify-email?token={raw}'
    try:
        _send_verification_mail(user, link)
    except Exception:
        logger.exception('发送验证邮件失败')
        AuthToken.objects.filter(user=user, purpose=AuthToken.PURPOSE_VERIFY, used_at__isnull=True).delete()
        raise ApiException('验证邮件发送失败，请稍后重试', 502)
    payload = {'ok': True, 'email': email, 'expiresIn': VERIFY_TOKEN_TTL}
    if _dev_mail_hints():
        payload['devUrl'] = link
    return _json(payload)


@api_view(['POST'])
def verify_email(request):
    if _rate_limit(request, 'verify-email', 40, 900):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    data = _read_json(request)
    raw = data.get('token')
    invalid = ApiException('验证链接无效或已过期，请重新发送验证邮件', 400)
    if not _valid_token_format(raw):
        raise invalid
    now = timezone.now()
    with transaction.atomic():
        token = (
            AuthToken.objects.select_for_update()
            .filter(token_hash=_token_hash(raw), purpose=AuthToken.PURPOSE_VERIFY)
            .first()
        )
        if not token or token.used_at is not None or token.expires_at <= now:
            raise invalid
        user = token.user
        if (
            not user.is_active
            or not user.email
            or not token.email
            or token.email.lower() != user.email.strip().lower()
        ):
            raise invalid
        token.used_at = now
        token.save(update_fields=['used_at'])
        profile, _ = UserProfile.objects.get_or_create(user=user)
        profile.email_verified = True
        profile.email_verified_at = now
        profile.save(update_fields=['email_verified', 'email_verified_at'])
    payload = {'ok': True, 'email': user.email}
    if request.user.is_authenticated and request.user.id == user.id:
        payload['user'] = _serialize_user(user)
    return _json(payload)


# ---------------------------------------------------------------------------
# 手机验证码：发送（注册 / 绑定手机）与绑定手机
# ---------------------------------------------------------------------------

@api_view(['POST'])
def send_phone_code(request):
    """发送短信验证码：purpose=register（未登录，注册用）/ bind（已登录，绑定手机用）。"""
    if _rate_limit(request, 'sms-ip', 30, 600):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    data = _read_json(request)
    phone = _normalize_phone(data.get('phone'))
    purpose = str(data.get('purpose') or PhoneCode.PURPOSE_REGISTER).strip().lower()
    errors = {}
    _check_phone(phone, errors)
    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)
    if purpose == PhoneCode.PURPOSE_REGISTER:
        if _phone_taken(phone):
            raise ApiException('请修正表单中的错误', 400, {'phone': '该手机号已被注册'})
    elif purpose == PhoneCode.PURPOSE_BIND:
        if not request.user.is_authenticated:
            raise ApiException('请先登录', 401)
        if _phone_taken(phone, exclude_user_id=request.user.id):
            raise ApiException('请修正表单中的错误', 400, {'phone': '该手机号已被其他账号使用'})
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        if profile.phone == phone and profile.phone_verified:
            raise ApiException('请修正表单中的错误', 400, {'phone': '该手机号已绑定当前账号'})
    else:
        raise ApiException('不支持的验证码用途')

    if _too_many(f'rl:sms-phone:{phone}:{purpose}', 1, PHONE_CODE_COOLDOWN):
        raise ApiException(f'验证码发送过于频繁，请 {PHONE_CODE_COOLDOWN} 秒后再试', 429)
    if _too_many(f'rl:sms-window-phone:{phone}', PHONE_CODE_DAILY_LIMIT, 3600):
        raise ApiException('该手机号获取验证码次数过多，请稍后再试', 429)

    code = _new_phone_code(phone, purpose)
    try:
        send_sms(phone, _sms_text(purpose, code))
    except Exception:
        logger.exception('发送短信验证码失败')
        PhoneCode.objects.filter(phone=phone, purpose=purpose, used_at__isnull=True).delete()
        raise ApiException('验证码发送失败，请稍后重试', 502)

    payload = {'ok': True, 'phone': phone, 'expiresIn': PHONE_CODE_TTL, 'cooldown': PHONE_CODE_COOLDOWN}
    if _dev_sms_hints():
        payload['devCode'] = code
    return _json(payload)


@api_view(['POST'], auth=True)
def bind_phone(request):
    if _too_many(f'rl:phone-bind-user:{request.user.id}', 15, 900):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    data = _read_json(request)
    phone = _normalize_phone(data.get('phone'))
    code = str(data.get('code') or '').strip()
    errors = {}
    _check_phone(phone, errors)
    if not errors:
        if _phone_taken(phone, exclude_user_id=request.user.id):
            errors['phone'] = '该手机号已被其他账号使用'
        elif not code:
            errors['code'] = '请填写短信验证码'
    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)
    row = _check_phone_code(phone, PhoneCode.PURPOSE_BIND, code)
    now = timezone.now()
    try:
        with transaction.atomic():
            if not _consume_phone_code(row):
                raise _code_invalid('验证码已失效，请重新获取')
            profile, _ = UserProfile.objects.get_or_create(user=request.user)
            profile.phone = phone
            profile.phone_verified = True
            profile.phone_verified_at = now
            profile.save(update_fields=['phone', 'phone_verified', 'phone_verified_at'])
    except IntegrityError:
        raise ApiException('请修正表单中的错误', 400, {'phone': '该手机号已被其他账号使用'})
    return _json({'ok': True, 'phone': phone, 'user': _serialize_user(request.user)})


# ---------------------------------------------------------------------------
# 找回 / 重置密码
# ---------------------------------------------------------------------------

@api_view(['POST'])
def forgot_password(request):
    if _rate_limit(request, 'forgot', 15, 900):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    data = _read_json(request)
    if data.get('email') is None and data.get('phone') is not None:
        return _forgot_password_by_phone(request, data)
    email = str(data.get('email') or '').strip()
    if not email:
        raise ApiException('请修正表单中的错误', 400, {'email': '请填写注册邮箱'})
    errors = {}
    _check_email(email, errors)
    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)
    email_hash = sha256(email.lower().encode('utf-8')).hexdigest()[:32]
    if _too_many(f'rl:forgot-email:{email_hash}', 5, 900):
        raise ApiException('该邮箱请求过于频繁，请稍后再试', 429)

    users = list(User.objects.filter(email__iexact=email, is_active=True).order_by('id')[:5])
    dev_url = ''
    for user in users:
        raw = _new_token(user, AuthToken.PURPOSE_RESET, email=user.email, ttl=RESET_TOKEN_TTL)
        link = f'{_site_url(request)}/reset-password?token={raw}'
        try:
            _send_reset_mail(user, link)
        except Exception:
            logger.exception('发送重置密码邮件失败')
            AuthToken.objects.filter(user=user, purpose=AuthToken.PURPOSE_RESET, used_at__isnull=True).delete()
            continue
        if not dev_url and _dev_mail_hints():
            dev_url = link

    # 无论邮箱是否注册都返回同一句提示，避免账号枚举
    payload = {
        'ok': True,
        'message': '如果该邮箱已注册，我们已发送重置密码邮件，请查收（链接 30 分钟内有效）。',
    }
    if dev_url:
        payload['devUrl'] = dev_url
    return _json(payload)


def _forgot_password_by_phone(request, data):
    """手机号找回密码：给已注册该手机号的账号发一条 6 位验证码短信；未注册也返回同一句提示。"""
    phone = _normalize_phone(data.get('phone'))
    errors = {}
    _check_phone(phone, errors)
    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)
    phone_hash = sha256(phone.encode('utf-8')).hexdigest()[:32]
    if _too_many(f'rl:forgot-phone-cd:{phone_hash}', 1, PHONE_CODE_COOLDOWN):
        raise ApiException(f'验证码发送过于频繁，请 {PHONE_CODE_COOLDOWN} 秒后再试', 429)
    if _too_many(f'rl:forgot-phone:{phone_hash}', 5, 900):
        raise ApiException('该手机号请求过于频繁，请稍后再试', 429)

    payload = {
        'ok': True,
        'message': '如果该手机号已注册，我们已发送验证码，请查收（5 分钟内有效）。',
    }
    profile = (
        UserProfile.objects.select_related('user')
        .filter(phone=phone, user__is_active=True)
        .first()
    )
    if profile is not None:
        code = _new_phone_code(phone, PhoneCode.PURPOSE_RESET)
        try:
            send_sms(phone, _sms_text(PhoneCode.PURPOSE_RESET, code))
        except Exception:
            logger.exception('发送找回密码短信验证码失败')
            PhoneCode.objects.filter(phone=phone, purpose=PhoneCode.PURPOSE_RESET, used_at__isnull=True).delete()
        else:
            if _dev_sms_hints():
                payload['devCode'] = code
    return _json(payload)


def _reset_password_by_phone(data):
    """用手机号 + 短信验证码设置新密码：密码校验通过后才核销验证码。"""
    phone = _normalize_phone(data.get('phone'))
    code = str(data.get('code') or '').strip()
    password = str(data.get('password') or '')
    password2 = data.get('password2')
    errors = {}
    _check_phone(phone, errors)
    if not code:
        errors['code'] = '请填写短信验证码'
    if not password:
        errors['password'] = '请设置新密码'
    elif len(password) > MAX_PASSWORD_LEN:
        errors['password'] = f'密码不能超过 {MAX_PASSWORD_LEN} 位'
    if password2 is not None and password != str(password2):
        errors['password2'] = '两次输入的密码不一致'
    if errors:
        raise ApiException('请修正表单中的错误', 400, errors)

    profile = UserProfile.objects.select_related('user').filter(phone=phone).first()
    user = profile.user if profile and profile.user.is_active else None
    candidate = user or User(username=phone)
    try:
        validate_password(password, candidate)
    except ValidationError as exc:
        raise ApiException('请修正表单中的错误', 400, {'password': ' '.join(exc.messages)})

    # 未注册的手机号没有验证码记录，与「验证码错误」返回同一句提示，避免手机号枚举
    row = _check_phone_code(phone, PhoneCode.PURPOSE_RESET, code)
    if user is None:
        raise _code_invalid()
    now = timezone.now()
    with transaction.atomic():
        if not _consume_phone_code(row):
            raise _code_invalid('验证码已失效，请重新获取')
        user.set_password(password)
        user.save(update_fields=['password'])
        AuthToken.objects.filter(user=user, purpose=AuthToken.PURPOSE_RESET, used_at__isnull=True).delete()
        # 能收到验证码说明控制着该手机号，顺带标记为已验证
        if not profile.phone_verified:
            profile.phone_verified = True
            profile.phone_verified_at = now
            profile.save(update_fields=['phone_verified', 'phone_verified_at'])
    return _json({'ok': True, 'username': user.username})


@api_view(['POST'])
def reset_password(request):
    if _rate_limit(request, 'reset', 30, 900):
        raise ApiException('操作过于频繁，请稍后再试', 429)
    data = _read_json(request)
    if data.get('token') is None and (data.get('phone') is not None or data.get('code') is not None):
        return _reset_password_by_phone(data)
    raw = data.get('token')
    password = str(data.get('password') or '')
    password2 = data.get('password2')
    invalid = ApiException('重置链接无效或已过期，请重新申请找回密码', 400)
    if not _valid_token_format(raw):
        raise invalid
    now = timezone.now()
    with transaction.atomic():
        token = (
            AuthToken.objects.select_for_update()
            .filter(token_hash=_token_hash(raw), purpose=AuthToken.PURPOSE_RESET)
            .first()
        )
        if not token or token.used_at is not None or token.expires_at <= now:
            raise invalid
        user = token.user
        if not user.is_active:
            raise invalid
        errors = {}
        if not password:
            errors['password'] = '请设置新密码'
        elif len(password) > MAX_PASSWORD_LEN:
            errors['password'] = f'密码不能超过 {MAX_PASSWORD_LEN} 位'
        else:
            try:
                validate_password(password, user)
            except ValidationError as exc:
                errors['password'] = ' '.join(exc.messages)
        if password2 is not None and password != str(password2):
            errors['password2'] = '两次输入的密码不一致'
        if errors:
            raise ApiException('请修正表单中的错误', 400, errors)

        user.set_password(password)
        user.save(update_fields=['password'])
        token.used_at = now
        token.save(update_fields=['used_at'])
        AuthToken.objects.filter(
            user=user, purpose=AuthToken.PURPOSE_RESET, used_at__isnull=True
        ).delete()
        # 能打开重置链接说明控制着该邮箱：若仍是当前账号邮箱，顺带标记邮箱已验证
        profile, _ = UserProfile.objects.get_or_create(user=user)
        if (
            user.email
            and token.email
            and token.email.lower() == user.email.strip().lower()
            and not profile.email_verified
        ):
            profile.email_verified = True
            profile.email_verified_at = now
            profile.save(update_fields=['email_verified', 'email_verified_at'])
    return _json({'ok': True, 'username': user.username})


# ---------------------------------------------------------------------------
# 错题本云同步
# ---------------------------------------------------------------------------

@api_view(['GET', 'PUT'], auth=True)
def wrongbook(request):
    if request.method == 'GET':
        ids = list(
            WrongBookItem.objects.filter(user=request.user)
            .order_by('added_at', 'id')
            .values_list('question_id', flat=True)
        )
        return _json({'ids': ids, 'count': len(ids)})

    data = _read_json(request)
    raw = data.get('ids')
    if not isinstance(raw, list):
        raise ApiException('ids 必须是数组')
    ids = []
    seen = set()
    for item in raw:
        if not isinstance(item, str):
            raise ApiException('ids 的每一项必须是字符串')
        val = item.strip()
        if not val or len(val) > MAX_WRONG_ID_LEN:
            raise ApiException('ids 包含无效的题目编号')
        if val not in seen:
            seen.add(val)
            ids.append(val)
        if len(ids) > MAX_WRONG_ITEMS:
            raise ApiException(f'错题本最多保存 {MAX_WRONG_ITEMS} 条')

    with transaction.atomic():
        current = WrongBookItem.objects.filter(user=request.user)
        if ids:
            current.exclude(question_id__in=ids).delete()
            existing = set(
                WrongBookItem.objects.filter(user=request.user, question_id__in=ids)
                .values_list('question_id', flat=True)
            )
            WrongBookItem.objects.bulk_create(
                [WrongBookItem(user=request.user, question_id=qid) for qid in ids if qid not in existing],
                ignore_conflicts=True,
            )
        else:
            current.delete()

    saved = list(
        WrongBookItem.objects.filter(user=request.user)
        .order_by('added_at', 'id')
        .values_list('question_id', flat=True)
    )
    return _json({'ids': saved, 'count': len(saved)})


# ---------------------------------------------------------------------------
# 打印记录云同步
# ---------------------------------------------------------------------------

def _clean_text(value, max_len=300):
    if not isinstance(value, str):
        return ''
    return value[:max_len]


def _sanitize_json(value, depth=0, budget=None):
    """与前端 sanitizeJson 同口径：仅纯 JSON 基本类型，限深、限节点、限长，拒绝原型污染键。"""
    if budget is None:
        budget = {'nodes': 0, 'chars': 0}
    if depth > 4 or value is None:
        return None
    budget['nodes'] += 1
    if budget['nodes'] > 2000:
        return None
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        if isinstance(value, float) and (value != value or value in (float('inf'), float('-inf'))):
            return None
        return value
    if isinstance(value, str):
        budget['chars'] += len(value)
        if budget['chars'] > 200000:
            return None
        return value[:5000]
    if isinstance(value, list):
        out = []
        for item in value[:1000]:
            clean = _sanitize_json(item, depth + 1, budget)
            if clean is not None:
                out.append(clean)
        return out
    if isinstance(value, dict):
        out = {}
        for key, item in list(value.items())[:1000]:
            if not isinstance(key, str) or key in FORBIDDEN_KEYS or not JSON_KEY_RE.match(key):
                continue
            clean = _sanitize_json(item, depth + 1, budget)
            if clean is not None:
                out[key] = clean
        return out
    return None


def _sanitize_route(route):
    if not isinstance(route, dict):
        return None
    path = route.get('path') if isinstance(route.get('path'), str) else ''
    if path not in ALLOWED_PATHS and not TEMPLATE_PATH_RE.match(path):
        return None
    query = {}
    raw_query = route.get('query')
    if isinstance(raw_query, dict):
        for key, value in list(raw_query.items())[:40]:
            if not isinstance(key, str) or key in FORBIDDEN_KEYS or not QUERY_KEY_RE.match(key):
                continue
            if value is None:
                continue
            if isinstance(value, list):
                query[key] = [str(x)[:100] for x in value[:10]]
            elif isinstance(value, (str, int, float, bool)):
                query[key] = str(value)[:200]
    return {'path': path, 'query': query}


def _sanitize_record(raw):
    if not isinstance(raw, dict):
        return None
    rid = _clean_text(raw.get('id'), 80).strip()
    if not rid:
        return None
    route = _sanitize_route(raw.get('route'))
    if route is None:
        return None
    title = _clean_text(raw.get('title'), 200).strip()
    if not title:
        return None
    try:
        created_ms = int(raw.get('createdAt'))
    except (TypeError, ValueError):
        created_ms = 0
    if created_ms < 0 or created_ms > 4_102_444_800_000:  # 上限 2100-01-01
        created_ms = 0
    groups = []
    raw_groups = raw.get('answerGroups')
    if isinstance(raw_groups, list):
        for group in raw_groups[:200]:
            if not isinstance(group, dict):
                continue
            raw_items = group.get('items')
            items = [_clean_text(it, 400) for it in raw_items[:200]] if isinstance(raw_items, list) else []
            groups.append({'label': _clean_text(group.get('label'), 120), 'items': items})
    fingerprint = _clean_text(raw.get('fingerprint'), 10000) if isinstance(raw.get('fingerprint'), str) else ''
    return {
        'id': rid,
        'createdAt': created_ms,
        'subjectKey': _clean_text(raw.get('subjectKey'), 24),
        'subjectLabel': _clean_text(raw.get('subjectLabel'), 24),
        'source': _clean_text(raw.get('source'), 32),
        'title': title,
        'summary': _clean_text(raw.get('summary'), 500),
        'route': route,
        'printScope': _clean_text(raw.get('printScope'), 120),
        'answerGroups': groups,
        'customData': _sanitize_json(raw.get('customData')),
        'fingerprint': fingerprint,
    }


def _record_hash(record):
    base = record.get('fingerprint') or f"{record['id']}|{record['route']['path']}|{record['createdAt']}"
    return sha256(base.encode('utf-8')).hexdigest()


def _list_records(user):
    rows = PrintRecord.objects.filter(user=user).order_by('-created_ms', '-id')
    records = [row.payload for row in rows]
    return {'records': records, 'count': len(records)}


@api_view(['GET', 'PUT'], auth=True)
def print_records(request):
    if request.method == 'GET':
        return _json(_list_records(request.user))

    data = _read_json(request)
    raw = data.get('records')
    if not isinstance(raw, list):
        raise ApiException('records 必须是数组')
    if len(raw) > MAX_PRINT_RECORDS:
        raise ApiException(f'打印记录最多保存 {MAX_PRINT_RECORDS} 条')

    cleaned = []
    seen = set()
    total = 0
    for item in raw:
        record = _sanitize_record(item)
        if record is None:
            continue
        if not record['fingerprint']:
            record['fingerprint'] = f"{record['id']}|{record['route']['path']}|{record['createdAt']}"
        key = _record_hash(record)
        if key in seen:
            continue
        size = len(json.dumps(record, ensure_ascii=False).encode('utf-8'))
        if cleaned and total + size > MAX_RECORD_BYTES:
            break
        seen.add(key)
        total += size
        cleaned.append((key, record))

    with transaction.atomic():
        PrintRecord.objects.filter(user=request.user).delete()
        PrintRecord.objects.bulk_create([
            PrintRecord(
                user=request.user,
                client_id=record['id'],
                fingerprint_hash=key,
                subject_key=record['subjectKey'],
                title=record['title'],
                created_ms=record['createdAt'],
                payload=record,
            )
            for key, record in cleaned
        ])
    return _json(_list_records(request.user))

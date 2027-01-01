"""联系页在线留言接口。

- 公开接口（无需登录）：POST /api/contact/messages/ 新增一条真实留言并写入 ContactMessage 表
- 写请求受 Django CSRF 中间件保护，前端通过 apiFetch 自动携带 X-CSRFToken
- 同 IP 滑窗限流，字段长度与选项值在后端二次校验，不信任前端提交
"""

import json
import time

from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.http import JsonResponse
from django.utils import timezone

from .models import ContactMessage

MAX_BODY_BYTES = 32 * 1024
LIMITS = {'name': 40, 'email': 120, 'content': 2000}
MIN_CONTENT_LEN = 10
RATE_LIMIT = 10
RATE_WINDOW = 600
IDENTITY_VALUES = {value for value, _ in ContactMessage.IDENTITY_CHOICES}
TOPIC_VALUES = {value for value, _ in ContactMessage.TOPIC_CHOICES}


def _json(payload, status=200):
    return JsonResponse(payload, status=status, json_dumps_params={'ensure_ascii': False})


def _client_ip(request):
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '')
    if forwarded:
        return forwarded.split(',')[0].strip()[:64] or 'unknown'
    return (request.META.get('REMOTE_ADDR') or 'unknown')[:64]


def _rate_limited(request):
    """同 IP 在 RATE_WINDOW 秒内最多提交 RATE_LIMIT 条留言。"""
    key = f'rl:contact-message:ip:{_client_ip(request)}'
    now = time.time()
    hits = cache.get(key)
    if not isinstance(hits, list):
        hits = []
    hits = [t for t in hits if isinstance(t, (int, float)) and now - t < RATE_WINDOW]
    if len(hits) >= RATE_LIMIT:
        return True
    hits.append(now)
    cache.set(key, hits, RATE_WINDOW)
    return False


def _serialize(row):
    return {
        'id': row.id,
        'name': row.name,
        'identity': row.identity,
        'identityLabel': row.get_identity_display(),
        'email': row.email,
        'topic': row.topic,
        'topicLabel': row.get_topic_display(),
        'content': row.content,
        'createdAt': timezone.localtime(row.created_at).strftime('%Y-%m-%d %H:%M'),
    }


def _text(value):
    return value.strip() if isinstance(value, str) else ''


def create_contact_message(request):
    if request.method != 'POST':
        res = _json({'error': '不支持的请求方法'}, 405)
        res['Allow'] = 'POST'
        return res
    if _rate_limited(request):
        return _json({'error': '提交过于频繁，请稍后再试'}, 429)

    body = request.body
    if len(body) > MAX_BODY_BYTES:
        return _json({'error': '请求内容过大'}, 413)
    if not body:
        return _json({'error': '请求内容不能为空'}, 400)
    try:
        data = json.loads(body.decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return _json({'error': '请求内容不是有效的 JSON'}, 400)
    if not isinstance(data, dict):
        return _json({'error': '请求内容必须是 JSON 对象'}, 400)

    name = _text(data.get('name'))
    identity = _text(data.get('identity'))
    email = _text(data.get('email'))
    topic = _text(data.get('topic'))
    content = _text(data.get('content'))

    errors = {}
    if not name:
        errors['name'] = '请填写称呼'
    elif len(name) > LIMITS['name']:
        errors['name'] = f"称呼不超过 {LIMITS['name']} 个字"

    if identity not in IDENTITY_VALUES:
        errors['identity'] = '请选择身份'
    if topic not in TOPIC_VALUES:
        errors['topic'] = '请选择主题'

    if not email:
        errors['email'] = '请填写邮箱'
    elif len(email) > LIMITS['email']:
        errors['email'] = '邮箱格式不正确或过长'
    else:
        try:
            validate_email(email)
        except ValidationError:
            errors['email'] = '邮箱格式不正确或过长'

    if not content:
        errors['content'] = '请填写留言内容'
    elif len(content) < MIN_CONTENT_LEN:
        errors['content'] = f'留言内容至少 {MIN_CONTENT_LEN} 个字，便于定位问题'
    elif len(content) > LIMITS['content']:
        errors['content'] = f"留言内容不超过 {LIMITS['content']} 个字"

    if errors:
        return _json({'error': '请检查填写内容', 'errors': errors}, 400)

    row = ContactMessage.objects.create(
        name=name,
        identity=identity,
        email=email,
        topic=topic,
        content=content,
    )
    return _json({'ok': True, 'message': _serialize(row)}, 201)

import json
import re
import secrets
from datetime import timedelta
from hashlib import sha256

from django.contrib.auth.models import User
from django.core import mail
from django.core.cache import cache
from django.core.mail.backends.base import BaseEmailBackend
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from .models import AuthToken, PhoneCode, PrintRecord, UserProfile, WrongBookItem
from .sms import outbox as sms_outbox

STRONG_PASSWORD = 'Str0ng-Pass-2027'


class ApiTestMixin:
    def setUp(self):
        cache.clear()
        mail.outbox = []
        sms_outbox.clear()
        self.client = Client()

    def post_json(self, url, data, client=None):
        client = client or self.client
        return client.post(url, data=json.dumps(data), content_type='application/json')

    def put_json(self, url, data, client=None):
        client = client or self.client
        return client.put(url, data=json.dumps(data), content_type='application/json')

    def register(self, username='xiaoming', password=STRONG_PASSWORD, client=None, **extra):
        payload = {
            'username': username,
            'email': f'{username}@example.com',
            'password': password,
            'password2': password,
        }
        payload.update(extra)
        return self.post_json('/api/auth/register/', payload, client=client)

    def login(self, username='xiaoming', password=STRONG_PASSWORD, client=None):
        return self.post_json('/api/auth/login/', {'username': username, 'password': password}, client=client)

    def body(self, response):
        return json.loads(response.content.decode('utf-8'))


@override_settings(
    SECURE_SSL_REDIRECT=False,
    SESSION_COOKIE_SECURE=False,
    CSRF_COOKIE_SECURE=False,
    MAILERS={'default': {'BACKEND': 'django.core.mail.backends.locmem.EmailBackend'}},
    SMS_BACKEND='accounts.sms.LocmemSmsBackend',
)
class BaseApiTestCase(ApiTestMixin, TestCase):
    """测试客户端走 HTTP，关闭 HTTPS 跳转与 Secure Cookie（生产默认开启），邮件与短信写入内存 outbox。"""


class CsrfEnforcementTests(BaseApiTestCase):
    """认证写接口必须经过 CSRF 校验；GET /api/auth/csrf/ 下发 Cookie 后可正常提交。"""

    def test_post_without_csrf_token_is_rejected(self):
        client = Client(enforce_csrf_checks=True)
        res = self.register(client=client)
        self.assertEqual(res.status_code, 403)

    def test_post_with_csrf_cookie_and_header_succeeds(self):
        client = Client(enforce_csrf_checks=True)
        res = client.get('/api/auth/csrf/')
        self.assertEqual(res.status_code, 200)
        token = res.json()['csrfToken']
        self.assertTrue(token)
        self.assertIn('csrftoken', res.cookies)
        res = client.post(
            '/api/auth/register/',
            data=json.dumps({'username': 'csrfuser', 'email': 'csrfuser@example.com', 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD}),
            content_type='application/json',
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(res.status_code, 201, res.content)

    def test_cross_origin_post_rejected_but_trusted_dev_origin_allowed(self):
        client = Client(enforce_csrf_checks=True)
        token = client.get('/api/auth/csrf/').json()['csrfToken']
        payload = json.dumps({'username': 'originuser', 'email': 'originuser@example.com', 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD})
        bad = client.post(
            '/api/auth/register/', data=payload, content_type='application/json',
            HTTP_X_CSRFTOKEN=token, HTTP_ORIGIN='http://evil.example',
        )
        self.assertEqual(bad.status_code, 403)
        good = client.post(
            '/api/auth/register/', data=payload, content_type='application/json',
            HTTP_X_CSRFTOKEN=token, HTTP_ORIGIN='http://127.0.0.1:5173',
        )
        self.assertEqual(good.status_code, 201, good.content)

    def test_get_me_needs_no_csrf_token(self):
        client = Client(enforce_csrf_checks=True)
        res = client.get('/api/auth/me/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {'user': None})


class AuthApiTests(BaseApiTestCase):
    def test_register_creates_user_and_logs_in(self):
        res = self.register(email='xm@example.com', grade=3, nickname='小明')
        self.assertEqual(res.status_code, 201, res.content)
        user = res.json()['user']
        self.assertEqual(user['username'], 'xiaoming')
        self.assertEqual(user['email'], 'xm@example.com')
        self.assertEqual(user['grade'], 3)
        self.assertEqual(user['nickname'], '小明')
        self.assertFalse(user['emailVerified'])
        self.assertTrue(res.json()['emailSent'])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ['xm@example.com'])
        self.assertIn('verify-email?token=', mail.outbox[0].body)
        db_user = User.objects.get(username='xiaoming')
        self.assertNotEqual(db_user.password, STRONG_PASSWORD)
        self.assertTrue(db_user.password.startswith('pbkdf2_'))
        self.assertTrue(UserProfile.objects.filter(user=db_user, grade=3, nickname='小明').exists())
        me = self.client.get('/api/auth/me/')
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()['user']['username'], 'xiaoming')

    def test_register_validation_errors(self):
        cases = [
            ({'email': ''}, 'email'),
            ({'username': 'ab'}, 'username'),
            ({'username': 'a b c'}, 'username'),
            ({'username': 'x' * 21}, 'username'),
            ({'password': 'short', 'password2': 'short'}, 'password'),
            ({'password': '12345678', 'password2': '12345678'}, 'password'),
            ({'password': STRONG_PASSWORD, 'password2': 'Different-Pass-9'}, 'password2'),
            ({'email': 'not-an-email'}, 'email'),
            ({'grade': 7}, 'grade'),
            ({'grade': 'abc'}, 'grade'),
            ({'nickname': 'n' * 31}, 'nickname'),
        ]
        for extra, field in cases:
            payload = {
                'username': 'validname',
                'email': 'validname@example.com',
                'password': STRONG_PASSWORD,
                'password2': STRONG_PASSWORD,
            }
            payload.update(extra)
            res = self.post_json('/api/auth/register/', payload)
            self.assertEqual(res.status_code, 400, f'{extra} -> {res.content}')
            data = self.body(res)
            self.assertIn(field, data.get('errors', {}), f'{extra} should flag {field}')
        self.assertEqual(User.objects.count(), 0)

    def test_register_duplicate_username_case_insensitive(self):
        self.register(username='XiaoMing')
        res = self.register(username='xiaoming')
        self.assertEqual(res.status_code, 400)
        self.assertIn('username', self.body(res)['errors'])

    def test_register_rejects_non_object_and_bad_json(self):
        res = self.client.post('/api/auth/register/', data='[1,2]', content_type='application/json')
        self.assertEqual(res.status_code, 400)
        res = self.client.post('/api/auth/register/', data='{oops', content_type='application/json')
        self.assertEqual(res.status_code, 400)
        res = self.client.post('/api/auth/register/', data='', content_type='application/json')
        self.assertEqual(res.status_code, 400)

    def test_login_logout_flow(self):
        self.register()
        self.post_json('/api/auth/logout/', {})
        self.assertIsNone(self.body(self.client.get('/api/auth/me/'))['user'])
        res = self.login()
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['user']['username'], 'xiaoming')
        self.assertEqual(self.body(self.client.get('/api/auth/me/'))['user']['username'], 'xiaoming')
        self.post_json('/api/auth/logout/', {})
        self.assertEqual(self.client.get('/api/auth/me/').json(), {'user': None})

    def test_login_failure_message_does_not_leak_account_existence(self):
        self.register()
        res = self.login(password='Wrong-Pass-2027')
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.json()['error'], '用户名或密码错误')
        res = self.login(username='nobody')
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.json()['error'], '用户名或密码错误')
        res = self.post_json('/api/auth/login/', {'username': '', 'password': ''})
        self.assertEqual(res.status_code, 400)

    def test_login_rate_limited(self):
        self.register()
        self.post_json('/api/auth/logout/', {})
        codes = []
        for _ in range(10):
            codes.append(self.login(password='Wrong-Pass-2027').status_code)
        self.assertTrue(all(code == 400 for code in codes))
        blocked = self.login(password='Wrong-Pass-2027')
        self.assertEqual(blocked.status_code, 429)
        # 被限流后即使密码正确也暂时不能登录
        self.assertEqual(self.login().status_code, 429)

    def test_logout_requires_post(self):
        self.assertEqual(self.client.get('/api/auth/logout/').status_code, 405)
        self.assertEqual(self.client.get('/api/auth/login/').status_code, 405)
        self.assertEqual(self.post_json('/api/auth/me/', {}).status_code, 405)

    def test_password_change(self):
        self.register()
        url = '/api/auth/password/'
        res = self.post_json(url, {'old_password': 'Wrong-Pass-2027', 'new_password': 'An0ther-Str0ng-Pass'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('old_password', res.json()['errors'])
        res = self.post_json(url, {'old_password': STRONG_PASSWORD, 'new_password': '123'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('new_password', res.json()['errors'])
        res = self.post_json(url, {'old_password': STRONG_PASSWORD, 'new_password': 'An0ther-Str0ng-Pass'})
        self.assertEqual(res.status_code, 200)
        # 修改密码后当前会话仍然有效
        self.assertEqual(self.client.get('/api/auth/me/').json()['user']['username'], 'xiaoming')
        self.client.post('/api/auth/logout/', {})
        self.assertEqual(self.login(password=STRONG_PASSWORD).status_code, 400)
        self.assertEqual(self.login(password='An0ther-Str0ng-Pass').status_code, 200)

    def test_password_change_requires_login(self):
        res = self.post_json('/api/auth/password/', {'old_password': 'a', 'new_password': 'b'})
        self.assertEqual(res.status_code, 401)

    def test_profile_update(self):
        self.register()
        res = self.post_json('/api/auth/profile/', {'nickname': '新昵称', 'email': 'new@example.com', 'grade': 5})
        self.assertEqual(res.status_code, 200)
        user = res.json()['user']
        self.assertEqual(user['nickname'], '新昵称')
        self.assertEqual(user['email'], 'new@example.com')
        self.assertEqual(user['grade'], 5)
        self.assertEqual(User.objects.get(username='xiaoming').email, 'new@example.com')
        self.assertEqual(self.post_json('/api/auth/profile/', {'grade': 9}).status_code, 400)
        self.assertEqual(self.post_json('/api/auth/profile/', {'email': 'bad'}).status_code, 400)
        # 清空年级
        res = self.post_json('/api/auth/profile/', {'grade': None})
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.json()['user']['grade'])

    def test_profile_update_requires_login(self):
        self.assertEqual(self.post_json('/api/auth/profile/', {'nickname': 'x'}).status_code, 401)


class WrongBookApiTests(BaseApiTestCase):
    def setUp(self):
        super().setUp()
        self.register(username='alice')
        self.client.post('/api/auth/logout/', {})

    def test_requires_login(self):
        self.assertEqual(self.client.get('/api/wrongbook/').status_code, 401)
        self.assertEqual(self.put_json('/api/wrongbook/', {'ids': []}).status_code, 401)

    def test_put_replaces_and_get_returns_list(self):
        self.login(username='alice')
        res = self.put_json('/api/wrongbook/', {'ids': ['q1', 'q2', 'q1', ' q3 ']})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['ids'], ['q1', 'q2', 'q3'])
        self.assertEqual(res.json()['count'], 3)
        self.assertEqual(self.client.get('/api/wrongbook/').json()['ids'], ['q1', 'q2', 'q3'])
        # 全量替换：移出 q2
        res = self.put_json('/api/wrongbook/', {'ids': ['q1', 'q3', 'q9']})
        self.assertEqual(sorted(res.json()['ids']), ['q1', 'q3', 'q9'])
        self.assertEqual(WrongBookItem.objects.filter(question_id='q2').count(), 0)
        # 空数组清空
        res = self.put_json('/api/wrongbook/', {'ids': []})
        self.assertEqual(res.json()['ids'], [])
        self.assertEqual(WrongBookItem.objects.count(), 0)

    def test_invalid_payloads(self):
        self.login(username='alice')
        for payload in (
            {'ids': 'q1'},
            {'ids': [1, 2]},
            {'ids': ['']},
            {'ids': ['x' * 81]},
            {'ids': ['x' * 5001]},
        ):
            res = self.put_json('/api/wrongbook/', payload)
            self.assertEqual(res.status_code, 400, f'{payload} -> {res.status_code}')
        self.assertEqual(self.client.get('/api/wrongbook/').json()['ids'], [])

    def test_user_isolation(self):
        self.register(username='bob')
        self.post_json('/api/auth/logout/', {})
        self.login(username='alice')
        self.put_json('/api/wrongbook/', {'ids': ['alice-q']})
        self.assertEqual(self.client.get('/api/wrongbook/').json()['ids'], ['alice-q'])
        self.client.post('/api/auth/logout/', {})
        self.login(username='bob')
        self.assertEqual(self.client.get('/api/wrongbook/').json()['ids'], [])
        self.put_json('/api/wrongbook/', {'ids': ['bob-q']})
        self.client.post('/api/auth/logout/', {})
        self.login(username='alice')
        self.assertEqual(self.client.get('/api/wrongbook/').json()['ids'], ['alice-q'])


class PrintRecordApiTests(BaseApiTestCase):
    def setUp(self):
        super().setUp()
        self.register(username='alice')
        self.client.post('/api/auth/logout/', {})
        self.login(username='alice')

    def make_record(self, rid='pr-1', fp=None, **overrides):
        record = {
            'id': rid,
            'createdAt': 1767225600000,
            'subjectKey': 'math',
            'subjectLabel': '数学',
            'source': 'fun',
            'title': '数学 · 趣味数学 · 种子 101',
            'summary': '4 张 A4 横向题卡',
            'route': {'path': '/math/arith', 'query': {'type': 'fun', 'seed': '101'}},
            'printScope': '打印题卡（含答案）',
            'answerGroups': [{'label': '数字开花（一）', 'items': ['花心 5：3+2=5']}],
            'customData': {'pinyinAnswers': {'tiān#0': '天'}},
            'fingerprint': fp or f'fun|math|{{"seed":"101"}}|{rid}',
        }
        record.update(overrides)
        return record

    def test_requires_login(self):
        self.client.post('/api/auth/logout/', {})
        self.assertEqual(self.client.get('/api/print-records/').status_code, 401)
        self.assertEqual(self.put_json('/api/print-records/', {'records': []}).status_code, 401)

    def test_put_and_get_roundtrip(self):
        rec = self.make_record()
        res = self.put_json('/api/print-records/', {'records': [rec]})
        self.assertEqual(res.status_code, 200, res.content)
        data = res.json()
        self.assertEqual(data['count'], 1)
        saved = data['records'][0]
        self.assertEqual(saved['id'], 'pr-1')
        self.assertEqual(saved['title'], rec['title'])
        self.assertEqual(saved['route'], rec['route'])
        self.assertEqual(saved['answerGroups'], rec['answerGroups'])
        self.assertEqual(saved['customData'], rec['customData'])
        self.assertEqual(saved['fingerprint'], rec['fingerprint'])
        self.assertEqual(PrintRecord.objects.filter(user__username='alice').count(), 1)
        fetched = self.client.get('/api/print-records/').json()
        self.assertEqual(fetched['count'], 1)
        self.assertEqual(fetched['records'][0]['id'], 'pr-1')

    def test_replace_and_dedupe(self):
        a = self.make_record('pr-a', fp='fp-a')
        b = self.make_record('pr-b', fp='fp-b')
        self.put_json('/api/print-records/', {'records': [a, b, a]})
        self.assertEqual(PrintRecord.objects.filter(user__username='alice').count(), 2)
        res = self.put_json('/api/print-records/', {'records': [b]})
        self.assertEqual(res.json()['count'], 1)
        self.assertEqual(res.json()['records'][0]['id'], 'pr-b')
        res = self.put_json('/api/print-records/', {'records': []})
        self.assertEqual(res.json()['count'], 0)
        self.assertEqual(PrintRecord.objects.filter(user__username='alice').count(), 0)

    def test_invalid_records_are_dropped(self):
        bad_route = self.make_record('pr-bad-route', route={'path': 'https://evil.example/', 'query': {}})
        bad_script = self.make_record('pr-script', route={'path': 'javascript:alert(1)', 'query': {}})
        no_title = self.make_record('pr-no-title', title='')
        no_id = self.make_record('pr-no-id', id='')
        res = self.put_json('/api/print-records/', {'records': [bad_route, bad_script, no_title, no_id]})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['count'], 0)

    def test_query_and_keys_are_sanitized(self):
        rec = self.make_record(
            route={
                'path': '/math/arith',
                'query': {'type': 'fun', '__proto__': 'x', 'bad key!': 'y', 'seed': '1'},
            },
            customData={'safe': 'ok', '__proto__': {'polluted': True}, 'nested': {'deep': {'x': 1}}},
        )
        res = self.put_json('/api/print-records/', {'records': [rec]})
        saved = res.json()['records'][0]
        self.assertEqual(saved['route']['query'], {'type': 'fun', 'seed': '1'})
        self.assertEqual(saved['customData']['safe'], 'ok')
        self.assertNotIn('__proto__', saved['customData'])
        self.assertNotIn('__proto__', saved['route']['query'])

    def test_limits(self):
        many = [self.make_record(f'pr-{i}', fp=f'fp-{i}') for i in range(81)]
        res = self.put_json('/api/print-records/', {'records': many})
        self.assertEqual(res.status_code, 400)
        res = self.put_json('/api/print-records/', {'records': 'x'})
        self.assertEqual(res.status_code, 400)
        # 总字节数上限：单串最多保留 5000 字符，40 个字符串约 20 万字符/条，13 条约 2.6 MB 超过 2.5 MB 上限被截断
        big = [
            self.make_record(f'pr-big-{i}', fp=f'fp-big-{i}', customData={'blob': ['x' * 5000 for _ in range(40)]})
            for i in range(13)
        ]
        res = self.put_json('/api/print-records/', {'records': big})
        self.assertEqual(res.status_code, 200, res.content[:200])
        count = res.json()['count']
        self.assertGreaterEqual(count, 1)
        self.assertLess(count, 13)

    def test_user_isolation(self):
        self.put_json('/api/print-records/', {'records': [self.make_record('pr-alice', fp='fp-alice')]})
        self.client.post('/api/auth/logout/', {})
        self.register(username='bob')
        self.assertEqual(self.client.get('/api/print-records/').json()['count'], 0)
        self.put_json('/api/print-records/', {'records': [self.make_record('pr-bob', fp='fp-bob')]})
        self.client.post('/api/auth/logout/', {})
        self.login(username='alice')
        records = self.client.get('/api/print-records/').json()['records']
        self.assertEqual([r['id'] for r in records], ['pr-alice'])


class BrokenEmailBackend(BaseEmailBackend):
    """模拟 SMTP 故障：发送邮件时抛错。"""

    def send_messages(self, email_messages):
        raise ConnectionError('mail server unavailable')


def token_from_mail(message, path):
    match = re.search(
        rf'https?://[^\s]+/{re.escape(path)}\?token=([A-Za-z0-9_\-]+)',
        message.body,
    )
    return match.group(1) if match else ''


class EmailVerificationTests(BaseApiTestCase):
    def setUp(self):
        super().setUp()
        self.register()  # xiaoming / xiaoming@example.com，注册时已自动发一封验证邮件
        mail.outbox = []

    def send_verify_mail(self, client=None, expect=200):
        res = self.post_json('/api/auth/email/send-verification/', {}, client=client)
        self.assertEqual(res.status_code, expect, res.content)
        return res

    def test_register_requires_and_dedupes_email(self):
        client = Client()
        res = self.register(username='nomail', email='', client=client)
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])
        res = self.post_json('/api/auth/register/', {
            'username': 'nomail', 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])
        # 邮箱大小写不敏感去重
        res = self.register(username='another', email='XIAOMING@example.com', client=client)
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])
        self.assertFalse(User.objects.filter(username__in=['nomail', 'another']).exists())

    def test_register_sends_mail_and_token_verifies_once(self):
        client = Client()
        res = self.register(username='newkid', email='newkid@example.com', client=client)
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.json()['emailSent'])
        self.assertFalse(res.json()['user']['emailVerified'])
        self.assertEqual(len(mail.outbox), 1)
        msg = mail.outbox[0]
        self.assertEqual(msg.to, ['newkid@example.com'])
        self.assertIn('验证', msg.subject)
        self.assertTrue(msg.subject.startswith('【砚习】'), msg.subject)
        self.assertIn('砚习', msg.body)
        token = token_from_mail(msg, 'verify-email')
        self.assertTrue(token)
        self.assertEqual(client.get('/api/auth/me/').json()['user']['emailVerified'], False)

        res = self.post_json('/api/auth/email/verify/', {'token': token}, client=client)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['user']['emailVerified'], True)
        self.assertEqual(client.get('/api/auth/me/').json()['user']['emailVerified'], True)
        profile = UserProfile.objects.get(user__username='newkid')
        self.assertTrue(profile.email_verified)
        self.assertIsNotNone(profile.email_verified_at)
        row = AuthToken.objects.get(user__username='newkid', purpose=AuthToken.PURPOSE_VERIFY)
        self.assertIsNotNone(row.used_at)
        self.assertNotEqual(row.token_hash, token)  # 库里只存哈希

        # 同一枚令牌只能使用一次
        res = self.post_json('/api/auth/email/verify/', {'token': token}, client=client)
        self.assertEqual(res.status_code, 400)

    def test_verify_rejects_bad_expired_and_foreign_tokens(self):
        anon = Client()
        for bad in ('', 'short', 'x' * 43, 123, None):
            res = self.post_json('/api/auth/email/verify/', {'token': bad}, client=anon)
            self.assertEqual(res.status_code, 400, f'{bad!r}')
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': 'x' * 43}, client=anon).json()['error'],
                         '验证链接无效或已过期，请重新发送验证邮件')
        self.assertEqual(anon.get('/api/auth/email/verify/').status_code, 405)

        # 过期令牌
        self.send_verify_mail()
        token = token_from_mail(mail.outbox[-1], 'verify-email')
        AuthToken.objects.filter(user__username='xiaoming', purpose=AuthToken.PURPOSE_VERIFY).update(
            expires_at=timezone.now() - timedelta(seconds=1),
        )
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': token}, client=anon).status_code, 400)

        # 用途不匹配：重置令牌不能用于邮箱验证
        raw = secrets.token_urlsafe(32)
        AuthToken.objects.create(
            user=User.objects.get(username='xiaoming'),
            purpose=AuthToken.PURPOSE_RESET,
            token_hash=sha256(raw.encode()).hexdigest(),
            email='xiaoming@example.com',
            expires_at=timezone.now() + timedelta(hours=1),
        )
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': raw}, client=anon).status_code, 400)

        # 邮箱已变更后，旧邮箱的验证令牌失效
        self.send_verify_mail()
        token = token_from_mail(mail.outbox[-1], 'verify-email')
        User.objects.filter(username='xiaoming').update(email='moved@example.com')
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': token}, client=anon).status_code, 400)

    def test_send_verification_rules(self):
        anon = Client()
        self.assertEqual(self.post_json('/api/auth/email/send-verification/', {}, client=anon).status_code, 401)
        self.assertEqual(self.client.get('/api/auth/email/send-verification/').status_code, 405)

        res = self.send_verify_mail()
        data = res.json()
        self.assertTrue(data['ok'])
        self.assertEqual(data['email'], 'xiaoming@example.com')
        self.assertEqual(data['expiresIn'], 24 * 3600)
        self.assertNotIn('devUrl', data)  # 仅 DEBUG + 控制台邮件后端才附带
        self.assertEqual(len(mail.outbox), 1)
        first = token_from_mail(mail.outbox[-1], 'verify-email')

        # 重新发送后旧令牌立即失效
        self.send_verify_mail()
        self.assertEqual(len(mail.outbox), 2)
        second = token_from_mail(mail.outbox[-1], 'verify-email')
        self.assertNotEqual(first, second)
        anon = Client()
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': first}, client=anon).status_code, 400)
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': second}, client=anon).status_code, 200)

        # 已验证后不再发信
        res = self.send_verify_mail()
        self.assertTrue(res.json()['alreadyVerified'])
        self.assertEqual(len(mail.outbox), 2)

    def test_send_verification_rate_limited(self):
        client = Client()
        self.register(username='mailer', email='mailer@example.com', client=client)
        mail.outbox = []
        for _ in range(5):
            res = self.post_json('/api/auth/email/send-verification/', {}, client=client)
            self.assertEqual(res.status_code, 200, res.content)
        res = self.post_json('/api/auth/email/send-verification/', {}, client=client)
        self.assertEqual(res.status_code, 429)
        self.assertEqual(len(mail.outbox), 5)

    def test_profile_email_change_resets_and_resends(self):
        # 先拿一枚未使用的旧验证令牌
        self.send_verify_mail()
        old_token = token_from_mail(mail.outbox[-1], 'verify-email')
        mail.outbox = []

        res = self.post_json('/api/auth/profile/', {'email': 'changed@example.com'})
        self.assertEqual(res.status_code, 200, res.content)
        data = res.json()
        self.assertTrue(data['emailSent'])
        self.assertEqual(data['user']['email'], 'changed@example.com')
        self.assertFalse(data['user']['emailVerified'])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ['changed@example.com'])
        new_token = token_from_mail(mail.outbox[0], 'verify-email')

        anon = Client()
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': old_token}, client=anon).status_code, 400)
        self.assertEqual(self.post_json('/api/auth/email/verify/', {'token': new_token}, client=anon).status_code, 200)
        self.assertEqual(self.client.get('/api/auth/me/').json()['user']['emailVerified'], True)

        # 仅改昵称、或邮箱只差大小写，不清空验证状态也不再发信
        mail.outbox = []
        res = self.post_json('/api/auth/profile/', {'nickname': '小明'})
        self.assertEqual(res.status_code, 200)
        self.assertNotIn('emailSent', res.json())
        self.assertTrue(res.json()['user']['emailVerified'])
        res = self.post_json('/api/auth/profile/', {'email': 'CHANGED@example.com'})
        self.assertEqual(res.status_code, 200)
        self.assertNotIn('emailSent', res.json())
        self.assertTrue(res.json()['user']['emailVerified'])
        self.assertEqual(len(mail.outbox), 0)

        # 其他账号的邮箱不能占用；邮箱不能清空
        other = Client()
        self.register(username='other', email='other@example.com', client=other)
        res = self.post_json('/api/auth/profile/', {'email': 'OTHER@example.com'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])
        res = self.post_json('/api/auth/profile/', {'email': ''})
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])

    def test_mail_failure_is_handled(self):
        broken = {'default': {'BACKEND': 'accounts.tests.BrokenEmailBackend'}}
        with self.settings(MAILERS=broken), self.assertLogs('accounts.api', level='ERROR'):
            res = self.post_json('/api/auth/email/send-verification/', {})
            self.assertEqual(res.status_code, 502)
            self.assertIn('验证邮件发送失败', res.json()['error'])
            self.assertEqual(
                AuthToken.objects.filter(user__username='xiaoming', purpose=AuthToken.PURPOSE_VERIFY,
                                         used_at__isnull=True).count(),
                0,
            )

            # 注册不因发信失败而阻塞，返回 emailSent=False
            fresh = Client()
            res = self.register(username='nomailserver', email='nomailserver@example.com', client=fresh)
            self.assertEqual(res.status_code, 201, res.content)
            self.assertFalse(res.json()['emailSent'])
            self.assertTrue(User.objects.filter(username='nomailserver').exists())
            self.assertEqual(
                AuthToken.objects.filter(user__username='nomailserver', purpose=AuthToken.PURPOSE_VERIFY).count(),
                0,
            )


class PasswordResetTests(BaseApiTestCase):
    def setUp(self):
        super().setUp()
        self.register()  # xiaoming，self.client 已登录
        mail.outbox = []
        self.anon = Client()

    def forgot(self, email='xiaoming@example.com', client=None, expect=200):
        res = self.post_json('/api/auth/password/forgot/', {'email': email}, client=client or self.anon)
        self.assertEqual(res.status_code, expect, res.content)
        return res

    def test_forgot_generic_message_and_only_existing_receives_mail(self):
        res = self.forgot('nobody@example.com')
        body = res.json()
        self.assertTrue(body['ok'])
        self.assertIn('如果该邮箱已注册', body['message'])
        self.assertNotIn('devUrl', body)
        self.assertEqual(len(mail.outbox), 0)

        res = self.forgot('XiaoMing@Example.com')
        body = res.json()
        self.assertTrue(body['ok'])
        self.assertIn('如果该邮箱已注册', body['message'])
        self.assertNotIn('devUrl', body)
        self.assertEqual(len(mail.outbox), 1)
        msg = mail.outbox[0]
        self.assertEqual(msg.to, ['xiaoming@example.com'])
        self.assertIn('重置密码', msg.subject)
        self.assertTrue(msg.subject.startswith('【砚习】'), msg.subject)
        self.assertIn('xiaoming', msg.body)
        self.assertIn('砚习', msg.body)
        token = token_from_mail(msg, 'reset-password')
        self.assertTrue(token)
        row = AuthToken.objects.get(user__username='xiaoming', purpose=AuthToken.PURPOSE_RESET)
        self.assertEqual(row.email, 'xiaoming@example.com')

    def test_forgot_validation_and_rate_limit(self):
        res = self.post_json('/api/auth/password/forgot/', {'email': ''}, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])
        res = self.post_json('/api/auth/password/forgot/', {'email': 'not-an-email'}, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])
        self.assertEqual(self.anon.get('/api/auth/password/forgot/').status_code, 405)

        for _ in range(5):
            self.forgot('xiaoming@example.com')
        res = self.post_json('/api/auth/password/forgot/', {'email': 'xiaoming@example.com'}, client=self.anon)
        self.assertEqual(res.status_code, 429)
        # 同一 IP 换一个邮箱仍可发送（仅该邮箱被限流）
        self.forgot('another@example.com')

    def test_reset_password_flow_invalidates_sessions_and_old_password(self):
        self.forgot()
        token = token_from_mail(mail.outbox[-1], 'reset-password')
        reset_url = '/api/auth/password/reset/'

        weak = self.post_json(reset_url, {'token': token, 'password': '12345678', 'password2': '12345678'}, client=self.anon)
        self.assertEqual(weak.status_code, 400)
        self.assertIn('password', weak.json()['errors'])
        mismatch = self.post_json(reset_url, {'token': token, 'password': 'Br@nd-New-Pass-2027', 'password2': 'Other-Pass-2027'}, client=self.anon)
        self.assertEqual(mismatch.status_code, 400)
        self.assertIn('password2', mismatch.json()['errors'])
        # 校验失败不会消耗令牌
        self.assertIsNone(AuthToken.objects.get(user__username='xiaoming', purpose=AuthToken.PURPOSE_RESET).used_at)

        new_password = 'Br@nd-New-Pass-2027'
        ok = self.post_json(reset_url, {'token': token, 'password': new_password, 'password2': new_password}, client=self.anon)
        self.assertEqual(ok.status_code, 200, ok.content)
        self.assertEqual(ok.json()['username'], 'xiaoming')
        self.assertIsNotNone(AuthToken.objects.get(user__username='xiaoming', purpose=AuthToken.PURPOSE_RESET).used_at)
        # 重置链接只能使用一次
        again = self.post_json(reset_url, {'token': token, 'password': 'Third-Pass-2027', 'password2': 'Third-Pass-2027'}, client=self.anon)
        self.assertEqual(again.status_code, 400)
        # 之前已登录的会话因密码变更失效
        self.assertIsNone(self.client.get('/api/auth/me/').json()['user'])
        self.assertEqual(self.login(password=STRONG_PASSWORD).status_code, 400)
        self.assertEqual(self.login(password=new_password).status_code, 200)
        # 通过邮件重置成功说明控制着邮箱，顺带标记为已验证
        self.assertTrue(UserProfile.objects.get(user__username='xiaoming').email_verified)

    def test_reset_rejects_invalid_expired_and_wrong_purpose_tokens(self):
        reset_url = '/api/auth/password/reset/'
        for bad in ('', 'short', 'x' * 43, 123, None):
            res = self.post_json(reset_url, {'token': bad, 'password': 'Br@nd-New-Pass-2027', 'password2': 'Br@nd-New-Pass-2027'}, client=self.anon)
            self.assertEqual(res.status_code, 400, f'{bad!r}')
        self.assertEqual(self.anon.get(reset_url).status_code, 405)

        self.forgot()
        token = token_from_mail(mail.outbox[-1], 'reset-password')
        AuthToken.objects.filter(user__username='xiaoming', purpose=AuthToken.PURPOSE_RESET).update(
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        res = self.post_json(reset_url, {'token': token, 'password': 'Br@nd-New-Pass-2027', 'password2': 'Br@nd-New-Pass-2027'}, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('重新申请找回密码', res.json()['error'])

        # 邮箱验证令牌不能用于重置密码
        mail.outbox = []
        res = self.post_json('/api/auth/email/send-verification/', {}, client=self.client)
        self.assertEqual(res.status_code, 200)
        verify_token = token_from_mail(mail.outbox[-1], 'verify-email')
        res = self.post_json(reset_url, {'token': verify_token, 'password': 'Br@nd-New-Pass-2027', 'password2': 'Br@nd-New-Pass-2027'}, client=self.anon)
        self.assertEqual(res.status_code, 400)

    def test_reset_after_email_change_does_not_verify_new_email(self):
        self.forgot()
        token = token_from_mail(mail.outbox[-1], 'reset-password')
        res = self.post_json('/api/auth/profile/', {'email': 'newaddr@example.com'})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertFalse(res.json()['user']['emailVerified'])
        res = self.post_json('/api/auth/password/reset/', {
            'token': token, 'password': 'Br@nd-New-Pass-2027', 'password2': 'Br@nd-New-Pass-2027',
        }, client=self.anon)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertFalse(UserProfile.objects.get(user__username='xiaoming').email_verified)
        self.assertEqual(self.login(password='Br@nd-New-Pass-2027').status_code, 200)

    def test_reset_rate_limited(self):
        codes = []
        for _ in range(31):
            res = self.post_json('/api/auth/password/reset/', {
                'token': 'x' * 43, 'password': 'Br@nd-New-Pass-2027', 'password2': 'Br@nd-New-Pass-2027',
            }, client=self.anon)
            codes.append(res.status_code)
        self.assertTrue(all(code == 400 for code in codes[:30]), codes)
        self.assertEqual(codes[30], 429)


# ---------------------------------------------------------------------------
# 手机号注册 / 短信验证码 / 绑定手机 / 手机号找回密码
# ---------------------------------------------------------------------------

class BrokenSmsBackend:
    """模拟短信网关故障：发送时抛错。"""

    def send(self, phone, content):
        raise ConnectionError('sms gateway unavailable')


def sms_code(message=None):
    content = (message or sms_outbox[-1])['content']
    match = re.search(r'验证码 (\d{6})', content)
    return match.group(1) if match else ''


def phone_hash(phone):
    return sha256(phone.encode('utf-8')).hexdigest()[:32]


class PhoneRegisterTests(BaseApiTestCase):
    PHONE = '13800138000'

    def send_code(self, phone=PHONE, purpose='register', client=None, expect=200):
        res = self.post_json('/api/auth/phone/send-code/', {'phone': phone, 'purpose': purpose}, client=client)
        self.assertEqual(res.status_code, expect, res.content)
        return res

    def register_phone(self, phone=PHONE, code=None, client=None, **extra):
        client = client or Client()
        if code is None:
            self.send_code(phone, client=client)
            code = sms_code()
        payload = {'phone': phone, 'code': code, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD}
        payload.update(extra)
        return self.post_json('/api/auth/register/', payload, client=client)

    def test_send_code_and_register_with_phone(self):
        client = Client()
        res = self.send_code(client=client)
        data = res.json()
        self.assertTrue(data['ok'])
        self.assertEqual(data['phone'], self.PHONE)
        self.assertEqual(data['expiresIn'], 300)
        self.assertEqual(data['cooldown'], 60)
        self.assertNotIn('devCode', data)  # 仅 DEBUG + 控制台短信后端才附带
        self.assertEqual(len(sms_outbox), 1)
        msg = sms_outbox[0]
        self.assertEqual(msg['phone'], self.PHONE)
        self.assertIn('【砚习】', msg['content'])
        self.assertIn('注册账号', msg['content'])
        code = sms_code(msg)
        self.assertRegex(code, r'^\d{6}$')
        row = PhoneCode.objects.get(phone=self.PHONE, purpose=PhoneCode.PURPOSE_REGISTER)
        self.assertNotEqual(row.code_hash, code)  # 库里只存哈希，不存明文
        self.assertIsNone(row.used_at)
        self.assertTrue(PhoneCode.objects.get(phone=self.PHONE).salt)

        # 注册：未填用户名默认用手机号；手机号会去掉 +86 与空格/连字符
        res = self.post_json('/api/auth/register/', {
            'phone': '+86 138-0013-8000', 'code': code,
            'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
            'nickname': '小机', 'grade': 4,
        }, client=client)
        self.assertEqual(res.status_code, 201, res.content)
        body = res.json()
        user = body['user']
        self.assertEqual(user['username'], self.PHONE)
        self.assertEqual(user['phone'], self.PHONE)
        self.assertTrue(user['phoneVerified'])
        self.assertEqual(user['email'], '')
        self.assertFalse(user['emailVerified'])
        self.assertFalse(body['emailSent'])
        self.assertEqual(user['nickname'], '小机')
        self.assertEqual(user['grade'], 4)
        self.assertEqual(len(mail.outbox), 0)

        db_user = User.objects.get(pk=user['id'])
        profile = db_user.profile
        self.assertEqual(profile.phone, self.PHONE)
        self.assertTrue(profile.phone_verified)
        self.assertIsNotNone(profile.phone_verified_at)
        row.refresh_from_db()
        self.assertIsNotNone(row.used_at)
        me = client.get('/api/auth/me/').json()['user']
        self.assertEqual(me['phone'], self.PHONE)
        self.assertTrue(me['phoneVerified'])

        # 同一枚验证码只能使用一次：删掉账号后（手机号释放）旧码也不能再注册
        db_user.delete()
        again = self.post_json('/api/auth/register/', {
            'phone': self.PHONE, 'code': code,
            'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=Client())
        self.assertEqual(again.status_code, 400)
        self.assertIn('code', again.json()['errors'])

    def test_register_phone_with_custom_username_and_email(self):
        client = Client()
        res = self.register_phone(client=client, username='kid01', email='kid01@example.com')
        self.assertEqual(res.status_code, 201, res.content)
        body = res.json()
        self.assertEqual(body['user']['username'], 'kid01')
        self.assertEqual(body['user']['email'], 'kid01@example.com')
        self.assertTrue(body['user']['phoneVerified'])
        self.assertFalse(body['user']['emailVerified'])
        self.assertTrue(body['emailSent'])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ['kid01@example.com'])

        # 用户名被占用时不能注册
        other = Client()
        self.send_code('13900139000', client=other)
        res = self.post_json('/api/auth/register/', {
            'phone': '13900139000', 'code': sms_code(), 'username': 'KID01',
            'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=other)
        self.assertEqual(res.status_code, 400)
        self.assertIn('username', res.json()['errors'])

    def test_register_phone_validation(self):
        client = Client()
        cases = [
            ({'phone': '12345'}, 'phone'),
            ({'phone': '23800138000'}, 'phone'),
            ({'phone': self.PHONE, 'code': ''}, 'code'),
            ({'phone': self.PHONE, 'code': '123456'}, 'code'),
            ({'phone': self.PHONE, 'code': '123456', 'username': 'ab'}, 'username'),
            ({'phone': self.PHONE, 'code': '123456', 'email': 'not-an-email'}, 'email'),
            ({'phone': self.PHONE, 'code': '123456', 'password': 'short', 'password2': 'short'}, 'password'),
            ({'phone': self.PHONE, 'code': '123456', 'password': STRONG_PASSWORD, 'password2': 'Different-Pass-9'}, 'password2'),
        ]
        for extra, field in cases:
            payload = {'phone': self.PHONE, 'code': '123456', 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD}
            payload.update(extra)
            res = self.post_json('/api/auth/register/', payload, client=client)
            self.assertEqual(res.status_code, 400, f'{extra} -> {res.content}')
            self.assertIn(field, res.json()['errors'], f'{extra} should flag {field}')
        self.assertEqual(User.objects.count(), 0)

        # 既没有手机号也没有邮箱：仍按邮箱注册要求邮箱必填
        res = self.post_json('/api/auth/register/', {
            'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])

        # 手机号已被注册：发码与注册都直接拒绝
        self.register_phone(client=Client())
        fresh = Client()
        res = self.send_code(client=fresh, expect=400)
        self.assertIn('phone', res.json()['errors'])
        res = self.post_json('/api/auth/register/', {
            'phone': self.PHONE, 'code': '123456',
            'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=fresh)
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])

    def test_resend_invalidates_old_code(self):
        client = Client()
        phone = '13900139000'
        self.send_code(phone, client=client)
        first = sms_code()
        cache.delete(f'rl:sms-phone:{phone}:register')
        self.send_code(phone, client=client)
        second = sms_code()
        self.assertNotEqual(first, second)
        res = self.post_json('/api/auth/register/', {
            'phone': phone, 'code': first, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        res = self.post_json('/api/auth/register/', {
            'phone': phone, 'code': second, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 201, res.content)

    def test_wrong_code_attempts_are_limited(self):
        self.send_code(client=Client())
        correct = sms_code()
        wrong = '000000' if correct != '000000' else '111111'
        client = Client()
        for _ in range(4):
            res = self.post_json('/api/auth/register/', {
                'phone': self.PHONE, 'code': wrong, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
            }, client=client)
            self.assertEqual(res.status_code, 400)
            self.assertIn('验证码错误，请重新输入', res.json()['errors']['code'])
        res = self.post_json('/api/auth/register/', {
            'phone': self.PHONE, 'code': wrong, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 400)
        self.assertIn('次数过多', res.json()['errors']['code'])
        # 次数用尽后，即使填对验证码也不能再用，需要重新获取
        res = self.post_json('/api/auth/register/', {
            'phone': self.PHONE, 'code': correct, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 400)
        self.assertIn('次数过多', res.json()['errors']['code'])
        self.assertEqual(PhoneCode.objects.get(phone=self.PHONE).attempts, 5)
        self.assertEqual(User.objects.count(), 0)

    def test_expired_and_cross_purpose_codes_are_rejected(self):
        self.send_code(client=Client())
        code = sms_code()
        PhoneCode.objects.filter(phone=self.PHONE).update(expires_at=timezone.now() - timedelta(seconds=1))
        res = self.post_json('/api/auth/register/', {
            'phone': self.PHONE, 'code': code, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=Client())
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        self.assertEqual(User.objects.count(), 0)

        # 绑定手机用途的验证码不能拿来注册
        phone = '13900139000'
        # 未登录使用 bind 用途：返回 401
        res = self.post_json('/api/auth/phone/send-code/', {'phone': phone, 'purpose': 'bind'}, client=Client())
        self.assertEqual(res.status_code, 401)
        self.assertEqual(len(sms_outbox), 1)

        self.register()  # 登录状态发 bind 码
        self.post_json('/api/auth/phone/send-code/', {'phone': phone, 'purpose': 'bind'})
        bind_code = sms_code()
        anon = Client()
        res = self.post_json('/api/auth/register/', {
            'phone': phone, 'code': bind_code, 'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])

    def test_send_code_validation_and_purpose(self):
        anon = Client()
        res = self.post_json('/api/auth/phone/send-code/', {'phone': ''}, client=anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])
        res = self.post_json('/api/auth/phone/send-code/', {'phone': '123'}, client=anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])
        res = self.post_json('/api/auth/phone/send-code/', {'phone': self.PHONE, 'purpose': 'hack'}, client=anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('不支持', res.json()['error'])
        self.assertEqual(anon.get('/api/auth/phone/send-code/').status_code, 405)
        self.assertEqual(len(sms_outbox), 0)

    def test_send_code_rate_limits(self):
        client = Client()
        self.send_code(client=client)
        res = self.send_code(client=client, expect=429)  # 60 秒冷却
        self.assertIn('60', res.json()['error'])
        # 绕过冷却后：同一手机号每小时最多 5 条
        for _ in range(4):
            cache.delete(f'rl:sms-phone:{self.PHONE}:register')
            self.send_code(client=client)
        cache.delete(f'rl:sms-phone:{self.PHONE}:register')
        res = self.post_json('/api/auth/phone/send-code/', {'phone': self.PHONE, 'purpose': 'register'}, client=client)
        self.assertEqual(res.status_code, 429)
        self.assertIn('次数过多', res.json()['error'])
        self.assertEqual(len(sms_outbox), 5)

    def test_sms_failure_is_handled(self):
        with override_settings(SMS_BACKEND='accounts.tests.BrokenSmsBackend'), self.assertLogs('accounts.api', level='ERROR'):
            res = self.post_json('/api/auth/phone/send-code/', {'phone': self.PHONE, 'purpose': 'register'}, client=Client())
            self.assertEqual(res.status_code, 502)
            self.assertIn('验证码发送失败', res.json()['error'])
            self.assertEqual(PhoneCode.objects.filter(phone=self.PHONE, used_at__isnull=True).count(), 0)
        self.assertEqual(User.objects.count(), 0)

    def test_login_with_phone_username_or_email(self):
        client = Client()
        res = self.register_phone(client=client, username='kid01')
        self.assertEqual(res.status_code, 201, res.content)
        client.post('/api/auth/logout/', {})
        res = self.login(username='kid01', client=client)
        self.assertEqual(res.status_code, 200, res.content)
        client.post('/api/auth/logout/', {})
        res = self.login(username='13800138000', client=client)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['user']['username'], 'kid01')
        self.assertEqual(res.json()['user']['phone'], self.PHONE)
        client.post('/api/auth/logout/', {})
        res = self.login(username='+86 138-0013-8000', password='Wrong-Pass-2027', client=client)
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.json()['error'], '用户名或密码错误')

        # 邮箱注册的账号也能用邮箱登录
        email_client = Client()
        self.register(username='mailuser', email='mailuser@example.com', client=email_client)
        email_client.post('/api/auth/logout/', {})
        res = self.login(username='MailUser@Example.com', client=email_client)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['user']['username'], 'mailuser')

    def test_phone_user_can_keep_or_clear_email_in_profile(self):
        client = Client()
        self.register_phone(client=client)
        res = self.post_json('/api/auth/profile/', {'email': ''}, client=client)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['user']['email'], '')
        res = self.post_json('/api/auth/profile/', {'email': 'later@example.com', 'nickname': '后来'}, client=client)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertTrue(res.json()['emailSent'])
        self.assertEqual(res.json()['user']['email'], 'later@example.com')
        self.assertFalse(res.json()['user']['emailVerified'])
        # 有手机号时可以把邮箱重新清空（不再发信）
        res = self.post_json('/api/auth/profile/', {'email': ''}, client=client)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertFalse(res.json()['emailSent'])
        self.assertEqual(res.json()['user']['email'], '')
        self.assertFalse(res.json()['user']['emailVerified'])
        # 但没有手机号的邮箱账号不能清空邮箱
        mail.outbox = []
        self.register(username='mailonly', email='mailonly@example.com')
        res = self.post_json('/api/auth/profile/', {'email': ''})
        self.assertEqual(res.status_code, 400)
        self.assertIn('email', res.json()['errors'])
        res = self.post_json('/api/auth/profile/', {'email': 'changed@example.com'})
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()['emailSent'])


class PhoneBindTests(BaseApiTestCase):
    PHONE = '13900139000'

    def setUp(self):
        super().setUp()
        self.register()  # xiaoming，self.client 已登录
        sms_outbox.clear()

    def send_bind_code(self, phone=PHONE, expect=200, client=None):
        res = self.post_json('/api/auth/phone/send-code/', {'phone': phone, 'purpose': 'bind'}, client=client)
        self.assertEqual(res.status_code, expect, res.content)
        return res

    def make_phone_user(self, phone, username):
        client = Client()
        res = self.post_json('/api/auth/phone/send-code/', {'phone': phone, 'purpose': 'register'}, client=client)
        self.assertEqual(res.status_code, 200, res.content)
        code = sms_code()
        res = self.post_json('/api/auth/register/', {
            'phone': phone, 'code': code, 'username': username,
            'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 201, res.content)
        return client

    def test_bind_phone_flow(self):
        res = self.send_bind_code()
        data = res.json()
        self.assertTrue(data['ok'])
        self.assertNotIn('devCode', data)
        self.assertEqual(sms_outbox[-1]['phone'], self.PHONE)
        self.assertIn('绑定手机号', sms_outbox[-1]['content'])
        code = sms_code()

        res = self.post_json('/api/auth/phone/bind/', {'phone': self.PHONE, 'code': code})
        self.assertEqual(res.status_code, 200, res.content)
        body = res.json()
        self.assertTrue(body['ok'])
        self.assertEqual(body['phone'], self.PHONE)
        self.assertTrue(body['user']['phoneVerified'])
        self.assertEqual(body['user']['phone'], self.PHONE)
        me = self.client.get('/api/auth/me/').json()['user']
        self.assertEqual(me['phone'], self.PHONE)
        self.assertTrue(me['phoneVerified'])
        profile = UserProfile.objects.get(user__username='xiaoming')
        self.assertEqual(profile.phone, self.PHONE)
        self.assertTrue(profile.phone_verified)
        self.assertIsNotNone(profile.phone_verified_at)

        # 验证码一次性
        res = self.post_json('/api/auth/phone/bind/', {'phone': self.PHONE, 'code': code})
        self.assertEqual(res.status_code, 400)
        # 已绑定且已验证的手机号不再发码
        res = self.send_bind_code(expect=400)
        self.assertIn('phone', res.json()['errors'])

        # 绑定后可以用手机号登录
        self.client.post('/api/auth/logout/', {})
        self.assertEqual(self.login(username=self.PHONE).status_code, 200)

    def test_bind_requires_login(self):
        anon = Client()
        res = self.post_json('/api/auth/phone/send-code/', {'phone': self.PHONE, 'purpose': 'bind'}, client=anon)
        self.assertEqual(res.status_code, 401)
        res = self.post_json('/api/auth/phone/bind/', {'phone': self.PHONE, 'code': '123456'}, client=anon)
        self.assertEqual(res.status_code, 401)

    def test_bind_conflicts_replace_and_release_old_phone(self):
        self.make_phone_user('13700137000', 'otherkid')
        res = self.send_bind_code('13700137000', expect=400)
        self.assertIn('phone', res.json()['errors'])
        res = self.post_json('/api/auth/phone/bind/', {'phone': '13700137000', 'code': '123456'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])

        # 绑定一个，再换绑另一个：旧号码释放，可被新账号注册
        self.send_bind_code(self.PHONE)
        self.assertEqual(
            self.post_json('/api/auth/phone/bind/', {'phone': self.PHONE, 'code': sms_code()}).status_code, 200,
        )
        second = '13600136000'
        self.send_bind_code(second)
        res = self.post_json('/api/auth/phone/bind/', {'phone': second, 'code': sms_code()})
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(UserProfile.objects.get(user__username='xiaoming').phone, second)
        self.assertFalse(UserProfile.objects.filter(phone=self.PHONE).exists())
        self.make_phone_user(self.PHONE, 'reuser')

    def test_bind_validation_and_wrong_code(self):
        res = self.post_json('/api/auth/phone/bind/', {'phone': '123', 'code': '123456'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])
        res = self.post_json('/api/auth/phone/bind/', {'phone': self.PHONE, 'code': ''})
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        # 未发码直接绑定
        res = self.post_json('/api/auth/phone/bind/', {'phone': self.PHONE, 'code': '123456'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        # 发码后填错
        self.send_bind_code()
        res = self.post_json('/api/auth/phone/bind/', {'phone': self.PHONE, 'code': '000000'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        self.assertFalse(UserProfile.objects.get(user__username='xiaoming').phone)

    def test_bind_rejects_register_purpose_code(self):
        # 先给一个未绑定的手机号发「注册」用途验证码，不能用于绑定
        phone = '13500135000'
        res = self.post_json('/api/auth/phone/send-code/', {'phone': phone, 'purpose': 'register'}, client=Client())
        self.assertEqual(res.status_code, 200, res.content)
        reg_code = sms_code()
        res = self.post_json('/api/auth/phone/bind/', {'phone': phone, 'code': reg_code})
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        self.assertEqual(self.client.get('/api/auth/me/').json()['user']['phone'], '')


class PasswordResetByPhoneTests(BaseApiTestCase):
    PHONE = '13800138000'

    def setUp(self):
        super().setUp()
        client = Client()
        res = self.post_json('/api/auth/phone/send-code/', {'phone': self.PHONE, 'purpose': 'register'}, client=client)
        self.assertEqual(res.status_code, 200, res.content)
        code = sms_code()
        res = self.post_json('/api/auth/register/', {
            'phone': self.PHONE, 'code': code, 'username': 'phonekid',
            'password': STRONG_PASSWORD, 'password2': STRONG_PASSWORD,
        }, client=client)
        self.assertEqual(res.status_code, 201, res.content)
        self.user_client = client  # 已登录的会话，用于验证重置后旧会话失效
        mail.outbox = []
        sms_outbox.clear()
        self.anon = Client()

    def forgot_phone(self, phone=PHONE, client=None, expect=200):
        res = self.post_json('/api/auth/password/forgot/', {'phone': phone}, client=client or self.anon)
        self.assertEqual(res.status_code, expect, res.content)
        return res

    def reset_by_phone(self, code, password, password2=None, phone=PHONE, client=None):
        return self.post_json('/api/auth/password/reset/', {
            'phone': phone, 'code': code,
            'password': password, 'password2': password if password2 is None else password2,
        }, client=client or self.anon)

    def test_forgot_phone_generic_and_only_registered_receives_sms(self):
        res = self.forgot_phone('13900139000')
        body = res.json()
        self.assertTrue(body['ok'])
        self.assertIn('如果该手机号已注册', body['message'])
        self.assertNotIn('devCode', body)
        self.assertEqual(len(sms_outbox), 0)

        res = self.forgot_phone('+86 138 0013 8000')
        body = res.json()
        self.assertTrue(body['ok'])
        self.assertIn('如果该手机号已注册', body['message'])
        self.assertNotIn('devCode', body)  # 仅 DEBUG + 控制台短信后端才附带
        self.assertEqual(len(sms_outbox), 1)
        msg = sms_outbox[0]
        self.assertEqual(msg['phone'], self.PHONE)
        self.assertIn('找回密码', msg['content'])
        code = sms_code(msg)
        self.assertRegex(code, r'^\d{6}$')
        row = PhoneCode.objects.get(phone=self.PHONE, purpose=PhoneCode.PURPOSE_RESET)
        self.assertNotEqual(row.code_hash, code)
        self.assertIsNone(row.used_at)

    def test_forgot_phone_validation_and_rate_limits(self):
        res = self.post_json('/api/auth/password/forgot/', {'phone': ''}, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])
        res = self.post_json('/api/auth/password/forgot/', {'phone': '123'}, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])
        self.assertEqual(self.anon.get('/api/auth/password/forgot/').status_code, 405)

        self.forgot_phone()
        res = self.forgot_phone(expect=429)  # 60 秒冷却
        self.assertIn('60', res.json()['error'])
        # 绕过冷却后：同一手机号 15 分钟内最多 5 条
        for _ in range(4):
            cache.delete(f'rl:forgot-phone-cd:{phone_hash(self.PHONE)}')
            self.forgot_phone()
        cache.delete(f'rl:forgot-phone-cd:{phone_hash(self.PHONE)}')
        res = self.forgot_phone(expect=429)
        self.assertIn('频繁', res.json()['error'])
        self.assertEqual(len(sms_outbox), 5)

    def test_reset_by_phone_flow(self):
        self.forgot_phone()
        code = sms_code()
        new_password = 'Br@nd-New-Pass-2027'

        # 弱密码与两次不一致：不消耗验证码
        res = self.reset_by_phone(code, '12345678')
        self.assertEqual(res.status_code, 400)
        self.assertIn('password', res.json()['errors'])
        res = self.reset_by_phone(code, new_password, 'Other-Pass-2027')
        self.assertEqual(res.status_code, 400)
        self.assertIn('password2', res.json()['errors'])
        self.assertIsNone(PhoneCode.objects.get(phone=self.PHONE, purpose=PhoneCode.PURPOSE_RESET).used_at)
        # 验证码填错
        wrong = '000000' if code != '000000' else '111111'
        res = self.reset_by_phone(wrong, new_password)
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])

        res = self.reset_by_phone(code, new_password)
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.json()['username'], 'phonekid')
        self.assertIsNotNone(PhoneCode.objects.get(phone=self.PHONE, purpose=PhoneCode.PURPOSE_RESET).used_at)
        # 旧的已登录会话因密码变更失效
        self.assertIsNone(self.user_client.get('/api/auth/me/').json()['user'])
        # 旧密码失效、新密码可登录，手机号与用户名都能作为账号
        self.assertEqual(self.login(username='phonekid', password=STRONG_PASSWORD, client=Client()).status_code, 400)
        self.assertEqual(self.login(username='phonekid', password=new_password, client=Client()).status_code, 200)
        self.assertEqual(self.login(username=self.PHONE, password=new_password, client=Client()).status_code, 200)
        # 验证码一次性
        res = self.reset_by_phone(code, 'Third-Pass-2027')
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        # 通过短信重置说明控制着该手机号，顺带标记为已验证
        self.assertTrue(UserProfile.objects.get(user__username='phonekid').phone_verified)

    def test_reset_by_phone_rejects_unregistered_expired_and_cross_purpose(self):
        new_password = 'Br@nd-New-Pass-2027'
        # 未注册手机号：与验证码错误返回同一句提示，避免枚举
        res = self.reset_by_phone('123456', new_password, phone='13900139000')
        self.assertEqual(res.status_code, 400)
        self.assertIn('验证码错误或已过期', res.json()['errors']['code'])

        # 过期
        self.forgot_phone()
        code = sms_code()
        PhoneCode.objects.filter(phone=self.PHONE, purpose=PhoneCode.PURPOSE_RESET).update(
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        res = self.reset_by_phone(code, new_password)
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        self.assertTrue(UserProfile.objects.get(user__username='phonekid').phone_verified)

        # 绑定用途的验证码不能用来重置密码
        bind_client = Client()
        res = self.post_json('/api/auth/phone/send-code/', {'phone': self.PHONE, 'purpose': 'bind'}, client=bind_client)
        self.assertEqual(res.status_code, 401)  # 未登录不能发绑定码
        self.user_client.post('/api/auth/login/', data=json.dumps({
            'username': 'phonekid', 'password': STRONG_PASSWORD,
        }), content_type='application/json')
        res = self.post_json('/api/auth/phone/send-code/', {'phone': self.PHONE, 'purpose': 'bind'}, client=self.user_client)
        self.assertEqual(res.status_code, 400)  # 该号码已被当前账号绑定（注册时已验证）
        self.assertIn('phone', res.json()['errors'])
        # 换一个手机号发绑定码，再拿去重置密码：用途不匹配
        sms_outbox.clear()
        res = self.post_json('/api/auth/phone/send-code/', {'phone': '13500135000', 'purpose': 'bind'}, client=self.user_client)
        self.assertEqual(res.status_code, 200, res.content)
        bind_code = sms_code()
        res = self.reset_by_phone(bind_code, new_password, phone='13500135000')
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        # 原密码仍然有效
        self.assertEqual(self.login(username='phonekid', password=STRONG_PASSWORD, client=Client()).status_code, 200)

    def test_reset_by_phone_validation(self):
        res = self.post_json('/api/auth/password/reset/', {
            'phone': '123', 'code': '123456', 'password': 'Br@nd-New-Pass-2027', 'password2': 'Br@nd-New-Pass-2027',
        }, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('phone', res.json()['errors'])
        res = self.post_json('/api/auth/password/reset/', {
            'phone': self.PHONE, 'code': '', 'password': 'Br@nd-New-Pass-2027', 'password2': 'Br@nd-New-Pass-2027',
        }, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('code', res.json()['errors'])
        res = self.post_json('/api/auth/password/reset/', {'phone': self.PHONE, 'code': '123456'}, client=self.anon)
        self.assertEqual(res.status_code, 400)
        self.assertIn('password', res.json()['errors'])
        # 邮箱找回通道仍可用；该账号注册时没填邮箱，所以不会发信
        mail.outbox = []
        res = self.post_json('/api/auth/password/forgot/', {'email': 'phonekid@example.com'}, client=self.anon)
        self.assertEqual(res.status_code, 200)
        self.assertIn('如果该邮箱已注册', res.json()['message'])
        self.assertEqual(len(mail.outbox), 0)

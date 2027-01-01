import json

from django.conf import settings
from django.contrib import admin
from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from .models import ContactMessage

URL = '/api/contact/messages/'

VALID = {
    'name': '李老师',
    'identity': 'teacher',
    'email': 'li@example.com',
    'topic': 'content',
    'content': '三年级数学第二单元的参考答案有误，请核对一下。',
}


@override_settings(
    SECURE_SSL_REDIRECT=False,
    SESSION_COOKIE_SECURE=False,
    CSRF_COOKIE_SECURE=False,
)
class ContactMessageApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = Client()

    def post_json(self, data, client=None, **extra):
        client = client or self.client
        return client.post(URL, data=json.dumps(data), content_type='application/json', **extra)

    def test_create_message_saves_row_and_returns_record(self):
        res = self.post_json(VALID)
        self.assertEqual(res.status_code, 201, res.content)
        body = res.json()
        self.assertTrue(body['ok'])
        msg = body['message']
        self.assertEqual(msg['name'], '李老师')
        self.assertEqual(msg['identity'], 'teacher')
        self.assertEqual(msg['identityLabel'], '教师')
        self.assertEqual(msg['email'], 'li@example.com')
        self.assertEqual(msg['topic'], 'content')
        self.assertEqual(msg['topicLabel'], '题库内容纠错')
        self.assertEqual(msg['content'], VALID['content'])
        self.assertRegex(msg['createdAt'], r'^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$')
        row = ContactMessage.objects.get(pk=msg['id'])
        self.assertEqual(row.name, '李老师')
        self.assertEqual(row.identity, 'teacher')
        self.assertEqual(row.email, 'li@example.com')
        self.assertEqual(row.topic, 'content')
        self.assertEqual(row.content, VALID['content'])
        self.assertIsNotNone(row.created_at)

    def test_create_trims_whitespace(self):
        payload = dict(VALID, name='  王妈妈  ', email='  wang@example.com  ', content='  ' + VALID['content'] + '  ')
        res = self.post_json(payload)
        self.assertEqual(res.status_code, 201, res.content)
        row = ContactMessage.objects.get(pk=res.json()['message']['id'])
        self.assertEqual(row.name, '王妈妈')
        self.assertEqual(row.email, 'wang@example.com')
        self.assertEqual(row.content, VALID['content'])

    def test_validation_errors(self):
        cases = [
            ({'name': ''}, 'name'),
            ({'name': '   '}, 'name'),
            ({'name': '李' * 41}, 'name'),
            ({'name': 123}, 'name'),
            ({'identity': ''}, 'identity'),
            ({'identity': 'admin'}, 'identity'),
            ({'email': ''}, 'email'),
            ({'email': 'not-an-email'}, 'email'),
            ({'email': 'a' * 115 + '@example.com'}, 'email'),
            ({'email': ['a@b.com']}, 'email'),
            ({'topic': ''}, 'topic'),
            ({'topic': 'spam'}, 'topic'),
            ({'content': ''}, 'content'),
            ({'content': '太短了'}, 'content'),
            ({'content': '字' * 2001}, 'content'),
            ({'content': {'a': 1}}, 'content'),
        ]
        for patch, field in cases:
            cache.clear()
            payload = dict(VALID, **patch)
            res = self.post_json(payload)
            self.assertEqual(res.status_code, 400, f'{patch} -> {res.content}')
            body = res.json()
            self.assertIn('error', body)
            self.assertIn(field, body.get('errors', {}), f'{patch} 应报 {field} 字段错误')
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_missing_fields_reports_all(self):
        res = self.post_json({})
        self.assertEqual(res.status_code, 400)
        errors = res.json()['errors']
        self.assertEqual(set(errors), {'name', 'identity', 'email', 'topic', 'content'})
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_all_choices_accepted(self):
        for identity in ('parent', 'teacher', 'student', 'other'):
            for topic in ('content', 'template', 'cooperation', 'bug', 'other'):
                cache.clear()
                res = self.post_json(dict(VALID, identity=identity, topic=topic))
                self.assertEqual(res.status_code, 201, f'{identity}/{topic}: {res.content}')
        self.assertEqual(ContactMessage.objects.count(), 20)

    def test_method_not_allowed(self):
        for method in ('get', 'put', 'patch', 'delete'):
            res = getattr(self.client, method)(URL)
            self.assertEqual(res.status_code, 405, method)
            self.assertEqual(res['Allow'], 'POST')
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_invalid_body_rejected(self):
        bad_bodies = [
            (b'', 400),
            (b'not json', 400),
            (b'[]', 400),
            (b'"text"', 400),
            (b'\xff\xfe', 400),
        ]
        for body, status in bad_bodies:
            cache.clear()
            res = self.client.post(URL, data=body, content_type='application/json')
            self.assertEqual(res.status_code, status, f'{body!r} -> {res.content}')
            self.assertIn('error', res.json())

    def test_oversized_body_rejected(self):
        payload = dict(VALID, content='字' * 40000)
        res = self.post_json(payload)
        self.assertEqual(res.status_code, 413)
        self.assertIn('error', res.json())
        self.assertEqual(ContactMessage.objects.count(), 0)

    def test_rate_limit(self):
        for i in range(10):
            res = self.post_json(dict(VALID, name=f'访客{i}'))
            self.assertEqual(res.status_code, 201, res.content)
        blocked = self.post_json(dict(VALID, name='访客11'))
        self.assertEqual(blocked.status_code, 429)
        self.assertIn('error', blocked.json())
        self.assertEqual(ContactMessage.objects.count(), 10)

    def test_csrf_required_and_token_allows_submit(self):
        client = Client(enforce_csrf_checks=True)
        denied = self.post_json(VALID, client=client)
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(ContactMessage.objects.count(), 0)
        token = client.get('/api/auth/csrf/').json()['csrfToken']
        self.assertTrue(token)
        created = self.post_json(VALID, client=client, HTTP_X_CSRFTOKEN=token)
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(ContactMessage.objects.count(), 1)

    def test_admin_registered(self):
        self.assertTrue(admin.site.is_registered(ContactMessage))


@override_settings(
    SECURE_SSL_REDIRECT=False,
    SESSION_COOKIE_SECURE=False,
    CSRF_COOKIE_SECURE=False,
)
class ContactMessageAdminTests(TestCase):
    def setUp(self):
        cache.clear()
        self.admin_user = User.objects.create_superuser('admin', 'admin@example.com', 'Admin-Pass-2027')
        self.client = Client()
        self.client.force_login(self.admin_user)

    def admin_menus(self):
        html = self.client.get('/admin/').content.decode('utf-8')
        start = html.find('var menus=') + len('var menus=')
        end = html.find('</script>', start)
        return json.loads(html[start:end].strip().rstrip(';'))

    def test_menu_config_first_level_and_second_level_named_contact(self):
        menus = settings.SIMPLEUI_CONFIG['menus']
        self.assertFalse(settings.SIMPLEUI_CONFIG['system_keep'])
        self.assertEqual(menus[0]['name'], '在线留言')
        self.assertEqual(menus[0]['models'][0]['name'], '在线留言')
        self.assertEqual(menus[0]['models'][0]['url'], '/admin/exercises/contactmessage/')
        self.assertEqual([m['name'] for m in menus], ['在线留言', '账号与云同步', '认证和授权'])

    def test_admin_sidebar_has_contact_menu_and_keeps_other_groups(self):
        menus = self.admin_menus()
        names = [item['name'] for item in menus]
        self.assertEqual(names[0], '在线留言')
        self.assertIn('账号与云同步', names)
        self.assertIn('认证和授权', names)
        self.assertNotIn('Exercises', names)
        sub = menus[0]['models'][0]
        self.assertEqual(sub['name'], '在线留言')
        self.assertEqual(sub['url'], '/admin/exercises/contactmessage/')

    def test_changelist_queries_real_rows_from_database(self):
        old = ContactMessage.objects.create(
            name='张爸爸', identity='parent', email='zhang@example.com',
            topic='template', content='希望增加五年级上册的英语单词默写模板。',
        )
        new = ContactMessage.objects.create(
            name='李老师', identity='teacher', email='li@example.com',
            topic='content', content='三年级数学第二单元的参考答案有误，请核对一下。',
        )
        res = self.client.get('/admin/exercises/contactmessage/')
        self.assertEqual(res.status_code, 200)
        self.assertContains(res, '张爸爸')
        self.assertContains(res, 'zhang@example.com')
        self.assertContains(res, '模板需求与建议')
        self.assertContains(res, '李老师')
        self.assertContains(res, 'li@example.com')
        self.assertContains(res, '三年级数学第二单元的参考答案有误，请核对一下。')
        self.assertContains(res, f'/admin/exercises/contactmessage/{old.id}/change/')
        self.assertContains(res, f'/admin/exercises/contactmessage/{new.id}/change/')
        rows = list(res.context['cl'].result_list)
        self.assertEqual(rows, [new, old])

    def test_changelist_search_and_filters(self):
        ContactMessage.objects.create(
            name='张爸爸', identity='parent', email='zhang@example.com',
            topic='template', content='希望增加五年级上册的英语单词默写模板。',
        )
        ContactMessage.objects.create(
            name='李老师', identity='teacher', email='li@example.com',
            topic='content', content='三年级数学第二单元的参考答案有误，请核对一下。',
        )
        res = self.client.get('/admin/exercises/contactmessage/', {'q': 'li@example.com'})
        self.assertEqual(res.status_code, 200)
        self.assertContains(res, '李老师')
        self.assertNotContains(res, '张爸爸')
        res = self.client.get('/admin/exercises/contactmessage/', {'topic__exact': 'template'})
        self.assertEqual(res.status_code, 200)
        self.assertContains(res, '张爸爸')
        self.assertNotContains(res, '李老师')

    def test_changelist_requires_staff_login(self):
        anon = Client()
        res = anon.get('/admin/exercises/contactmessage/')
        self.assertEqual(res.status_code, 302)
        self.assertIn('/admin/login/', res['Location'])

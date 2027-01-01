"""短信发送（可插拔后端）。

- 本地开发（DEBUG=True）默认 ConsoleSmsBackend：只把短信内容打印到 runserver 控制台
- 生产默认 HttpSmsBackend：POST JSON {phone, content} 到 SMS_HTTP_URL（可选 Bearer Token）
- 测试使用 LocmemSmsBackend：写入模块级 outbox 供断言，不真正发请求

通过 settings.SMS_BACKEND 指定后端类路径，任何实现 send(phone, content) 的类均可接入。
"""

import json
import logging
import urllib.error
import urllib.request

from django.conf import settings
from django.utils.module_loading import import_string

logger = logging.getLogger(__name__)

DEFAULT_BACKEND = 'accounts.sms.ConsoleSmsBackend'
PRODUCTION_BACKEND = 'accounts.sms.HttpSmsBackend'

# LocmemSmsBackend 的发送记录：[{phone, content}]，测试用
outbox = []


class SmsError(Exception):
    """短信发送失败。"""


class ConsoleSmsBackend:
    """开发用：把短信打印到控制台（与 Django console 邮件后端一致的自测体验）。"""

    def send(self, phone, content):
        line = f'[SMS] to={phone} content={content}'
        logger.info(line)
        print(line, flush=True)


class LocmemSmsBackend:
    """测试用：写入进程内 outbox。"""

    def send(self, phone, content):
        outbox.append({'phone': str(phone), 'content': str(content)})


class HttpSmsBackend:
    """通用 HTTP 短信网关：POST JSON {phone, content}，支持 Authorization: Bearer <token>。"""

    def send(self, phone, content):
        url = str(getattr(settings, 'SMS_HTTP_URL', '') or '').strip()
        if not url:
            raise SmsError('未配置 SMS_HTTP_URL')
        token = str(getattr(settings, 'SMS_HTTP_TOKEN', '') or '').strip()
        timeout = int(getattr(settings, 'SMS_HTTP_TIMEOUT', 10) or 10)
        payload = json.dumps({'phone': str(phone), 'content': str(content)}, ensure_ascii=False).encode('utf-8')
        headers = {'Content-Type': 'application/json; charset=utf-8'}
        if token:
            headers['Authorization'] = f'Bearer {token}'
        request = urllib.request.Request(url, data=payload, headers=headers, method='POST')
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                if not 200 <= response.status < 300:
                    raise SmsError(f'短信网关返回 HTTP {response.status}')
        except SmsError:
            raise
        except (urllib.error.URLError, OSError, ValueError) as exc:
            raise SmsError(f'短信网关请求失败：{exc}') from exc


def backend_path():
    """解析当前生效的短信后端类路径（未配置时按 DEBUG 选择控制台 / HTTP 网关）。"""
    configured = str(getattr(settings, 'SMS_BACKEND', '') or '').strip()
    if configured:
        return configured
    return DEFAULT_BACKEND if settings.DEBUG else PRODUCTION_BACKEND


def is_console_backend():
    return backend_path().endswith('ConsoleSmsBackend')


def send_sms(phone, content):
    """按当前后端发送一条短信；发送失败抛出异常，由调用方决定回滚与提示。"""
    backend_cls = import_string(backend_path())
    backend_cls().send(phone, content)

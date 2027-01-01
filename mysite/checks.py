"""项目级部署安全检查。

django-simpleui 在 ready() 中移除 XFrameOptionsMiddleware，
由 ForceSecurityHeadersMiddleware 兜底补齐 X-Frame-Options / nosniff / Referrer-Policy。
这里把 W002 静默并换成对项目实际中间件的强校验。
"""

from django.core.checks import Error, Tags, register

from .middleware import ForceSecurityHeadersMiddleware

MIDDLEWARE_PATH = 'mysite.middleware.ForceSecurityHeadersMiddleware'


@register(Tags.security, deploy=True)
def check_force_security_headers(app_configs, **kwargs):
    from django.conf import settings

    if MIDDLEWARE_PATH not in settings.MIDDLEWARE:
        return [
            Error(
                '缺少 mysite.middleware.ForceSecurityHeadersMiddleware，'
                'simpleui 移除 XFrameOptionsMiddleware 后将无法下发 X-Frame-Options 响应头。',
                id='mysite.E001',
            )
        ]
    if settings.X_FRAME_OPTIONS != 'SAMEORIGIN':
        return [
            # DENY 会连 simpleui 后台的同源 iframe 一起拒掉，故用 SAMEORIGIN
            Error('X_FRAME_OPTIONS 必须为 SAMEORIGIN。', id='mysite.E002')
        ]
    return []

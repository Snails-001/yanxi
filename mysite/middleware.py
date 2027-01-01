"""安全响应头兜底中间件。

django-simpleui 会在 AppConfig.ready() 中无条件移除
django.middleware.clickjacking.XFrameOptionsMiddleware，导致部署后
X-Frame-Options 响应头丢失。此中间件在响应阶段强制补齐，防止点击劫持。
"""


class ForceSecurityHeadersMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response['X-Frame-Options'] = 'DENY'
        response['X-Content-Type-Options'] = 'nosniff'
        response['Referrer-Policy'] = 'same-origin'
        return response

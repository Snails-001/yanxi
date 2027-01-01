"""安全响应头兜底中间件。

django-simpleui 会在 AppConfig.ready() 中无条件移除
django.middleware.clickjacking.XFrameOptionsMiddleware，导致部署后
X-Frame-Options 响应头丢失。此中间件在响应阶段强制补齐，防止点击劫持。
用 SAMEORIGIN 而非 DENY：simpleui 的工作区标签页靠同源 iframe 加载模型页，
DENY 会把后台内容区整个拒掉（浏览器报「拒绝了我们的连接请求」）。
"""


class ForceSecurityHeadersMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response['X-Frame-Options'] = 'SAMEORIGIN'
        response['X-Content-Type-Options'] = 'nosniff'
        response['Referrer-Policy'] = 'same-origin'
        return response

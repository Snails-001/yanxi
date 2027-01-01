import django
from django.http import JsonResponse
from django.utils import timezone


def index(request):
    """前端接口：返回应用与后端环境信息。"""
    return JsonResponse({
        'app': 'exercises',
        'message': 'Django 后端接口已就绪',
        'django_version': django.get_version(),
        'server_time': timezone.localtime().strftime('%Y-%m-%d %H:%M:%S'),
    })

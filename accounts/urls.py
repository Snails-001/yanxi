from django.urls import path

from . import api

app_name = 'accounts'

urlpatterns = [
    path('auth/csrf/', api.csrf_token, name='csrf'),
    path('auth/register/', api.register, name='register'),
    path('auth/login/', api.login_view, name='login'),
    path('auth/logout/', api.logout_view, name='logout'),
    path('auth/me/', api.me, name='me'),
    path('auth/password/', api.change_password, name='password'),
    path('auth/password/forgot/', api.forgot_password, name='password_forgot'),
    path('auth/password/reset/', api.reset_password, name='password_reset'),
    path('auth/profile/', api.update_profile, name='profile'),
    path('auth/email/send-verification/', api.send_verification_email, name='email_send_verification'),
    path('auth/email/verify/', api.verify_email, name='email_verify'),
    path('auth/phone/send-code/', api.send_phone_code, name='phone_send_code'),
    path('auth/phone/bind/', api.bind_phone, name='phone_bind'),
    path('wrongbook/', api.wrongbook, name='wrongbook'),
    path('print-records/', api.print_records, name='print_records'),
]

from django.conf import settings
from django.db import models
from django.db.models import Q


class UserProfile(models.Model):
    """用户扩展资料：昵称、年级与联系方式。账号主体复用 django.contrib.auth.User。"""

    GRADE_CHOICES = [(i, f'{i} 年级') for i in range(1, 7)]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
        verbose_name='用户',
    )
    nickname = models.CharField('昵称', max_length=30, blank=True, default='')
    grade = models.PositiveSmallIntegerField('年级', null=True, blank=True, choices=GRADE_CHOICES)
    email_verified = models.BooleanField('邮箱已验证', default=False)
    email_verified_at = models.DateTimeField('邮箱验证时间', null=True, blank=True)
    phone = models.CharField('手机号', max_length=20, blank=True, default='', db_index=True)
    phone_verified = models.BooleanField('手机号已验证', default=False)
    phone_verified_at = models.DateTimeField('手机号验证时间', null=True, blank=True)
    created_at = models.DateTimeField('创建时间', auto_now_add=True)

    class Meta:
        verbose_name = '用户资料'
        verbose_name_plural = '用户资料'
        constraints = [
            # 手机号全局唯一，但允许大量未绑定手机号的账号以空字符串并存
            models.UniqueConstraint(fields=['phone'], condition=~Q(phone=''), name='uniq_profile_phone'),
        ]

    def __str__(self):
        return f'{self.user.username} 的资料'


class PhoneCode(models.Model):
    """短信验证码：数据库只存加盐哈希 + 错误次数，明文仅在短信中发送。"""

    PURPOSE_REGISTER = 'register'
    PURPOSE_BIND = 'bind'
    PURPOSE_RESET = 'reset'
    PURPOSE_CHOICES = [
        (PURPOSE_REGISTER, '手机号注册'),
        (PURPOSE_BIND, '绑定手机'),
        (PURPOSE_RESET, '找回密码'),
    ]

    phone = models.CharField('手机号', max_length=20)
    purpose = models.CharField('用途', max_length=12, choices=PURPOSE_CHOICES)
    code_hash = models.CharField('验证码哈希', max_length=64)
    salt = models.CharField('盐', max_length=32)
    attempts = models.PositiveSmallIntegerField('错误次数', default=0)
    expires_at = models.DateTimeField('过期时间')
    used_at = models.DateTimeField('使用时间', null=True, blank=True)
    created_at = models.DateTimeField('创建时间', auto_now_add=True)

    class Meta:
        verbose_name = '短信验证码'
        verbose_name_plural = '短信验证码'
        indexes = [
            models.Index(fields=['phone', 'purpose'], name='phonecode_phone_purpose_idx'),
            models.Index(fields=['expires_at'], name='phonecode_expires_idx'),
        ]

    def __str__(self):
        return f'{self.phone} · {self.purpose} · {self.code_hash[:8]}'


class AuthToken(models.Model):
    """邮箱验证与找回密码的一次性令牌：数据库只存哈希，便于验证/重置时核销与过期校验。"""

    PURPOSE_VERIFY = 'verify'
    PURPOSE_RESET = 'reset'
    PURPOSE_CHOICES = [
        (PURPOSE_VERIFY, '邮箱验证'),
        (PURPOSE_RESET, '重置密码'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='auth_tokens',
        verbose_name='用户',
    )
    purpose = models.CharField('用途', max_length=12, choices=PURPOSE_CHOICES)
    token_hash = models.CharField('令牌哈希', max_length=64, unique=True)
    email = models.EmailField('目标邮箱', max_length=254, blank=True, default='')
    expires_at = models.DateTimeField('过期时间')
    used_at = models.DateTimeField('使用时间', null=True, blank=True)
    created_at = models.DateTimeField('创建时间', auto_now_add=True)

    class Meta:
        verbose_name = '账号令牌'
        verbose_name_plural = '账号令牌'
        indexes = [
            models.Index(fields=['user', 'purpose'], name='authtoken_user_purpose_idx'),
            models.Index(fields=['expires_at'], name='authtoken_expires_idx'),
        ]

    def __str__(self):
        return f'{self.user.username} · {self.purpose} · {self.token_hash[:8]}'


class WrongBookItem(models.Model):
    """登录用户的错题本条目：按账号保存在服务端，客户端以题目 id 全集同步。"""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='wrong_items',
        verbose_name='用户',
    )
    question_id = models.CharField('题目 ID', max_length=80)
    subject = models.CharField('学科', max_length=16, blank=True, default='')
    added_at = models.DateTimeField('加入时间', auto_now_add=True)

    class Meta:
        verbose_name = '错题本记录'
        verbose_name_plural = '错题本记录'
        constraints = [
            models.UniqueConstraint(fields=['user', 'question_id'], name='uniq_wrongbook_user_question'),
        ]
        indexes = [
            models.Index(fields=['user', 'added_at'], name='wrongbook_user_added_idx'),
        ]

    def __str__(self):
        return f'{self.user.username} · {self.question_id}'


class PrintRecord(models.Model):
    """登录用户的打印记录：payload 存与前端一致的记录对象（已清洗）。"""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='print_records',
        verbose_name='用户',
    )
    client_id = models.CharField('记录 ID', max_length=80)
    fingerprint_hash = models.CharField('内容指纹哈希', max_length=64)
    subject_key = models.CharField('学科键', max_length=24, blank=True, default='')
    title = models.CharField('标题', max_length=200, blank=True, default='')
    created_ms = models.BigIntegerField('创建时间戳（毫秒）', default=0)
    payload = models.JSONField('记录内容', default=dict)
    updated_at = models.DateTimeField('更新时间', auto_now=True)
    created_at = models.DateTimeField('创建时间', auto_now_add=True)

    class Meta:
        verbose_name = '打印记录'
        verbose_name_plural = '打印记录'
        constraints = [
            models.UniqueConstraint(fields=['user', 'fingerprint_hash'], name='uniq_printrecord_user_fp'),
        ]
        indexes = [
            models.Index(fields=['user', '-created_ms'], name='printrecord_user_created_idx'),
        ]
        ordering = ['-created_ms', '-id']

    def __str__(self):
        return f'{self.user.username} · {self.title or self.client_id}'

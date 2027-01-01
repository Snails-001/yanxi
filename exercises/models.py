from django.core.validators import MaxLengthValidator
from django.db import models


class ContactMessage(models.Model):
    """联系页在线留言：记录访客提交的称呼、身份、邮箱、主题与留言内容。"""

    # 取值与前台 frontend/src/data/site.js 的 contact.identities / contact.topics 保持一致
    IDENTITY_PARENT = 'parent'
    IDENTITY_TEACHER = 'teacher'
    IDENTITY_STUDENT = 'student'
    IDENTITY_OTHER = 'other'
    IDENTITY_CHOICES = [
        (IDENTITY_PARENT, '家长'),
        (IDENTITY_TEACHER, '教师'),
        (IDENTITY_STUDENT, '学生'),
        (IDENTITY_OTHER, '其他'),
    ]

    TOPIC_CONTENT = 'content'
    TOPIC_TEMPLATE = 'template'
    TOPIC_COOPERATION = 'cooperation'
    TOPIC_BUG = 'bug'
    TOPIC_OTHER = 'other'
    TOPIC_CHOICES = [
        (TOPIC_CONTENT, '题库内容纠错'),
        (TOPIC_TEMPLATE, '模板需求与建议'),
        (TOPIC_COOPERATION, '合作与授权咨询'),
        (TOPIC_BUG, '网站问题反馈'),
        (TOPIC_OTHER, '其他'),
    ]

    name = models.CharField('称呼', max_length=40)
    identity = models.CharField('身份', max_length=12, choices=IDENTITY_CHOICES, default=IDENTITY_PARENT)
    email = models.EmailField('邮箱', max_length=120)
    topic = models.CharField('主题', max_length=16, choices=TOPIC_CHOICES, default=TOPIC_CONTENT)
    content = models.TextField('留言内容', validators=[MaxLengthValidator(2000)])
    created_at = models.DateTimeField('提交时间', auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = '在线留言'
        verbose_name_plural = '在线留言'
        ordering = ['-created_at', '-id']
        indexes = [
            models.Index(fields=['topic', '-created_at'], name='contactmsg_topic_created_idx'),
        ]

    def __str__(self):
        return f'{self.name} · {self.get_topic_display()} · {self.created_at:%Y-%m-%d %H:%M}'

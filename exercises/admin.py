from django.contrib import admin

from .models import ContactMessage


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'identity_label', 'email', 'topic_label', 'content_preview', 'created_at')
    list_display_links = ('id', 'name')
    list_filter = ('identity', 'topic')
    search_fields = ('name', 'email', 'content')
    readonly_fields = ('created_at',)
    fields = ('name', 'identity', 'email', 'topic', 'content', 'created_at')
    ordering = ('-created_at', '-id')
    date_hierarchy = 'created_at'
    list_per_page = 50

    @admin.display(description='身份', ordering='identity')
    def identity_label(self, obj):
        return obj.get_identity_display()

    @admin.display(description='主题', ordering='topic')
    def topic_label(self, obj):
        return obj.get_topic_display()

    @admin.display(description='留言内容')
    def content_preview(self, obj):
        text = ' '.join(str(obj.content or '').split())
        return text if len(text) <= 40 else f'{text[:40]}…'

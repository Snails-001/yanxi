from django.contrib import admin

from .models import ContactMessage


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ('name', 'identity', 'email', 'topic', 'created_at')
    list_filter = ('identity', 'topic')
    search_fields = ('name', 'email', 'content')
    readonly_fields = ('created_at',)
    list_per_page = 50

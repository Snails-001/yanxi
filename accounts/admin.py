from django.contrib import admin

from .models import AuthToken, PhoneCode, PrintRecord, UserProfile, WrongBookItem


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = (
        'user', 'nickname', 'grade',
        'email_verified', 'email_verified_at',
        'phone', 'phone_verified', 'phone_verified_at',
        'created_at',
    )
    list_filter = ('email_verified', 'phone_verified')
    search_fields = ('user__username', 'user__email', 'nickname', 'phone')
    list_select_related = ('user',)


@admin.register(PhoneCode)
class PhoneCodeAdmin(admin.ModelAdmin):
    list_display = ('phone', 'purpose', 'attempts', 'used_at', 'expires_at', 'created_at')
    list_filter = ('purpose',)
    search_fields = ('phone',)
    readonly_fields = ('created_at',)
    exclude = ('code_hash', 'salt')


@admin.register(AuthToken)
class AuthTokenAdmin(admin.ModelAdmin):
    list_display = ('user', 'purpose', 'email', 'used_at', 'expires_at', 'created_at')
    list_filter = ('purpose',)
    search_fields = ('user__username', 'email')
    list_select_related = ('user',)
    readonly_fields = ('token_hash', 'created_at')


@admin.register(WrongBookItem)
class WrongBookItemAdmin(admin.ModelAdmin):
    list_display = ('user', 'question_id', 'subject', 'added_at')
    list_filter = ('subject',)
    search_fields = ('user__username', 'question_id')
    list_select_related = ('user',)
    date_hierarchy = 'added_at'


@admin.register(PrintRecord)
class PrintRecordAdmin(admin.ModelAdmin):
    list_display = ('user', 'title', 'subject_key', 'created_ms', 'updated_at')
    list_filter = ('subject_key',)
    search_fields = ('user__username', 'title', 'client_id')
    list_select_related = ('user',)
    readonly_fields = ('payload',)
    exclude = ('fingerprint_hash',)

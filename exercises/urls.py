from django.urls import path

from . import api, views

app_name = 'exercises'

urlpatterns = [
    path('', views.index, name='index'),
    path('contact/messages/', api.create_contact_message, name='contact_messages'),
]

from django.contrib import admin
from .models import Vessel, Service, User, VesselTimeline

@admin.register(Vessel)
class VesselAdmin(admin.ModelAdmin):
    list_display = ['vessel_name', 'date', 'opr', 'poc', 'port']

@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ['vessel', 'service_type']

@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ['email', 'name', 'role', 'port']
from django.contrib import admin
from .models import Opr, Poc, ExchangeRate

@admin.register(Opr)
class OprAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'active']
    list_editable = ['active']

@admin.register(Poc)
class PocAdmin(admin.ModelAdmin):
    list_display = ['id', 'name', 'active']
    list_editable = ['active']

@admin.register(ExchangeRate)
class ExchangeRateAdmin(admin.ModelAdmin):
    list_display = ['id', 'month', 'rate']
    ordering = ['-month']
from django.urls import path
from . import views

urlpatterns = [
    path('oprs/',                    views.oprs,                 name='oprs'),
    path('oprs/<int:pk>/',           views.opr_detail,           name='opr_detail'),
    path('pocs/',                    views.pocs,                 name='pocs'),
    path('pocs/<int:pk>/',           views.poc_detail,           name='poc_detail'),
    path('exchange-rates/',          views.exchange_rates,       name='exchange_rates'),
    path('exchange-rates/<int:pk>/', views.exchange_rate_detail, name='exchange_rate_detail'),
    path('agents/',                  views.agents,               name='agents'),        # ← add
    path('agents/<int:pk>/',         views.agent_detail,         name='agent_detail'),  # ← add
    path('',                         views.settings_page,        name='settings-page'),
]
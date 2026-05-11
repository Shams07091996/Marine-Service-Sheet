from django.urls import path
from . import views

urlpatterns = [
    # auth
    path('auth/login/', views.login, name='login'),
    path('auth/me/', views.me, name='me'),

    # vessels
    path('vessels/', views.vessels, name='vessels'),
    path('vessels/<int:pk>/', views.vessel_detail, name='vessel_detail'),

    # users
    path('users/', views.users, name='users'),
    path('users/<int:pk>/', views.user_detail, name='user_detail'),

    # partials
    path('partials/service/<str:key>/', views.service_partial, name='service_partial'),

    # agents
    path('agents/', views.agents),

    # timeline
    path('vessels/<int:pk>/timeline/', views.vessel_timeline),
]
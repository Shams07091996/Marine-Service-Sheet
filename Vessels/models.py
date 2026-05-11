from django.db import models

# Create your models here.
# Vessels/models.py

from django.db import models
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from Masterdata.models import Opr, Poc, Agent   

PORT_CHOICES = [
    ('alexandria', 'Alexandria'),
    ('portsaid', 'Port Said'),
    ('damietta', 'Damietta'),
    ('suez', 'Suez'),
]

ROLE_CHOICES = [
    ('admin', 'Admin'),
    ('readonly', 'Readonly'),
    ('alexandria', 'Alexandria'),
    ('portsaid', 'Port Said'),
    ('damietta', 'Damietta'),
    ('suez', 'Suez'),
]

SERVICE_TYPE_CHOICES = [
    ('Crew Change', 'Crew Change'),
    ('Delivery Parcels', 'Delivery Parcels'),
    ('Delivery Courier', 'Delivery Courier'),
    ('Medical Treatment', 'Medical Treatment'),
    ('Landing', 'Landing'),
    ('Certificates', 'Certificates'),
    ('Fresh Water', 'Fresh Water'),
    ('Cash to Master', 'Cash to Master'),
    ('Others / Remarks', 'Others / Remarks'),
]


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email is required')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save()
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('role', 'admin')
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    email      = models.EmailField(unique=True)
    name       = models.CharField(max_length=100)
    role       = models.CharField(max_length=20, choices=ROLE_CHOICES, default='readonly')
    port       = models.CharField(max_length=20, choices=PORT_CHOICES, blank=True, null=True)
    is_active  = models.BooleanField(default=True)
    is_staff   = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD  = 'email'
    REQUIRED_FIELDS = ['name']
    objects = UserManager()

    def __str__(self):
        return self.email



class Vessel(models.Model):
    vessel_name = models.CharField(max_length=200)
    date        = models.CharField(max_length=16, blank=True)
    opr         = models.ForeignKey(Opr, on_delete=models.SET_NULL, null=True)  
    poc         = models.ForeignKey(Poc, on_delete=models.SET_NULL, null=True, blank=True) 
    port        = models.CharField(max_length=20, choices=PORT_CHOICES)
    created_by  = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)      # actual record creation time
    updated_at = models.DateTimeField(auto_now=True)          # actual last update time
    entered_by  = models.ForeignKey(Agent, on_delete=models.SET_NULL, null=True, blank=True, related_name='vessels_entered')  # ← was User
    sailed_by   = models.ForeignKey(Agent, on_delete=models.SET_NULL, null=True, blank=True, related_name='vessels_sailed')
    sailed_at   = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.vessel_name} — {self.date}"


class Service(models.Model):
    vessel       = models.ForeignKey(Vessel, on_delete=models.CASCADE, related_name='services')
    service_type = models.CharField(max_length=50, choices=SERVICE_TYPE_CHOICES)
    data         = models.JSONField(default=dict)
    handled_by   = models.ForeignKey(Agent, on_delete=models.SET_NULL, null=True, blank=True, related_name='services_handled')


    def __str__(self):
        return f"{self.vessel.vessel_name} — {self.service_type}"
    
TIMELINE_EVENT_CHOICES = [
    ('arrived',           'Arrived'),
    ('berthed',           'Berthed'),
    ('began_operation',   'Began Operation'),
    ('finished_operation','Finished Operation'),
    ('sailed',            'Sailed'),
]

class VesselTimeline(models.Model):
    vessel     = models.ForeignKey(Vessel, on_delete=models.CASCADE, related_name='timeline')
    event      = models.CharField(max_length=30, choices=TIMELINE_EVENT_CHOICES)
    datetime   = models.DateTimeField(null=True, blank=True)
    note       = models.TextField(blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('vessel', 'event')

    def __str__(self):
        return f"{self.vessel.vessel_name} — {self.event} — {self.datetime}"
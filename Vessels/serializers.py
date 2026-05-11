# Vessels/serializers.py

from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Vessel, Service, VesselTimeline
from Masterdata.models import Opr, Poc, Agent


User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ['id', 'email', 'name', 'role', 'port']


class UserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model  = User
        fields = ['id', 'email', 'name', 'role', 'port', 'password']

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class AgentSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Agent
        fields = ['id', 'name']


class ServiceSerializer(serializers.ModelSerializer):
    handled_by_name = serializers.SerializerMethodField()

    class Meta:
        model  = Service
        fields = ['id', 'service_type', 'data', 'handled_by', 'handled_by_name']

    def get_handled_by_name(self, obj):
        return obj.handled_by.name if obj.handled_by else None


class VesselTimelineSerializer(serializers.ModelSerializer):
    class Meta:
        model  = VesselTimeline
        fields = ['id', 'event', 'datetime', 'note']


class VesselSerializer(serializers.ModelSerializer):
    services        = ServiceSerializer(many=True, read_only=True)
    timeline        = VesselTimelineSerializer(many=True, read_only=True)
    opr_name        = serializers.CharField(source='opr.name', read_only=True)
    poc_name        = serializers.CharField(source='poc.name', read_only=True)
    created_by_name = serializers.SerializerMethodField()
    entered_by_name = serializers.SerializerMethodField()
    sailed_by_name  = serializers.SerializerMethodField()

    class Meta:
        model  = Vessel
        fields = [
            'id', 'vessel_name', 'date', 'port',
            'opr', 'opr_name',
            'poc', 'poc_name',
            'created_by', 'created_by_name',
            'entered_by', 'entered_by_name',
            'sailed_by',  'sailed_by_name',
            'sailed_at',
            'services', 'timeline', 'created_at', 'updated_at'
        ]

    def get_created_by_name(self, obj):
        return obj.created_by.name if obj.created_by else None

    def get_entered_by_name(self, obj):
        return obj.entered_by.name if obj.entered_by else None

    def get_sailed_by_name(self, obj):
        return obj.sailed_by.name if obj.sailed_by else None


class VesselWriteSerializer(serializers.ModelSerializer):
    services = ServiceSerializer(many=True, required=False)

    class Meta:
        model  = Vessel
        fields = [
            'id', 'vessel_name', 'date', 'port', 'opr', 'poc',
            'entered_by', 'sailed_by', 'sailed_at',
            'services'
        ]

    def create(self, validated_data):
        services_data = validated_data.pop('services', [])
        vessel = Vessel.objects.create(**validated_data)
        for svc in services_data:
            Service.objects.create(vessel=vessel, **svc)
        return vessel

    def update(self, instance, validated_data):
        services_data = validated_data.pop('services', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if services_data is not None:
            instance.services.all().delete()
            for svc in services_data:
                Service.objects.create(vessel=instance, **svc)
        return instance
# Vessels/views.py
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate, get_user_model
from django.shortcuts import render
from .models import Vessel, Service, VesselTimeline
from .serializers import (
    UserSerializer, UserCreateSerializer,
    VesselSerializer, VesselWriteSerializer,
    ServiceSerializer, AgentSerializer, VesselTimelineSerializer
)

from datetime import datetime as dt
from django.utils import timezone


User = get_user_model()


# ─── PAGES ──────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def index(request):
    return render(request, 'Vessels/index.html')


# ─── AUTH ───────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
def login(request):
    email    = request.data.get('email')
    password = request.data.get('password')
    user     = authenticate(request, username=email, password=password)
    if not user:
        return Response({'message': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
    refresh = RefreshToken.for_user(user)
    return Response({
        'tokens': {
            'access':  str(refresh.access_token),
            'refresh': str(refresh),
        },
        'user': UserSerializer(user).data
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


# ─── HELPERS ────────────────────────────────────────────

def is_admin(user):
    return user.role == 'admin'

def can_edit(user):
    return user.role != 'readonly'

def has_port_access(user, vessel):
    return user.role in ['admin', 'readonly'] or vessel.port == user.role


# ─── VESSELS ────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def vessels(request):
    if request.method == 'GET':
        if is_admin(request.user) or request.user.role == 'readonly':
            qs = Vessel.objects.all().prefetch_related('services')
        else:
            qs = Vessel.objects.filter(port=request.user.role).prefetch_related('services')
        return Response(VesselSerializer(qs, many=True).data)

    if request.method == 'POST':
        if not can_edit(request.user):
            return Response({'message': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)
        serializer = VesselWriteSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(created_by=request.user)
            vessel = Vessel.objects.prefetch_related('services').get(pk=serializer.instance.pk)
            return Response(VesselSerializer(vessel).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def vessel_detail(request, pk):
    try:
        vessel = Vessel.objects.prefetch_related('services').get(pk=pk)
    except Vessel.DoesNotExist:
        return Response({'message': 'Vessel not found'}, status=status.HTTP_404_NOT_FOUND)

    if not can_edit(request.user):
        return Response({'message': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

    if not has_port_access(request.user, vessel):
        return Response({'message': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        return Response(VesselSerializer(vessel).data)

    if request.method in ['PUT', 'PATCH']:
        serializer = VesselWriteSerializer(vessel, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            vessel.refresh_from_db()
            return Response(VesselSerializer(vessel).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'DELETE':
        vessel.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ─── USERS ──────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def users(request):
    if not is_admin(request.user):
        return Response({'message': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'GET':
        return Response(UserSerializer(User.objects.all(), many=True).data)

    if request.method == 'POST':
        serializer = UserCreateSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def user_detail(request, pk):
    if not is_admin(request.user):
        return Response({'message': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)
    try:
        user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return Response({'message': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        return Response(UserSerializer(user).data)

    if request.method == 'PUT':
        serializer = UserCreateSerializer(user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(UserSerializer(user).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    if request.method == 'DELETE':
        user.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# ─── SERVICE PARTIALS ────────────────────────────────────

SERVICE_TEMPLATE_MAP = {
    'crew-change':       'Vessels/services/crew_change.html',
    'delivery-parcels':  'Vessels/services/delivery_parcels.html',
    'delivery-courier':  'Vessels/services/delivery_courier.html',
    'medical-treatment': 'Vessels/services/medical.html',
    'landing':           'Vessels/services/landing.html',
    'certificates':      'Vessels/services/certificates.html',
    'fresh-water':       'Vessels/services/fresh_water.html',
    'cash-to-master':    'Vessels/services/cash_to_master.html',
    'others-remarks':    'Vessels/services/others_remarks.html',
}

def service_partial(request, key):
    template_name = SERVICE_TEMPLATE_MAP.get(key)
    if not template_name:
        return HttpResponse(f'Unknown service key: "{key}"', status=404)
    return render(request, template_name, {'global_rate': request.GET.get('rate', '')})


# ─── AGENTS ─────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def agents(request):
    qs = User.objects.filter(is_active=True).exclude(role='readonly')
    return Response(AgentSerializer(qs, many=True).data)


# ─── TIMELINE ───────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def vessel_timeline(request, pk):
    try:
        vessel = Vessel.objects.get(pk=pk)
    except Vessel.DoesNotExist:
        return Response({'message': 'Not found'}, status=404)

    if not has_port_access(request.user, vessel):
        return Response({'message': 'Permission denied'}, status=403)

    if request.method == 'GET':
        timeline = VesselTimeline.objects.filter(vessel=vessel)
        return Response(VesselTimelineSerializer(timeline, many=True).data)

    if request.method == 'POST':
        if not can_edit(request.user):
            return Response({'message': 'Permission denied'}, status=403)

        event        = request.data.get('event')
        datetime_str = request.data.get('datetime', '').strip()
        note         = request.data.get('note', '')

        parsed_dt = None
        if datetime_str:
            for fmt in ["%Y-%m-%d %H:%M", "%d.%m.%Y %H:%M"]:
                try:
                    parsed_dt = dt.strptime(datetime_str, fmt)
                    parsed_dt = timezone.make_aware(parsed_dt)
                    break
                except ValueError:
                    continue

        obj, _ = VesselTimeline.objects.update_or_create(
            vessel=vessel,
            event=event,
            defaults={
                'datetime':   parsed_dt,
                'note':       note,
                'created_by': request.user,
            }
        )
        return Response(VesselTimelineSerializer(obj).data)
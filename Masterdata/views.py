from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import Opr, Poc, ExchangeRate, Agent
from .Serializers import OprSerializer, PocSerializer, ExchangeRateSerializer, AgentSerializer
from django.shortcuts import get_object_or_404, render

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def oprs(request):
    if request.method == 'GET':
        qs = Opr.objects.filter(active=True)
        return Response(OprSerializer(qs, many=True).data)
    serializer = OprSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=201)

@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def opr_detail(request, pk):
    opr = get_object_or_404(Opr, pk=pk)
    if request.method == 'GET':
        return Response(OprSerializer(opr).data)
    if request.method == 'PATCH':
        serializer = OprSerializer(opr, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    opr.delete()
    return Response(status=204)

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def pocs(request):
    if request.method == 'GET':
        qs = Poc.objects.filter(active=True)
        return Response(PocSerializer(qs, many=True).data)
    serializer = PocSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=201)

@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def poc_detail(request, pk):
    poc = get_object_or_404(Poc, pk=pk)
    if request.method == 'GET':
        return Response(PocSerializer(poc).data)
    if request.method == 'PATCH':
        serializer = PocSerializer(poc, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    poc.delete()
    return Response(status=204)

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def exchange_rates(request):
    if request.method == 'GET':
        return Response(ExchangeRateSerializer(ExchangeRate.objects.all(), many=True).data)
    serializer = ExchangeRateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=201)

@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def exchange_rate_detail(request, pk):
    rate = get_object_or_404(ExchangeRate, pk=pk)
    if request.method == 'GET':
        return Response(ExchangeRateSerializer(rate).data)
    if request.method == 'PATCH':
        serializer = ExchangeRateSerializer(rate, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    rate.delete()
    return Response(status=204)

def settings_page(request):
    return render(request, 'Masterdata/Settings.html')


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def agents(request):
    if request.method == 'GET':
        qs = Agent.objects.filter(active=True).order_by('name')
        return Response(AgentSerializer(qs, many=True).data)
    serializer = AgentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=201)

@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def agent_detail(request, pk):
    agent = get_object_or_404(Agent, pk=pk)
    if request.method == 'GET':
        return Response(AgentSerializer(agent).data)
    if request.method == 'PATCH':
        serializer = AgentSerializer(agent, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
    agent.delete()
    return Response(status=204)

def settings_page(request):
    return render(request, 'Masterdata/settings.html')
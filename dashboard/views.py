# dashboard/views.py

from django.shortcuts import render
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from . import aggregators as agg


def _filters(request) -> dict:
    return {
        "port":      request.query_params.get("port"),
        "date_from": request.query_params.get("date_from"),
        "date_to":   request.query_params.get("date_to"),
        "opr_id":    request.query_params.get("opr_id") or None,
    }


# ── HTML page ─────────────────────────────────────────────────────────────────

def dashboard_page(request):
    return render(request, 'dashboard/dashboard.html')


# ── /api/dashboard/ — full snapshot ──────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def snapshot(request):
    from Vessels.models import Vessel
    f   = _filters(request)
    qs  = agg.filter_vessels(**f)
    pks = list(qs.values_list("id", flat=True))
    qs  = Vessel.objects.filter(pk__in=pks).select_related("opr", "poc").prefetch_related("services", "timeline")

    return Response({
        
        "overview":           agg.kpi_overview(qs),
        "trend_by_opr":       agg.vessels_trend_by_opr(qs),
        "services_breakdown": agg.services_breakdown(qs),
        "timing":             agg.timing_metrics(qs),
        "agents":             agg.agent_performance(qs),
        "crew_change":        agg.crew_change_summary(qs),
        "vessels_by_opr":      agg.vessels_by_opr(qs),
        "vessels_by_poc":      agg.vessels_by_poc(qs),
        "vessels_by_port":     agg.vessels_by_port(qs),
        "services_per_vessel": agg.services_per_vessel(qs),
        "profit":              agg.profit_summary(qs),
        "trend":               agg.vessels_trend(qs),
    })


# ── Individual endpoints ──────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def overview(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response(agg.kpi_overview(qs))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def by_opr(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response({"results": agg.vessels_by_opr(qs)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def by_poc(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response({"results": agg.vessels_by_poc(qs)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def by_port(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response({"results": agg.vessels_by_port(qs)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def services_breakdown(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response({"results": agg.services_breakdown(qs)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def services_per_vessel(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response(agg.services_per_vessel(qs))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def timing(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response(agg.timing_metrics(qs))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def profit(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response(agg.profit_summary(qs))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def trend(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response({"results": agg.vessels_trend(qs)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def agents(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response({"results": agg.agent_performance(qs)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def crew_change(request):
    qs = agg.filter_vessels(**_filters(request))
    return Response(agg.crew_change_summary(qs))
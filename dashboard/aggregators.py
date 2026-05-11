# dashboard/aggregators.py
# ─────────────────────────────────────────────────────────────────────────────
# Pure data-fetching and computation helpers.
# No request/response logic here — views call these and serialise the result.
# ─────────────────────────────────────────────────────────────────────────────

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime
from typing import Optional

from django.db.models import Count, QuerySet

from Vessels.models import Service, Vessel

from django.utils import timezone


# ── Date helpers ──────────────────────────────────────────────────────────────

def _parse_ddmmyyyy(s: str) -> Optional[datetime]:
    for fmt in ("%d.%m.%Y", "%d.%m.%Y %H:%M", "%d.%m.%Y %H%M"):
        try:
            return datetime.strptime(s.strip(), fmt)
        except (ValueError, AttributeError):
            continue
    return None


def _parse_ddmmyyyy_hhmm(s: str) -> Optional[datetime]:
    try:
        return datetime.strptime(s.strip(), "%d.%m.%Y %H%M")
    except (ValueError, AttributeError):
        return None


def _minutes_between(a: Optional[datetime], b: Optional[datetime]) -> Optional[float]:
    if a is None or b is None:
        return None
    delta = b - a
    return delta.total_seconds() / 60


def _safe_float(val) -> float:
    try:
        return float(val)
    except (TypeError, ValueError):
        return 0.0


# ── Queryset filtering ────────────────────────────────────────────────────────

def filter_vessels(
    port: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    opr_id: Optional[int] = None,
) -> QuerySet:
    """
    Return a Vessel queryset scoped to the requested filters.
    Date filtering is done in Python because the date column is a DD.MM.YYYY
    CharField and cannot use DB-level date operators.
    """
    qs = Vessel.objects.select_related("opr", "poc").prefetch_related(
        "services", "timeline"
    )

    if port and port != "ALL":
        qs = qs.filter(port=port)

    if opr_id:
        qs = qs.filter(opr_id=opr_id)

    if date_from or date_to:
        dt_from = _parse_ddmmyyyy(date_from) if date_from else None
        dt_to   = _parse_ddmmyyyy(date_to)   if date_to   else None
        keep = []
        for v in qs:
            vdt = _parse_ddmmyyyy(v.date)
            if vdt is None:
                continue
            if dt_from and vdt < dt_from:
                continue
            if dt_to and vdt > dt_to:
                continue
            keep.append(v.pk)
        qs = qs.filter(pk__in=keep)

    return qs


# ── KPI overview ──────────────────────────────────────────────────────────────

def kpi_overview(qs: QuerySet) -> dict:
    vessels        = list(qs)
    total_vessels  = len(vessels)
    total_services = sum(v.services.count() for v in vessels)
    crew_change    = sum(
        1 for v in vessels
        if v.services.filter(service_type="Crew Change").exists()
    )
    sailed   = sum(1 for v in vessels if v.sailed_at is not None)
    return {
        "total_vessels":  total_vessels,
        "total_services": total_services,
        "crew_change":    crew_change,
        "sailed":         sailed,
        "in_port":        total_vessels - sailed,
    }


# ── Vessels by OPR ────────────────────────────────────────────────────────────

def vessels_by_opr(qs: QuerySet) -> list:
    rows = (
        qs.values("opr__name")
          .annotate(count=Count("id"))
          .order_by("-count")
    )
    return [{"opr": r["opr__name"] or "Unknown", "count": r["count"]} for r in rows]


# ── Vessels by POC ────────────────────────────────────────────────────────────

def vessels_by_poc(qs: QuerySet) -> list:
    rows = (
        qs.values("poc__name")
          .annotate(count=Count("id"))
          .order_by("-count")
    )
    return [{"poc": r["poc__name"] or "Unknown", "count": r["count"]} for r in rows]


# ── Vessels by port ───────────────────────────────────────────────────────────

def vessels_by_port(qs: QuerySet) -> list:
    rows = (
        qs.values("port")
          .annotate(count=Count("id"))
          .order_by("-count")
    )
    return [{"port": r["port"], "count": r["count"]} for r in rows]


# ── Services breakdown ────────────────────────────────────────────────────────

def services_breakdown(qs: QuerySet) -> list:
    vessel_ids = qs.values_list("id", flat=True)
    rows = (
        Service.objects.filter(vessel_id__in=vessel_ids)
                       .values("service_type")
                       .annotate(count=Count("id"))
                       .order_by("-count")
    )
    return [{"service_type": r["service_type"], "count": r["count"]} for r in rows]


# ── Services per vessel ───────────────────────────────────────────────────────

def services_per_vessel(qs: QuerySet) -> dict:
    counts = [v.services.count() for v in qs]
    if not counts:
        return {"distribution": [], "average": 0}
    dist    = Counter(counts)
    average = sum(counts) / len(counts)
    return {
        "distribution": [
            {"service_count": k, "vessels": v}
            for k, v in sorted(dist.items())
        ],
        "average": round(average, 2),
    }


# ── Timing metrics ────────────────────────────────────────────────────────────

def _extract_timeline(vessel: Vessel) -> dict:
    result: dict[str, Optional[datetime]] = {}
    for entry in vessel.timeline.all():
        result[entry.event] = entry.datetime
    return result


def timing_metrics(qs: QuerySet) -> dict:
    from collections import defaultdict

    port_data: dict[str, dict] = defaultdict(lambda: {
        'waiting_times': [], 'operation_times': [],
        'port_times': [], 'berthing_times': []
    })

    for vessel in qs:
        tl   = _extract_timeline(vessel)
        port = vessel.port or 'unknown'

        wt = _minutes_between(tl.get('arrived'), tl.get('berthed'))
        if wt is not None and wt >= 0:
            port_data[port]['waiting_times'].append(wt)

        ot = _minutes_between(tl.get('began_operation'), tl.get('finished_operation'))
        if ot is not None and ot >= 0:
            port_data[port]['operation_times'].append(ot)

        pt = _minutes_between(tl.get('arrived'), tl.get('sailed'))
        if pt is not None and pt >= 0:
            port_data[port]['port_times'].append(pt)

        bt = _minutes_between(tl.get('berthed'), tl.get('began_operation'))
        if bt is not None and bt >= 0:
            port_data[port]['berthing_times'].append(bt)

    def _fmt(lst):
        if not lst:
            return {'average_hhmm': None, 'sample_size': 0}
        avg  = sum(lst) / len(lst)
        h, m = divmod(int(avg), 60)
        return {'average_hhmm': f'{h}h {m:02d}m', 'sample_size': len(lst)}

    PORT_LABELS = {
        'alexandria': 'Alexandria', 'portsaid': 'Port Said',
        'damietta': 'Damietta',     'suez': 'Suez',
    }

    return {
        port: {
            'label':          PORT_LABELS.get(port, port.title()),
            'waiting_time':   _fmt(d['waiting_times']),
            'operation_time': _fmt(d['operation_times']),
            'port_time':      _fmt(d['port_times']),
            'berthing_delay': _fmt(d['berthing_times']),
        }
        for port, d in sorted(port_data.items())
    }

# ── Profit summary ────────────────────────────────────────────────────────────

def profit_summary(qs: QuerySet) -> dict:
    vessel_ids = qs.values_list("id", flat=True)
    services   = Service.objects.filter(vessel_id__in=vessel_ids).exclude(
        service_type="Crew Change"
    )

    total             = 0.0
    by_type: dict[str, float] = defaultdict(float)

    for svc in services:
        data = svc.data or {}
        if isinstance(data, list):
            for entry in data:
                profit = _safe_float(entry.get("profitEGP"))
                total += profit
                by_type[svc.service_type] += profit
        elif isinstance(data, dict):
            profit = _safe_float(data.get("profitEGP"))
            total += profit
            by_type[svc.service_type] += profit

    return {
        "total_profit_egp": round(total, 2),
        "by_service_type": [
            {"service_type": k, "profit_egp": round(v, 2)}
            for k, v in sorted(by_type.items(), key=lambda x: -x[1])
        ],
    }


# ── Monthly trend ─────────────────────────────────────────────────────────────

def vessels_trend(qs: QuerySet) -> list:
    bucket: dict[str, int] = defaultdict(int)
    for vessel in qs:
        dt = _parse_ddmmyyyy(vessel.date)
        if dt:
            bucket[dt.strftime("%m.%Y")] += 1

    def _sort_key(k):
        try:
            return datetime.strptime(k, "%m.%Y")
        except ValueError:
            return datetime.min

    return [
        {"month": k, "count": v}
        for k, v in sorted(bucket.items(), key=lambda x: _sort_key(x[0]))
    ]


# ── Agent performance ─────────────────────────────────────────────────────────

def agent_performance(qs: QuerySet) -> list:
    entered = (
        qs.exclude(entered_by=None)
          .values("entered_by__name")
          .annotate(entered=Count("id"))
    )
    sailed = (
        qs.exclude(sailed_by=None)
          .values("sailed_by__name")
          .annotate(sailed=Count("id"))
    )

    agents: dict[str, dict] = defaultdict(lambda: {"entered": 0, "sailed": 0})
    for r in entered:
        agents[r["entered_by__name"]]["entered"] = r["entered"]
    for r in sailed:
        agents[r["sailed_by__name"]]["sailed"]   = r["sailed"]

    return [
        {"agent": name, **counts}
        for name, counts in sorted(agents.items())
    ]


# ── Crew change summary ───────────────────────────────────────────────────────

def crew_change_summary(qs: QuerySet) -> dict:
    vessel_ids  = qs.values_list("id", flat=True)
    cc_services = Service.objects.filter(
        vessel_id__in=vessel_ids, service_type="Crew Change"
    )

    total_on  = 0
    total_off = 0
    vessels_with_cc = 0

    for svc in cc_services:
        data     = svc.data or {}
        on_list  = data.get("onSigners",  []) or []
        off_list = data.get("offSigners", []) or []
        if on_list or off_list:
            vessels_with_cc += 1
        total_on  += len(on_list)
        total_off += len(off_list)

    return {
        "vessels_with_crew_change": vessels_with_cc,
        "total_on_signers":         total_on,
        "total_off_signers":        total_off,
        "total_crew_movements":     total_on + total_off,
    }
    
# ── Monthly vessels by OPR class ──────────────────────────────────────────────

def vessels_trend_by_opr(qs: QuerySet) -> list:
    ARK_NAMES = {'ARK'}
    MSK_NAMES = {'MSK'}

    bucket: dict[str, dict] = defaultdict(lambda: {'ARK': 0, 'MSK': 0, 'OTH': 0})

    for vessel in qs:
        dt = _parse_ddmmyyyy(vessel.date) or _parse_ddmmyyyy_hhmm(vessel.date)
        if not dt:
            continue
        month_key = dt.strftime('%m.%Y')
        opr_name  = (vessel.opr.name if vessel.opr else '').strip().upper()
        if opr_name in ARK_NAMES:
            bucket[month_key]['ARK'] += 1
        elif opr_name in MSK_NAMES:
            bucket[month_key]['MSK'] += 1
        else:
            bucket[month_key]['OTH'] += 1

    def _sort_key(k):
        try:    return datetime.strptime(k, '%m.%Y')
        except: return datetime.min

    return [
        {'month': k, 'ARK': v['ARK'], 'MSK': v['MSK'], 'OTH': v['OTH'],
         'total': v['ARK'] + v['MSK'] + v['OTH']}
        for k, v in sorted(bucket.items(), key=lambda x: _sort_key(x[0]))
    ]
    
from django.urls import path
from . import views

 
urlpatterns = [
    path("",                    views.snapshot,          name="dashboard-snapshot"),
    path("overview/",           views.overview,          name="dashboard-overview"),
    path("vessels-by-opr/",     views.by_opr,            name="dashboard-by-opr"),
    path("vessels-by-poc/",     views.by_poc,            name="dashboard-by-poc"),
    path("vessels-by-port/",    views.by_port,           name="dashboard-by-port"),
    path("services-breakdown/", views.services_breakdown, name="dashboard-services-breakdown"),
    path("services-per-vessel/",views.services_per_vessel,name="dashboard-services-per-vessel"),
    path("timing/",             views.timing,            name="dashboard-timing"),
    path("profit/",             views.profit,            name="dashboard-profit"),
    path("trend/",              views.trend,             name="dashboard-trend"),
    path("agents/",             views.agents,            name="dashboard-agents"),
    path("crew-change/",        views.crew_change,       name="dashboard-crew-change"),

]
 
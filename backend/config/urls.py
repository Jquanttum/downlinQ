from django.urls import path
from api import views
urlpatterns = [path("api/health", views.health), path("api/verify", views.verify_view), path("api/download", views.download_view)]

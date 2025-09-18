import os
import django
from channels.routing import ProtocolTypeRouter, URLRouter
from django.core.asgi import get_asgi_application
from channels.auth import AuthMiddlewareStack

# 👇 set DJANGO_SETTINGS_MODULE early
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "auction_system.settings")

# 👇 setup Django before importing app code
django.setup()

# Now it's safe to import your middleware & consumers
from myapp.middleware import JWTAuthMiddleware
from myapp import routing

application = ProtocolTypeRouter({
    "http": get_asgi_application(),
    "websocket": JWTAuthMiddleware(  # 👈 wrap WebSocket connections
        URLRouter(
            routing.websocket_urlpatterns
        )
    ),
})

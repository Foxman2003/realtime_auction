from urllib.parse import parse_qs
from channels.middleware import BaseMiddleware
from django.contrib.auth.models import AnonymousUser
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.tokens import UntypedToken
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
import jwt
from django.conf import settings

User = get_user_model()

class JWTAuthMiddleware(BaseMiddleware):
    async def __call__(self, scope, receive, send):
        query_string = parse_qs(scope["query_string"].decode())
        token = query_string.get("token", [None])[0]

        if token is not None:
            try:
                UntypedToken(token)  # Validate token
                decoded = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
                user = await User.objects.aget(id=decoded["user_id"])
                scope["user"] = user
            except (InvalidToken, TokenError, User.DoesNotExist, Exception) as e:
                print("JWTAuthMiddleware error:", e)
                scope["user"] = AnonymousUser()
        else:
            scope["user"] = AnonymousUser()

        return await super().__call__(scope, receive, send)

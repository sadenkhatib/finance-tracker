"""Supabase access and request authentication.

Every data route depends on `get_user`, which verifies the caller's Supabase
access token and returns a client that acts as that user, so Postgres
row-level security limits every query to the caller's own rows.
"""

import logging
import os
from dataclasses import dataclass
from functools import lru_cache
from typing import Any, cast

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from supabase import Client, ClientOptions, create_client

log = logging.getLogger(__name__)

_bearer = HTTPBearer(auto_error=False)


def rows_of(response: Any) -> list[dict[str, Any]]:
    """Rows from a Supabase response. The client types them as generic JSON."""
    return cast(list[dict[str, Any]], response.data)


def _env(name: str, fallback: str) -> str:
    value = os.environ.get(name) or os.environ.get(fallback)
    if not value:
        raise RuntimeError(f"Missing environment variable {name} (or {fallback})")
    return value


def supabase_url() -> str:
    return _env("SUPABASE_URL", "VITE_SUPABASE_URL")


def supabase_anon_key() -> str:
    return _env("SUPABASE_ANON_KEY", "VITE_SUPABASE_ANON_KEY")


@lru_cache(maxsize=1)
def _auth_client() -> Client:
    return create_client(supabase_url(), supabase_anon_key())


@lru_cache(maxsize=1)
def service_client() -> Client | None:
    """Server-only client that bypasses RLS. Used solely to write the shared
    merchant cache, which users can read but must never write directly.
    Returns None when SUPABASE_SERVICE_ROLE_KEY isn't configured."""
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not key:
        return None
    return create_client(supabase_url(), key)


@dataclass(frozen=True)
class UserContext:
    id: str
    db: Client
    # The user's choice in Settings. When False, uploads never call Gemini.
    use_ai: bool = True


def _unauthorised(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> UserContext:
    if creds is None or not creds.credentials:
        raise _unauthorised("Not signed in.")

    token = creds.credentials
    try:
        response = _auth_client().auth.get_user(token)
    except Exception as exc:
        # The token itself is never logged; the error type and message are
        # enough to tell a bad token from a misconfigured server.
        log.warning("Token check failed: %s: %s", type(exc).__name__, exc)
        raise _unauthorised("Session expired or invalid. Please sign in again.") from exc

    if response is None or response.user is None:
        raise _unauthorised("Session expired or invalid. Please sign in again.")

    db = create_client(
        supabase_url(),
        supabase_anon_key(),
        options=ClientOptions(
            headers={"Authorization": f"Bearer {token}"},
            auto_refresh_token=False,
            persist_session=False,
        ),
    )
    metadata = response.user.user_metadata or {}
    return UserContext(
        id=response.user.id,
        db=db,
        use_ai=metadata.get("ai_categorisation") is not False,
    )

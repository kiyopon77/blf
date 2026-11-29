from types import SimpleNamespace
from datetime import datetime, timezone

from app.core.dependencies import is_admin, is_super_admin, granted_society_ids
from app.core.security import create_refresh_token, create_reauth_token, decode_token


def user(role: str, societies=None, legacy_society=None):
    return SimpleNamespace(
        role=role,
        societies=societies or [],
        society_id=getattr(legacy_society, "society_id", None),
        society=legacy_society,
    )


def test_role_hierarchy():
    assert is_admin(user("super_admin"))
    assert is_super_admin(user("super_admin"))
    assert is_admin(user("admin"))
    assert not is_super_admin(user("admin"))
    assert not is_admin(user("rm"))


def test_rm_grants_exclude_archived_societies():
    active = SimpleNamespace(society_id=10, is_archived=False)
    archived = SimpleNamespace(society_id=20, is_archived=True)
    assert granted_society_ids(user("rm", [active, archived])) == {10}


def test_refresh_session_is_approximately_30_days():
    payload = decode_token(create_refresh_token({"sub": "1"}))
    lifetime = datetime.fromtimestamp(payload["exp"], timezone.utc) - datetime.now(timezone.utc)
    assert 29 <= lifetime.days <= 30


def test_password_confirmation_is_short_lived():
    payload = decode_token(create_reauth_token({"sub": "1"}))
    lifetime = datetime.fromtimestamp(payload["exp"], timezone.utc) - datetime.now(timezone.utc)
    assert payload["type"] == "reauth"
    assert 14 * 60 <= lifetime.total_seconds() <= 15 * 60

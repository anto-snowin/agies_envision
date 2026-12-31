"""Production must never start on the published demo credentials."""
import pytest
from pydantic import ValidationError

from app.core.config import Settings

PRIVATE = {
    "secret_key": "k" * 32,
    "admin_password": "a-private-admin-pass",
    "driver_password": "a-private-driver-pass",
}


def test_development_allows_demo_defaults():
    assert Settings(_env_file=None, environment="development").admin_password


def test_production_accepts_private_values():
    assert Settings(_env_file=None, environment="production", **PRIVATE)


@pytest.mark.parametrize("missing", sorted(PRIVATE))
@pytest.mark.parametrize("value", [None, "short"])
def test_production_rejects_default_or_short_values(missing, value):
    values = {k: v for k, v in PRIVATE.items() if k != missing}
    if value is not None:
        values[missing] = value
    with pytest.raises(ValidationError, match=f"AEGIS_{missing.upper()}"):
        Settings(_env_file=None, environment="production", **values)

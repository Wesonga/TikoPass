import os

from django.core.exceptions import ImproperlyConfigured

from .settings import *


test_database = {
    "NAME": os.getenv("DB_TEST_NAME"),
    "USER": os.getenv("DB_TEST_USER"),
    "PASSWORD": os.getenv("DB_TEST_PASSWORD"),
    "HOST": os.getenv("DB_TEST_HOST", "127.0.0.1"),
    "PORT": os.getenv("DB_TEST_PORT", "5432"),
}
missing_settings = [
    f"DB_TEST_{key}"
    for key in ("NAME", "USER", "PASSWORD")
    if not test_database[key]
]
if missing_settings:
    raise ImproperlyConfigured(
        "Set separate PostgreSQL test credentials: " + ", ".join(missing_settings)
    )

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        **test_database,
    }
}

import os
import shutil
import tempfile
import pytest

_TEST_TMP_DIR = tempfile.mkdtemp(prefix="shopsense_pytest_")
_TEST_DB_PATH = os.path.join(_TEST_TMP_DIR, "test_shopsense.db")

# Must be set before importing app.config / app.database.connection
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_PATH}"

from app.database.connection import Base, engine  # noqa: E402
from app.main import startup_event  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def isolated_test_database():
    """Create and seed a fresh temporary SQLite database for each pytest run."""
    Base.metadata.create_all(bind=engine)
    startup_event()
    yield
    engine.dispose()
    shutil.rmtree(_TEST_TMP_DIR, ignore_errors=True)

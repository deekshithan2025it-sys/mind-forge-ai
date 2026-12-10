"""Test setup: a throwaway SQLite database and a fixed JWT secret. Set before the app is imported."""
import os
import tempfile

_dir = tempfile.mkdtemp()
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(_dir, "test.db").replace("\\", "/")
os.environ["JWT_SECRET"] = "test-secret-that-is-long-enough-for-hs256-0123456789"
os.environ["APP_ENV"] = "test"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402

PASSWORD = "secret12"


@pytest.fixture()
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as test_client:
        yield test_client


def register(client, email="ada@example.com", name="Ada Lovelace"):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "name": name},
    )
    assert response.status_code == 201, response.text
    return {"Authorization": f"Bearer {response.json()['accessToken']}"}


@pytest.fixture()
def headers(client):
    return register(client)


def journey_payload(topic="Python basics"):
    return {
        "topic": topic,
        "description": "Learn Python step by step.",
        "difficulty": "Beginner",
        "steps": [
            {
                "number": 1,
                "title": "Variables",
                "objective": "Use variables.",
                "mcq": [{"question": "Which is valid?", "options": ["x = 1", "1x = 1"], "answer": 0}],
            },
            {"number": 2, "title": "Loops", "objective": "Repeat work."},
        ],
    }


def interview_payload(count=2):
    questions = [
        {
            "id": f"q{i}",
            "text": f"Question {i}?",
            "category": "technical",
            "difficulty": "beginner",
            "modelAnswer": "A model answer.",
        }
        for i in range(1, count + 1)
    ]
    return {
        "config": {"category": "technical", "difficulty": "beginner", "role": "python", "count": count},
        "questions": questions,
    }

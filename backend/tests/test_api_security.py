import asyncio
import json
import unittest
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import jwt
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import ValidationError
from unittest.mock import patch

from app.core.config import SECRET_KEY
from app.core.dependencies import get_current_user
from app.core.security import ALGORITHM, create_access_token
from app import main as main_module
from app.main import AddToCartRequest, PlaceOrderRequest, app
from app.schemas.auth import UserSignup


class EmptyCursor:
    def __init__(self, failure=None):
        self.query = ""
        self.params = ()
        self.failure = failure

    def execute(self, query, params=()):
        if self.failure is not None:
            raise self.failure
        self.query = query
        self.params = params

    def fetchone(self):
        return None

    def close(self):
        pass


class EmptyConnection:
    def __init__(self, failure=None):
        self.cursor_instance = EmptyCursor(failure=failure)

    def cursor(self, **_kwargs):
        return self.cursor_instance

    def rollback(self):
        pass

    def start_transaction(self):
        pass

    def close(self):
        pass


def asgi_request(method, url, headers=None, body=None):
    parsed_url = urlsplit(url)
    body_bytes = b"" if body is None else json.dumps(body).encode("utf-8")
    request_headers = [
        (name.lower().encode("latin-1"), value.encode("latin-1"))
        for name, value in (headers or {}).items()
    ]
    if body is not None:
        request_headers.append((b"content-type", b"application/json"))

    messages = []
    request_sent = False

    async def receive():
        nonlocal request_sent
        if not request_sent:
            request_sent = True
            return {
                "type": "http.request",
                "body": body_bytes,
                "more_body": False,
            }
        return {"type": "http.disconnect"}

    async def send(message):
        messages.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.3"},
        "http_version": "1.1",
        "method": method,
        "scheme": "http",
        "path": parsed_url.path,
        "raw_path": parsed_url.path.encode("utf-8"),
        "query_string": parsed_url.query.encode("utf-8"),
        "headers": request_headers,
        "client": ("testclient", 123),
        "server": ("testserver", 80),
    }

    asyncio.run(app(scope, receive, send))
    response_start = next(
        message for message in messages if message["type"] == "http.response.start"
    )
    response_body = b"".join(
        message.get("body", b"")
        for message in messages
        if message["type"] == "http.response.body"
    )
    return response_start["status"], json.loads(response_body or b"{}")


class ApiSecurityTests(unittest.TestCase):
    def setUp(self):
        self.token = create_access_token({"sub": "test-user"})
        self.auth_headers = {"Authorization": f"Bearer {self.token}"}

    def test_order_routes_reject_missing_authentication(self):
        requests = [
            ("POST", "/api/orders/preview/test-user", None),
            ("POST", "/api/orders/place", {
                "user_id": "test-user",
                "confirmation_id": "confirmation",
            }),
            ("GET", "/api/orders/track/order-id", None),
            ("DELETE", "/api/orders/cancel/order-id?user_id=test-user", None),
            ("PUT", "/api/orders/simulate/order-id", None),
        ]

        for method, url, body in requests:
            with self.subTest(method=method, url=url):
                status, _ = asgi_request(method, url, body=body)
                self.assertEqual(status, 401)

    def test_order_mutations_reject_another_users_identity(self):
        requests = [
            ("POST", "/api/orders/preview/another-user", None),
            ("POST", "/api/orders/place", {
                "user_id": "another-user",
                "confirmation_id": "confirmation",
            }),
            ("DELETE", "/api/orders/cancel/order-id?user_id=another-user", None),
        ]

        for method, url, body in requests:
            with self.subTest(method=method, url=url):
                status, _ = asgi_request(
                    method,
                    url,
                    headers=self.auth_headers,
                    body=body,
                )
                self.assertEqual(status, 403)

    def test_order_ids_are_scoped_to_owner_in_tracking_and_simulation(self):
        for method, url in (
            ("GET", "/api/orders/track/order-id"),
            ("PUT", "/api/orders/simulate/order-id"),
        ):
            with self.subTest(method=method):
                connection = EmptyConnection()
                with patch.object(
                    main_module,
                    "get_db_connection",
                    return_value=connection,
                ):
                    status, _ = asgi_request(
                        method,
                        url,
                        headers=self.auth_headers,
                    )

                self.assertEqual(status, 404)
                self.assertIn("user_id", connection.cursor_instance.query)
                self.assertEqual(connection.cursor_instance.params[-1], "test-user")

    def test_order_database_errors_are_not_returned_to_clients(self):
        connection = EmptyConnection(
            failure=RuntimeError("internal database detail")
        )
        with patch.object(
            main_module,
            "get_db_connection",
            return_value=connection,
        ):
            status, payload = asgi_request(
                "POST",
                "/api/orders/place",
                headers=self.auth_headers,
                body={
                    "user_id": "test-user",
                    "confirmation_id": "confirmation",
                },
            )

        self.assertEqual(status, 500)
        self.assertEqual(payload["detail"], "Unable to place order")
        self.assertNotIn("internal database detail", payload["detail"])

    def test_validation_errors_do_not_echo_submitted_passwords(self):
        password_probe = "validation-probe-" + ("x" * 130)
        status, payload = asgi_request(
            "POST",
            "/api/auth/login",
            body={
                "email": "audit@example.com",
                "password": password_probe,
            },
        )

        self.assertEqual(status, 422)
        self.assertNotIn(password_probe, json.dumps(payload))
        self.assertNotIn("input", payload["detail"][0])
        self.assertNotIn("ctx", payload["detail"][0])

    def test_jwt_dependency_rejects_invalid_and_expired_tokens(self):
        invalid_tokens = [
            "invalid",
            jwt.encode({"sub": "test-user"}, SECRET_KEY, algorithm=ALGORITHM),
            jwt.encode(
                {
                    "sub": "test-user",
                    "exp": datetime.now(timezone.utc) - timedelta(seconds=1),
                },
                SECRET_KEY,
                algorithm=ALGORITHM,
            ),
        ]

        for token in invalid_tokens:
            with self.subTest(token_type="invalid-or-missing-exp"):
                with self.assertRaises(HTTPException) as raised:
                    get_current_user(
                        HTTPAuthorizationCredentials(
                            scheme="Bearer",
                            credentials=token,
                        )
                    )
                self.assertEqual(raised.exception.status_code, 401)

    def test_request_schemas_reject_out_of_range_values(self):
        with self.assertRaises(ValidationError):
            UserSignup(
                name="x" * 101,
                email="user@example.com",
                password="password-123",
            )

        with self.assertRaises(ValidationError):
            AddToCartRequest(
                restaurant_id="R0001",
                dish_id="D0001",
                quantity=101,
            )

        with self.assertRaises(ValidationError):
            PlaceOrderRequest(
                user_id="test-user",
                confirmation_id="",
            )


if __name__ == "__main__":
    unittest.main()

import os
import unittest
from types import SimpleNamespace
from fastapi import HTTPException
from engine.security import verify_device_token, reset_security_state


class TestIoTSecurity(unittest.TestCase):
    def setUp(self):
        reset_security_state()
        os.environ["DEVICE_TOKENS"] = "debian-vitalsync:tok_deb_123,arduino-uno-q:tok_unoq_456"
        self.req = SimpleNamespace(client=SimpleNamespace(host="192.168.1.50"))

    def test_valid_device_token(self):
        dev = verify_device_token(self.req, x_api_token="tok_unoq_456", x_device_id="arduino-uno-q")
        self.assertEqual(dev, "arduino-uno-q")

    def test_reject_mismatched_device_token(self):
        with self.assertRaises(HTTPException) as ctx:
            verify_device_token(self.req, x_api_token="tok_deb_123", x_device_id="arduino-uno-q")
        self.assertEqual(ctx.exception.status_code, 403)

    def test_lockout_after_repeated_failures(self):
        for _ in range(5):
            with self.assertRaises(HTTPException):
                verify_device_token(self.req, x_api_token="bad_token", x_device_id="arduino-uno-q")
        with self.assertRaises(HTTPException) as ctx:
            verify_device_token(self.req, x_api_token="tok_unoq_456", x_device_id="arduino-uno-q")
        self.assertEqual(ctx.exception.status_code, 429)


if __name__ == "__main__":
    unittest.main()

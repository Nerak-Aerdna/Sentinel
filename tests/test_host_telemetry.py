import unittest
from engine.host_telemetry import get_internal_temperatures, analyze_network_destinations


class TestHostTelemetry(unittest.TestCase):
    def test_internal_temperatures_structure(self):
        res = get_internal_temperatures()
        self.assertIn("cpu_temp_c", res)
        self.assertIn("sensors", res)
        self.assertIn("source", res)

    def test_network_destinations_filters_private_and_flags_unusual(self):
        snapshot = [
            {
                "process_name": "postgres",
                "username": "postgres",
                "net_connections": ["127.0.0.1:5432", "192.168.1.20:443"],
            },
            {
                "process_name": "python3",
                "username": "sentinel",
                "net_connections": [
                    {"remote_ip": "1.1.1.1", "remote_port": 443},
                    {"remote_ip": "185.199.108.153", "remote_port": 4444},
                ],
            },
        ]
        audit = analyze_network_destinations(snapshot)
        self.assertEqual(audit["total_external"], 2)
        self.assertEqual(len(audit["unusual_destinations"]), 1)
        self.assertEqual(audit["unusual_destinations"][0]["remote_port"], 4444)


if __name__ == "__main__":
    unittest.main()

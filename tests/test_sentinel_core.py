import unittest
from engine.thermal_explainer import analyze_thermal_event
from engine.audit_router import get_dashboard_status

class TestSentinelCore(unittest.TestCase):
    def test_thermal_normal_operation(self):
        res = analyze_thermal_event(
            temperature_c=30.0,
            threshold_c=45.0,
            source_host="test-host",
            process_snapshot=[],
        )
        self.assertEqual(res["cause_type"], "OPERACION_NORMAL")

    def test_thermal_physical_anomaly_without_high_cpu(self):
        res = analyze_thermal_event(
            temperature_c=52.0,
            threshold_c=45.0,
            source_host="test-host",
            process_snapshot=[
                {"process_name": "idle", "cpu_percent": 1.2, "mem_percent": 0.5, "username": "root"}
            ],
        )
        self.assertNotEqual(res["cause_type"], "OPERACION_NORMAL")

    def test_dashboard_status_contract(self):
        res = get_dashboard_status(source_host="macos-daemon-test", threshold_c=45.0)
        self.assertEqual(res["status"], "online")
        for key in ("sensors", "thermal_diagnosis", "top_processes", "recent_events"):
            self.assertIn(key, res)

if __name__ == "__main__":
    unittest.main()

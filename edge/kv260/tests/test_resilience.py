"""Resilience unit tests for OfflineSpool, MavlinkBridge, and CloudClient."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import time
import types
import unittest
from unittest import mock

EDGE_ROOT = Path(__file__).resolve().parent.parent
if str(EDGE_ROOT) not in sys.path:
    sys.path.insert(0, str(EDGE_ROOT))

from agent.cloud_client import CloudApiError, CloudClient
from agent.mavlink_bridge import (
    MAV_AUTOPILOT_PX4,
    MAV_INT32_INVALID,
    MAV_MODE_FLAG_CUSTOM_MODE_ENABLED,
    MAV_MODE_FLAG_SAFETY_ARMED,
    MAV_UINT16_UNKNOWN,
    MAV_UINT8_UNKNOWN,
    MavlinkTelemetryAssembler,
    PymavlinkReceiver,
    decode_flight_mode,
    format_local_datetime_iso,
)
from agent.offline_spool import (
    OfflineSpool,
    PermanentSpoolDrop,
    SPOOL_KIND_AI_RESULT,
    SPOOL_KIND_TELEMETRY,
)


class _ManualClock:
    def __init__(self, initial: float = 1000.0) -> None:
        self.now = initial

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> float:
        self.now += seconds
        return self.now


class OfflineSpoolResilienceTests(unittest.TestCase):
    def test_corrupted_and_truncated_spool_db_recovers_on_restart(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            # Case 1: garbage non-SQLite bytes
            corrupt_path = Path(tmpdir) / "corrupt.sqlite3"
            corrupt_path.write_bytes(b"NOT_A_VALID_SQLITE_FILE_CORRUPTED_MID_WRITE")

            with OfflineSpool(corrupt_path, max_rows=20) as spool:
                self.assertEqual(spool.journal_mode(), "wal")
                self.assertEqual(spool.count(), 0)
                row_id = spool.enqueue(SPOOL_KIND_TELEMETRY, 1, {"seq": 1})
                self.assertTrue(spool.exists(row_id))
                self.assertEqual(spool.count(), 1)

            quarantined = list(Path(tmpdir).glob("corrupt.sqlite3.corrupt.*"))
            self.assertEqual(len(quarantined), 1)

            # Case 2: truncated SQLite file header (cut mid-page) + stale WAL sidecar
            trunc_path = Path(tmpdir) / "truncated.sqlite3"
            with OfflineSpool(trunc_path, max_rows=20) as initial:
                initial.enqueue(SPOOL_KIND_TELEMETRY, 1, {"seq": 10})
            raw = trunc_path.read_bytes()
            trunc_path.write_bytes(raw[:48])
            Path(f"{trunc_path}-wal").write_bytes(b"stale-wal-bytes")

            with OfflineSpool(trunc_path, max_rows=20) as recovered:
                self.assertEqual(recovered.count(), 0)
                recovered.enqueue(SPOOL_KIND_TELEMETRY, 2, {"seq": 11})
                self.assertEqual(recovered.count(), 1)

    def test_corrupted_json_row_is_skipped_without_blocking_fifo_replay(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "row_corrupt.sqlite3"
            with OfflineSpool(db_path, max_rows=10) as spool:
                spool.enqueue(SPOOL_KIND_TELEMETRY, 1, {"seq": 1})
                bad_id = spool.enqueue(SPOOL_KIND_TELEMETRY, 1, {"seq": 2})
                spool.enqueue(SPOOL_KIND_TELEMETRY, 1, {"seq": 3})

            # Simulate truncated JSON in one row on disk
            conn = sqlite3.connect(str(db_path))
            conn.execute("UPDATE spool_queue SET payload_json = ? WHERE id = ?;", ('{"seq": 2', bad_id))
            conn.commit()
            conn.close()

            delivered_seqs: list[int] = []
            with OfflineSpool(db_path, max_rows=10) as reopened:
                report = reopened.drain_batch(
                    lambda entry: (delivered_seqs.append(entry.payload["seq"]) or True),
                    batch_size=10,
                )
                self.assertEqual(delivered_seqs, [1, 3])
                self.assertEqual(report.delivered, 2)
                self.assertEqual(report.remaining, 0)

    def test_capacity_limit_and_exact_replay_without_duplicates_or_drops(self) -> None:
        clock = _ManualClock(5000.0)
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "ring.sqlite3"
            with OfflineSpool(db_path, max_rows=5, base_backoff_sec=1.0, max_backoff_sec=8.0, clock=clock) as spool:
                for seq in range(1, 9):
                    spool.enqueue(SPOOL_KIND_TELEMETRY, 7, {"seq": seq})
                self.assertEqual(spool.count(), 5)
                self.assertEqual(spool.evicted_total, 3)

            # Reopen after simulated reboot; fail halfway once, then replay remaining without duplicates
            seen: list[int] = []
            fail_once = {"triggered": False}

            def dispatcher(entry) -> bool:
                seq = entry.payload["seq"]
                if seq == 6 and not fail_once["triggered"]:
                    fail_once["triggered"] = True
                    return False
                seen.append(seq)
                return True

            with OfflineSpool(db_path, max_rows=5, base_backoff_sec=1.0, max_backoff_sec=8.0, clock=clock) as reopened:
                r1 = reopened.drain_batch(dispatcher, batch_size=10)
                self.assertEqual(seen, [4, 5])
                self.assertEqual(r1.delivered, 2)
                self.assertEqual(r1.failed, 1)
                self.assertEqual(r1.remaining, 3)
                self.assertEqual(reopened.ready_count(force_ready=True), 3)

                clock.advance(2.0)
                r2 = reopened.drain_batch(dispatcher, batch_size=2)
                self.assertEqual(r2.delivered, 2)
                self.assertEqual(r2.remaining, 1)

                r3 = reopened.drain_batch(dispatcher, batch_size=2)
                self.assertEqual(r3.delivered, 1)
                self.assertEqual(r3.remaining, 0)
                self.assertEqual(seen, [4, 5, 6, 7, 8])

    def test_validation_and_edge_helpers(self) -> None:
        with self.assertRaises(ValueError):
            OfflineSpool(":memory:", max_rows=0)
        with self.assertRaises(ValueError):
            OfflineSpool(":memory:", base_backoff_sec=0)
        with self.assertRaises(ValueError):
            OfflineSpool(":memory:", base_backoff_sec=5.0, max_backoff_sec=2.0)

        with OfflineSpool(":memory:", max_rows=10) as spool:
            with self.assertRaises(ValueError):
                spool.enqueue("   ", 1, {"a": 1})
            self.assertEqual(spool.peek_ready(batch_size=0), [])
            self.assertEqual(spool.ack_many([]), 0)
            self.assertIsNone(spool.mark_failed(9999, "missing"))

            id1 = spool.enqueue(SPOOL_KIND_TELEMETRY, 1, {"seq": 1})
            id2 = spool.enqueue(SPOOL_KIND_TELEMETRY, 1, {"seq": 2})

            # stop_on_first_failure=False continues past exception to deliver next item
            delivered: list[int] = []

            def flaky(entry) -> bool:
                if entry.id == id1:
                    raise RuntimeError("transient")
                delivered.append(entry.id)
                return True

            report = spool.drain_batch(flaky, stop_on_first_failure=False)
            self.assertEqual(report.failed, 1)
            self.assertEqual(report.delivered, 1)
            self.assertEqual(delivered, [id2])
            self.assertEqual(spool.ack_many([id1]), 1)
            self.assertEqual(spool.count(), 0)


class MavlinkBridgeResilienceTests(unittest.TestCase):
    def test_malformed_and_sentinel_packets_do_not_crash_loop(self) -> None:
        assembler = MavlinkTelemetryAssembler(mission_id=12, use_utc_timestamps=True)
        # Seed one valid position first
        assembler.ingest_message({"mavpackettype": "GPS_RAW_INT", "fix_type": 3, "satellites_visible": 11})
        assembler.ingest_message(
            {
                "mavpackettype": "GLOBAL_POSITION_INT",
                "lat": int(21.0285 * 1e7),
                "lon": int(105.8542 * 1e7),
                "relative_alt": 45000,
                "alt": 60000,
                "vx": None,
                "vy": None,
                "hdg": MAV_UINT16_UNKNOWN,
            }
        )

        # Malformed / unknown / BAD_DATA packets must be ignored cleanly
        self.assertIsNone(assembler.ingest_message({"mavpackettype": "BAD_DATA"}))
        self.assertIsNone(assembler.ingest_message({"mavpackettype": ""}))
        self.assertIsNone(assembler.ingest_message({"mavpackettype": "UNKNOWN_CUSTOM_MSG", "foo": "bar"}))
        self.assertIsNone(assembler.ingest_message(object()))

        # Sentinel / out-of-range coordinates must not clobber valid position
        assembler.ingest_message(
            {
                "mavpackettype": "GLOBAL_POSITION_INT",
                "lat": MAV_INT32_INVALID,
                "lon": MAV_INT32_INVALID,
            }
        )
        assembler.ingest_message(
            {
                "mavpackettype": "GLOBAL_POSITION_INT",
                "lat": int(95.0 * 1e7),
                "lon": int(190.0 * 1e7),
            }
        )
        assembler.ingest_message(
            {
                "mavpackettype": "GPS_RAW_INT",
                "fix_type": 0,
                "satellites_visible": MAV_UINT8_UNKNOWN,
            }
        )

        # VFR_HUD fills missing speed & heading
        self.assertEqual(
            assembler.ingest_message({"mavpackettype": "VFR_HUD", "groundspeed": 12.345, "heading": 270.0}),
            "VFR_HUD",
        )
        # Heartbeat edge cases: non-vehicle ignored, string digit mav_type accepted, non-custom mode decoded
        assembler.ingest_message({"mavpackettype": "HEARTBEAT", "type": 6, "autopilot": 3, "base_mode": 0})
        assembler.ingest_message(
            {
                "mavpackettype": "HEARTBEAT",
                "mav_type": "2",
                "autopilot": 99,
                "base_mode": MAV_MODE_FLAG_SAFETY_ARMED | MAV_MODE_FLAG_CUSTOM_MODE_ENABLED,
                "custom_mode": 7,
            }
        )
        self.assertEqual(assembler.state.flight_mode, "CUSTOM_7")
        self.assertEqual(decode_flight_mode(0, MAV_MODE_FLAG_SAFETY_ARMED, 0), "ARMED")
        self.assertEqual(decode_flight_mode(0, 0, 0), "DISARMED")
        self.assertEqual(
            decode_flight_mode(MAV_AUTOPILOT_PX4, MAV_MODE_FLAG_CUSTOM_MODE_ENABLED, 3 << 16),
            "POSCTL",
        )

        report = assembler.build_telemetry_report(recorded_at="2026-06-01T12:00:00.000")
        self.assertIsNotNone(report)
        assert report is not None
        self.assertEqual(report["recordedAt"], "2026-06-01T12:00:00.000")
        self.assertAlmostEqual(report["latitude"], 21.0285, places=4)
        self.assertEqual(report["groundSpeedMs"], 12.345)
        self.assertEqual(report["headingDeg"], 270.0)
        self.assertIsNone(report["satellites"])

        # Timezone-aware timestamp formatting
        aware = datetime(2026, 6, 1, 19, 0, 0, tzinfo=timezone(timedelta(hours=7)))
        self.assertEqual(format_local_datetime_iso(aware, use_utc=True), "2026-06-01T12:00:00.000")

    def test_pymavlink_receiver_disconnect_and_reconnect_lifecycle(self) -> None:
        assembler = MavlinkTelemetryAssembler(mission_id=5)
        receiver = PymavlinkReceiver("/dev/ttyPS1:921600", assembler, stream_rate_hz=4)
        self.assertEqual(receiver.poll(), 0)

        connect_calls: list[tuple[str, dict]] = []

        class _FakeMav:
            def __init__(self, fail_stream_req: bool = False) -> None:
                self.fail_stream_req = fail_stream_req
                self.requested = False

            def request_data_stream_send(self, *args) -> None:
                if self.fail_stream_req:
                    raise RuntimeError("stream request unsupported")
                self.requested = True

        class _FakeConn:
            def __init__(self, messages: list, *, heartbeat: object = None, fail_stream: bool = False) -> None:
                self._messages = list(messages)
                self._heartbeat = heartbeat
                self.target_system = 1
                self.target_component = 1
                self.mav = _FakeMav(fail_stream_req=fail_stream)
                self.closed = False

            def wait_heartbeat(self, timeout: float = 5.0):
                return self._heartbeat

            def recv_match(self, type=None, blocking=False, timeout=0.0):
                if not self._messages:
                    return None
                nxt = self._messages.pop(0)
                if isinstance(nxt, Exception):
                    raise nxt
                return nxt

            def close(self) -> None:
                self.closed = True

        conns = [
            _FakeConn([], heartbeat=None),
            _FakeConn(
                [
                    {"mavpackettype": "BAD_DATA"},
                    {
                        "mavpackettype": "GLOBAL_POSITION_INT",
                        "lat": int(21.03 * 1e7),
                        "lon": int(105.85 * 1e7),
                        "relative_alt": 25000,
                    },
                    OSError("serial link dropped"),
                ],
                heartbeat={"mavpackettype": "HEARTBEAT", "type": 2, "autopilot": 3, "base_mode": 0x81, "custom_mode": 3},
                fail_stream=True,
            ),
            _FakeConn(
                [
                    {
                        "mavpackettype": "GLOBAL_POSITION_INT",
                        "lat": int(21.04 * 1e7),
                        "lon": int(105.86 * 1e7),
                        "relative_alt": 30000,
                    }
                ],
                heartbeat={"mavpackettype": "HEARTBEAT", "type": 2, "autopilot": 3, "base_mode": 0x81, "custom_mode": 4},
            ),
        ]

        fake_mavutil = types.SimpleNamespace(
            mavlink=types.SimpleNamespace(MAV_DATA_STREAM_ALL=0),
            mavlink_connection=lambda device, **kwargs: (connect_calls.append((device, kwargs)) or conns.pop(0)),
        )
        fake_pymavlink = types.ModuleType("pymavlink")
        fake_pymavlink.mavutil = fake_mavutil

        with mock.patch.dict(sys.modules, {"pymavlink": fake_pymavlink, "pymavlink.mavutil": fake_mavutil}):
            self.assertTrue(PymavlinkReceiver.is_available())
            # 1st attempt: heartbeat timeout returns False
            self.assertFalse(receiver.connect(wait_heartbeat_timeout=0.1))
            self.assertEqual(connect_calls[0], ("/dev/ttyPS1", {"source_system": 245, "source_component": 191, "baud": 921600}))

            # 2nd attempt: connects, ingests position, then hits link drop OSError on next packet
            self.assertTrue(receiver.connect(wait_heartbeat_timeout=0.1))
            with self.assertRaises(OSError):
                receiver.poll(max_messages=5, timeout=0.0)
            self.assertAlmostEqual(assembler.state.latitude or 0.0, 21.03, places=3)

            # Close broken link and reconnect cleanly
            receiver.close()
            self.assertEqual(receiver.poll(), 0)
            self.assertTrue(receiver.connect(wait_heartbeat_timeout=0.1))
            processed = receiver.poll(max_messages=5, timeout=0.0)
            self.assertEqual(processed, 1)
            self.assertAlmostEqual(assembler.state.latitude or 0.0, 21.04, places=3)
            self.assertEqual(assembler.state.flight_mode, "GUIDED")
            receiver.close()


class CloudClientResilienceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.mode = "200"  # "200" | "401" | "500" | "503" | "400" | "409" | "timeout"
        self.telemetry_received: list[dict] = []
        self.ai_results_received: list[dict] = []
        self.download_payload = b"\xff\xd8\xff\xe0FAKE_JPEG"
        self.invalid_download_url = False
        self.invalid_upload_url = False
        self.invalid_media_register = False
        self.tasks_payload: object = [{"id": 1, "status": "PENDING", "processingNode": "KV260_EDGE"}, "not-a-dict"]

        test_case = self

        class _Handler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args) -> None:
                return

            def _send(self, code: int, body: bytes = b"", content_type: str = "application/json") -> None:
                self.send_response(code)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                if body:
                    self.wfile.write(body)

            def _read_json(self):
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length > 0 else b""
                return json.loads(raw.decode("utf-8")) if raw else None

            def do_GET(self) -> None:
                if self.path.startswith("/api/v1/ai/missions/"):
                    self._send(200, json.dumps(test_case.tasks_payload).encode("utf-8"))
                    return
                if self.path.endswith("/download-url"):
                    body = {} if test_case.invalid_download_url else {"url": f"http://127.0.0.1:{test_case.port}/blob/7"}
                    self._send(200, json.dumps(body).encode("utf-8"))
                    return
                if self.path == "/blob/7":
                    self._send(200, test_case.download_payload, content_type="image/jpeg")
                    return
                if self.path.endswith("/upload-url"):
                    body = {} if test_case.invalid_upload_url else {"url": f"http://127.0.0.1:{test_case.port}/put/7"}
                    self._send(200, json.dumps(body).encode("utf-8"))
                    return
                self._send(404, b'{"error":"not found"}')

            def do_POST(self) -> None:
                if test_case.mode == "timeout":
                    time.sleep(0.45)
                    try:
                        self._send(200, b"{}")
                    except BrokenPipeError:
                        pass
                    return
                if test_case.mode in ("401", "500", "503", "400", "409"):
                    self._send(int(test_case.mode), json.dumps({"error": test_case.mode}).encode("utf-8"))
                    return

                if self.path.endswith("/telemetry"):
                    payload = self._read_json()
                    test_case.telemetry_received.append(payload)
                    self._send(201, b"")
                    return
                if self.path.endswith("/results"):
                    payload = self._read_json()
                    test_case.ai_results_received.append(payload)
                    self._send(200, json.dumps({"id": 10, "status": "COMPLETED"}).encode("utf-8"))
                    return
                if self.path == "/api/v1/media":
                    body = {} if test_case.invalid_media_register else {"id": 7}
                    self._send(201, json.dumps(body).encode("utf-8"))
                    return
                if self.path.endswith("/confirm"):
                    self._send(204, b"")
                    return
                self._send(404, b"{}")

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()

    def test_401_5xx_and_timeout_spool_telemetry_and_ai_results_without_data_loss(self) -> None:
        clock = _ManualClock(2000.0)
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "cloud_resilience.sqlite3"
            with OfflineSpool(db_path, max_rows=100, base_backoff_sec=1.0, max_backoff_sec=30.0, clock=clock) as spool:
                client = CloudClient(
                    f"http://127.0.0.1:{self.port}",
                    bearer_token="edge-token",
                    timeout_sec=0.2,
                    tls_verify=False,
                    spool=spool,
                    clock=clock,
                )

                # 1. Server returns 401 -> telemetry spooled, never lost
                self.mode = "401"
                r_401 = client.push_telemetry(9, {"seq": 1})
                self.assertFalse(r_401.delivered)
                self.assertTrue(r_401.spooled)
                self.assertEqual(r_401.status_code, 401)
                self.assertEqual(spool.count(), 1)

                # 2. Attempting flush during ongoing 401 must keep the row (NOT permanently drop it!)
                clock.advance(5.0)
                still_401 = client.flush_spool()
                self.assertEqual(still_401.dropped, 0)
                self.assertEqual(still_401.failed, 1)
                self.assertEqual(spool.count(), 1)

                # 3. Server returns 500 -> telemetry & AI result both spooled behind head
                self.mode = "500"
                r_500 = client.push_telemetry(9, {"seq": 2})
                self.assertTrue(r_500.spooled)
                ai_500 = client.submit_ai_task_results(10, {"task": "sar-1"})
                self.assertTrue(ai_500["spooled"])
                self.assertEqual(spool.count(), 3)

                # 4. Server times out -> new sample still spooled cleanly
                self.mode = "timeout"
                clock.advance(10.0)
                r_timeout = client.push_telemetry(9, {"seq": 3})
                self.assertTrue(r_timeout.spooled)
                self.assertEqual(spool.count(), 4)

                # 5. Server recovers -> flush_spool replays all 4 records in exact FIFO order without loss/duplication
                self.mode = "200"
                clock.advance(60.0)
                replayed = client.flush_spool()
                self.assertEqual(replayed.delivered, 4)
                self.assertEqual(replayed.dropped, 0)
                self.assertEqual(replayed.failed, 0)
                self.assertEqual(replayed.remaining, 0)
                self.assertEqual([p["seq"] for p in self.telemetry_received], [1, 2, 3])
                self.assertEqual(self.ai_results_received, [{"task": "sar-1"}])

                # 6. Direct AI submit hitting 503 with empty spool also spools and later recovers
                self.mode = "503"
                ai_503 = client.submit_ai_task_results(11, {"task": "sar-2"})
                self.assertTrue(ai_503["spooled"])
                self.assertEqual(spool.count(), 1)

                # 7. AI task already completed (409) is acknowledged cleanly on replay
                self.mode = "409"
                clock.advance(10.0)
                ack_409 = client.flush_spool()
                self.assertEqual(ack_409.delivered, 1)
                self.assertEqual(ack_409.remaining, 0)

    def test_cloud_client_validation_media_download_and_non_retryable_drop(self) -> None:
        with self.assertRaises(ValueError):
            CloudClient("ftp://invalid.local")

        clock = _ManualClock(3000.0)
        with OfflineSpool(":memory:", clock=clock) as spool:
            no_spool_client = CloudClient(f"http://127.0.0.1:{self.port}", bearer_token="tok")
            empty_flush = no_spool_client.flush_spool()
            self.assertEqual(empty_flush.inspected, 0)

            client = CloudClient(f"http://127.0.0.1:{self.port}", bearer_token="tok", spool=spool, clock=clock)

            # Download media bytes happy path + missing signed URL error
            self.assertEqual(client.download_media_bytes(7), self.download_payload)
            self.invalid_download_url = True
            with self.assertRaises(CloudApiError):
                client.download_media_bytes(7)
            self.invalid_download_url = False

            # Upload validation & malformed server payloads
            with self.assertRaises(ValueError):
                client.upload_detection_frame("empty.jpg", b"")
            self.invalid_media_register = True
            with self.assertRaises(CloudApiError):
                client.upload_detection_frame("frame.jpg", b"jpeg")
            self.invalid_media_register = False
            self.invalid_upload_url = True
            with self.assertRaises(CloudApiError):
                client.upload_detection_frame("frame.jpg", b"jpeg")
            self.invalid_upload_url = False

            # Pending AI tasks ignores non-dict items & non-list responses
            self.assertEqual(len(client.fetch_pending_ai_tasks(1)), 1)
            self.tasks_payload = {"unexpected": True}
            self.assertEqual(client.fetch_pending_ai_tasks(1), [])

            # Non-retryable 400 and unknown spool kind are permanently dropped during replay
            spool.enqueue("UNKNOWN_KIND", 1, {"x": 1})
            spool.enqueue(SPOOL_KIND_TELEMETRY, 1, {"bad": True})
            self.mode = "400"
            report = client.flush_spool(drain_all=False)
            self.assertEqual(report.dropped, 2)
            self.assertEqual(report.remaining, 0)


if __name__ == "__main__":
    unittest.main()

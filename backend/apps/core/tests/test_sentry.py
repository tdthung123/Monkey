from config.sentry import init_sentry, scrub_event


def test_scrub_event_drops_personal_data():
    event = {
        "request": {
            "method": "POST",
            "url": "https://api.example.vn/api/v1/auth/password/reset?token=abc",
            "data": {"password": "x"},
            "cookies": {"aikids_refresh": "y"},
            "headers": {"Authorization": "Bearer z"},
            "env": {"REMOTE_ADDR": "1.2.3.4"},
        },
        "user": {"id": "42", "email": "a@b.vn", "ip_address": "1.2.3.4"},
        "exception": {
            "values": [{"stacktrace": {"frames": [{"function": "f", "vars": {"p": 1}}]}}]
        },
        "server_name": "vps-1",
    }
    out = scrub_event(event)
    assert out["request"] == {
        "method": "POST",
        "url": "https://api.example.vn/api/v1/auth/password/reset",
    }
    assert out["user"] == {"id": "42"}
    assert "vars" not in out["exception"]["values"][0]["stacktrace"]["frames"][0]
    assert "server_name" not in out


def test_init_is_a_no_op_without_dsn():
    assert init_sentry(dsn="", environment="test", release="x", traces_sample_rate=0.0) is False

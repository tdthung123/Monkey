"""Gunicorn settings for staging/production (Dockerfile `prod` target)."""

import multiprocessing
import os

bind = "0.0.0.0:8000"
workers = int(os.environ.get("WEB_CONCURRENCY", min(multiprocessing.cpu_count() * 2 + 1, 9)))
threads = int(os.environ.get("GUNICORN_THREADS", "1"))
timeout = int(os.environ.get("GUNICORN_TIMEOUT", "30"))
graceful_timeout = 30
keepalive = 5
# Recycle workers now and then so a slow leak can never take the API down.
max_requests = 2000
max_requests_jitter = 200
# Only the reverse proxy can reach gunicorn (internal Docker network, no published port).
forwarded_allow_ips = "*"
# Access log without client IP or query string: both can be personal data (Law 91/2025/QH15),
# and the request_id in the application logs is enough to trace a request.
accesslog = "-"
access_log_format = '"%(m)s %(U)s" %(s)s %(B)sB %(M)sms rid=%({x-request-id}o)s'
errorlog = "-"

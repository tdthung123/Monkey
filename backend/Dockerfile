# syntax=docker/dockerfile:1
FROM python:3.13-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libpq5 curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system app && useradd --system --gid app --home /app app

FROM base AS dev
COPY requirements/ requirements/
RUN pip install -r requirements/dev.txt
COPY . .
USER app
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]

FROM base AS prod
COPY requirements/ requirements/
RUN pip install -r requirements/prod.txt
COPY --chown=app:app . .
# collectstatic writes here at release time; compose mounts a volume the proxy also reads.
RUN mkdir -p /app/staticfiles && chown app:app /app/staticfiles
ARG GIT_SHA=unknown
ENV DJANGO_SETTINGS_MODULE=config.settings.prod APP_RELEASE=${GIT_SHA}
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD curl -fsS http://localhost:8000/health/live || exit 1
CMD ["gunicorn", "config.wsgi:application", "--config", "config/gunicorn.conf.py"]

# E2E (Playwright)

Browser tests against a real backend and the production build of the frontend, at three
screen sizes (desktop 1280 px, tablet 768 px, phone Pixel 7). CI runs them in
`.github/workflows/e2e.yml`. Results of the Sprint 8 run: `docs/14-kiem-thu-sprint-8.md`.

## Run locally

Use a separate database: the tests create accounts, classes and lessons on every run.

```bash
# 1. Backend with the e2e settings (file e-mails, inline Celery, high rate limits)
cd backend
export DJANGO_SETTINGS_MODULE=config.settings.e2e
export DATABASE_URL=postgres://aikids:aikids@localhost:5432/aikids_e2e
export DJANGO_SECRET_KEY=$(python -c "import secrets;print(secrets.token_urlsafe(50))")
export JWT_SIGNING_KEY=$(python -c "import secrets;print(secrets.token_urlsafe(50))")
export IP_HASH_SALT=$(python -c "import secrets;print(secrets.token_urlsafe(16))")
export FRONTEND_URL=http://127.0.0.1:5173 CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173
export EMAIL_FILE_PATH=/tmp/e2e-mail
export E2E_ADMIN_PASSWORD=$(python -c "import secrets;print(secrets.token_urlsafe(18))")
python manage.py migrate && python manage.py seed_demo_content
for who in one two; do
  DJANGO_SUPERUSER_EMAIL=admin.$who@e2e.test DJANGO_SUPERUSER_PASSWORD=$E2E_ADMIN_PASSWORD \
    python manage.py createsuperuser --noinput --full_name "Quản trị $who"
done
python manage.py runserver 127.0.0.1:8000

# 2. Frontend: production build served with the security headers (another terminal)
cd frontend && npm run build
VITE_DEV_API_PROXY=http://127.0.0.1:8000 npx vite preview --host 127.0.0.1 --port 5173

# 3. Tests (a third terminal, with E2E_ADMIN_PASSWORD from step 1)
cd frontend
E2E_BASE_URL=http://127.0.0.1:5173 E2E_MAIL_DIR=/tmp/e2e-mail \
E2E_ADMIN_EMAIL=admin.one@e2e.test E2E_ADMIN2_EMAIL=admin.two@e2e.test \
E2E_ADMIN_PASSWORD=... npx playwright test            # --project=mobile for one size
```

Passwords for the accounts the tests create are random on every run; nothing is stored.
`config.settings.e2e` refuses to start when `ENVIRONMENT` is staging or production.

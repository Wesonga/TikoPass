# TikoPass

TikoPass is an event discovery and ticketing application built with React and
Django REST Framework. It supports event listings, ticket orders, M-Pesa
checkout, QR tickets, and staff check-in.

## Requirements

- Python 3.12+
- Node.js and npm
- PostgreSQL for local application data

## Run locally

### Backend

From the project root, in PowerShell:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` with your local PostgreSQL connection details and
development Daraja credentials. Then run:

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

The API is available at `http://127.0.0.1:8000/api/` and Django Admin at
`http://127.0.0.1:8000/admin/`.

### Frontend

In another PowerShell terminal:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The
frontend API URL is configured by `VITE_API_BASE_URL` in `frontend/.env.local`.

Create and publish events in Django Admin. Add ticket tiers to make tickets
available for purchase.

## Checks

Frontend:

```powershell
npm run lint
npm run build
```

Backend tests use an in-memory SQLite database:

```powershell
cd ..\backend
.\venv\Scripts\python.exe manage.py test --settings=ticopass_core.test_settings
```

The PostgreSQL-only concurrency test instructions are in
`backend/README.md`.

## Security and uploaded files

- Never commit `.env` files, API credentials, passwords, or production secrets.
- `backend/.env.example` contains placeholders; copy it to `.env` and configure
  your own local values.
- Uploaded event posters are stored under `backend/media/`, which is ignored by
  Git. Upload posters again in the target environment or configure persistent
  media storage for deployment.
- The Daraja callback URL must be reachable by Safaricom for real payment
  callbacks. Use sandbox credentials and a suitable test callback URL during
  development.

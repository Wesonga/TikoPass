# TikoPass backend

## PostgreSQL tests

The normal application database account should not have permission to create
databases. PostgreSQL tests use a separate test account and a disposable
database created by Django's test runner.

Ask the PostgreSQL administrator to create a test-only login with `CREATEDB`
permission, then set `DB_TEST_NAME`, `DB_TEST_USER`, and `DB_TEST_PASSWORD` in
the local backend `.env` file. Do not reuse the production database account.

Run the inventory concurrency test:

```powershell
.\venv\Scripts\python.exe manage.py test orders.tests.ConcurrentOrderInventoryTests --settings=ticopass_core.postgres_test_settings
```

Run the full backend suite against PostgreSQL:

```powershell
.\venv\Scripts\python.exe manage.py test --settings=ticopass_core.postgres_test_settings
```

The concurrency test races two buyers for one remaining ticket and checks that
only one order succeeds. The test database is separate from application data
and is removed by Django after the test run.

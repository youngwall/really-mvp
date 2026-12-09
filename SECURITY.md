# Security policy

## Supported use

This repository is an educational MVP. It has not been security-audited for production use.

## Before deployment

- Set a long, random `SECRET_KEY`; never commit the real value.
- Set `FLASK_DEBUG=false`.
- Use HTTPS and set `COOKIE_SECURE=true`.
- Replace all example database credentials.
- Restrict database network access and use a least-privilege database account.
- Configure backups, retention, deletion, access logging, rate limiting, and CSRF protection as appropriate for the deployment.
- Do not deploy Flask's built-in development server as the production server.

Secrets, `.env` files, local databases, documents, and virtual environments are excluded by `.gitignore`. If a secret is accidentally committed, remove it from Git history and rotate it immediately; adding it to `.gitignore` is not sufficient.

## Reporting

For now, report security issues privately to the repository owner rather than opening a public issue containing sensitive details.

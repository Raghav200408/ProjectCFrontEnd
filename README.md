# Viswascar frontend

React + Vite. The API is the Spring Boot backend in https://github.com/Raghav200408/ProjectCar.

## Run it on your computer

1. Start the backend on port 8080.
2. Copy `.env.example` to `.env` and fill in the values you need.
3. Run `npm install`, then `npm run dev`.

## Deployment

Each push builds a Docker image and deploys it to the Hostinger server.

| Branch | Address | API | Build settings |
|---|---|---|---|
| `main` | https://vishwascar.in | https://api.vishwascar.in | `.env.production` |
| `develop` | https://staging.vishwascar.in | https://api-staging.vishwascar.in | `.env.staging` |

Everything in those two files ends up in the browser, so never put a secret in them.

The repository needs the secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` and `VPS_SSH_FINGERPRINT`.

HTTPS and the addresses are handled by the shared Caddy on the server. Its settings file is
`Caddyfile` in https://github.com/maryalaprashanthi/Hintmatrix-Project.

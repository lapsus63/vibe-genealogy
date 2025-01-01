# Vibe Genealogy

Application d'arbre généalogique : frontend React + backend Spring Boot (Java 25).

## Démarrage rapide

```bash
# Frontend seul (mode démo, données fictives)
cd frontend && bun install && bun run dev

# Frontend + backend (nécessite Keycloak configuré)
cd backend && mvn spring-boot:run
cd frontend && VITE_API_BASE_URL=http://localhost:8080 bun run dev

# Docker Compose (voir docker-compose.yml)
docker compose up --build
```

L'authentification utilise Keycloak OAuth2.
Configurez les variables d'environnement backend et frontend (voir section Variables d'environnement).

## Structure

| Dossier      | Contenu                                       |
|--------------|-----------------------------------------------|
| `frontend/`  | React 19, React Flow, Zustand                 |
| `backend/`   | Spring Boot 3.5, hexagonal, GEDCOM sur disque |
| `docs/`      | Architecture monorepo + backlog optimisations |

## Variables d'environnement

### Backend

| Variable                    | Description                                                                                   |
|-----------------------------|-----------------------------------------------------------------------------------------------|
| `VIBE_GENEALOGY_JWK_URI`    | URI du JWKS Keycloak (ex: http://localhost:8083/realms/myrealm/protocol/openid-connect/certs) |
| `VIBE_GENEALOGY_ISSUER_URI` | URI issuer Keycloak (ex: http://localhost:8083/realms/myrealm)                                |
| `VIBE_GENEALOGY_AUTH_REALM` | Nom du realm Keycloak                                                                         |
| `VIBE_GENEALOGY_AUTH_URL`   | URL du serveur Keycloak (ex: http://localhost:8083)                                           |

### Frontend

| Variable                 | Description                                                    |
|--------------------------|----------------------------------------------------------------|
| `VITE_API_BASE_URL`      | URL API (vide = mode démo frontend)                            |
| `VITE_KEYCLOAK_URL`      | URL du serveur Keycloak (ex: http://localhost:8083)            |
| `VITE_KEYCLOAK_REALM`    | Nom du realm Keycloak                                          |
| `VITE_KEYCLOAK_CLIENTID` | Client ID Keycloak pour le frontend (ex: vibe-genealogy-front) |

## Documentation

- [`AGENTS.md`](AGENTS.md) — guide pour agents IA
- [`docs/architecture.md`](docs/architecture.md)
- [`docs/optimisations-proposees.md`](docs/optimisations-proposees.md)
- [`backend/README.md`](backend/README.md)

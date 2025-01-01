# Backend — Arbre généalogique (Spring Boot 3.5, Java 25)

Architecture hexagonale, cache mémoire multi-arbres + persistance YAML sur système de fichiers.
Aucune base de données. Auth via Keycloak (OAuth2 resource server).

```
data/trees/{owner}/{slug}/
├── meta.yml            # id, name, owner, defaultPersonId…
├── tree.yml            # source de vérité (YAML éditable)
├── media/{personId}/   # photos, audio, vidéo, scans
└── wal/                # write-ahead log JSON (reprise après crash)
```

Au premier démarrage, l'arbre `system/demo` est initialisé depuis `classpath:bootstrap/demo/`.
Chaque utilisateur authentifié reçoit un clone `{sub}/default` au premier accès API.
Un ancien `data/tree.ged` est migré automatiquement vers `system/demo` (IDs sémantiques).

## Démarrer

```bash
cd backend
mvn spring-boot:run
# API : http://localhost:8080
# OpenAPI/Swagger : http://localhost:8080/swagger-ui.html
```

Configurez le frontend avec `VITE_API_BASE_URL=http://localhost:8080` (depuis `frontend/`).
Header optionnel : `X-Tree-Id: {owner}/{slug}`.

## Structure

Voir `docs/architecture.md` pour le diagramme hexagonal complet.

```
src/main/java/com/family/tree/
├── domain/          # Modèle métier (Person, Union, TreeInfo…)
│   ├── model/
│   ├── service/     # KinshipCalculator, TreeExpander
│   ├── support/     # SemanticIds
│   └── port/
│       ├── in/      # TreeQuery, PersonEditing, RelationEditing
│       └── out/     # TreeRepository, MediaRepository, FileFormatAdapter
├── application/     # GenealogyService, TreeAccessService, TreeContext
├── adapter/
│   ├── in/rest/     # Controllers REST + TreesController
│   ├── in/security/ # OAuth2 + TreeContextFilter
│   └── out/
│       ├── persistence/  # InMemoryTreeRepository (YAML + WAL)
│       ├── media/        # FileSystemMediaRepository
│       └── gedcom/       # Yaml / Gedcom / JSON / GEFX adapters
└── VibeGenealogy.java
```

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — architecture hexagonale
- [`docs/api.md`](docs/api.md) — endpoints REST (voir aussi OpenAPI)
- [`docs/data-formats.md`](docs/data-formats.md) — YAML / GEDCOM / JSON
- [`docs/deployment.md`](docs/deployment.md) — Docker, systemd, reverse proxy
- [`../docs/keycloak-setup.md`](../docs/keycloak-setup.md) — Keycloak

## Tests & CI

```bash
mvn test          # JUnit 5 + rapport Jacoco (target/site/jacoco/)
mvn javadoc:javadoc
```

CI GitHub Actions : `.github/workflows/backend-ci.yml` (build + tests + Javadoc).

Prérequis : **Spring Boot ≥ 3.5.5** et **JaCoCo ≥ 0.8.14** pour Java 25.

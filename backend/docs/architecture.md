# Architecture

Backend en architecture hexagonale (Ports & Adapters).

Le **domaine** ne dépend de rien d'externe HTTP/Spring Security (Jackson est utilisé sur le modèle pour le JSON / WAL).

Les **adapters** implémentent les ports et sont branchés par Spring.

```
                     ┌───────────────────────────────────────┐
                     │            Adapters IN                │
                     │  REST Controllers (Spring MVC)        │
                     │  OAuth2 Resource Server (Keycloak)    │
                     │  TreeContextFilter (X-Tree-Id)        │
                     └────────────────┬──────────────────────┘
                                      │ implements/uses
                     ┌────────────────▼──────────────────────┐
                     │            Ports IN (use cases)       │
                     │  TreeQuery, PersonEditing,            │
                     │  RelationEditing                      │
                     └────────────────┬──────────────────────┘
                                      │
                     ┌────────────────▼──────────────────────┐
                     │              Domain                    │
                     │  Genealogy, Person, Union, TreeInfo…   │
                     │  TreeExpander, KinshipCalculator       │
                     └────────────────┬──────────────────────┘
                                      │
                     ┌────────────────▼──────────────────────┐
                     │           Ports OUT                    │
                     │  TreeRepository, MediaRepository,      │
                     │  FileFormatAdapter                     │
                     └────────────────┬──────────────────────┘
                                      │ implemented by
                     ┌────────────────▼──────────────────────┐
                     │           Adapters OUT ✅              │
                     │  InMemoryTreeRepository (multi-arbre)  │
                     │  FileSystemMediaRepository (par arbre) │
                     │  YamlFileAdapter (SoT), Gedcom, JSON,  │
                     │  GefxFileAdapter (export minimal)      │
                     └───────────────────────────────────────┘
```

## Multi-arbres

Layout disque :

```
data/trees/{ownerSubject}/{treeSlug}/
  meta.yml
  tree.yml          # source de vérité YAML
  media/{personId}/
  wal/pending-*.json
```

- `treeId` = `{owner}/{slug}` (ex. `system/demo`, `{jwt.sub}/default`)
- Header optionnel `X-Tree-Id` ; défaut = arbre `default` de l'utilisateur (provisionné au premier accès par clone de `system/demo`)
- API : `GET/POST /api/trees`

## Statut par capacité

| Capacité                           | Statut                               |
|------------------------------------|--------------------------------------|
| Cache mémoire multi-arbres         | ✅ `InMemoryTreeRepository`          |
| Snapshot YAML atomique             | ✅ `@Scheduled` + `ATOMIC_MOVE`      |
| WAL append + replay                | ✅ dump JSON par arbre               |
| Bootstrap YAML démo                | ✅ `bootstrap/demo/tree.yml`         |
| Migration legacy `tree.ged`        | ✅ → `system/demo` + IDs sémantiques |
| Import/export YAML + GEDCOM + JSON | ✅                                   |
| Ownership Keycloak (`sub`)         | ✅                                   |
| Import GEFX                        | ❌ no-op (export XML minimal)        |
| Médias FS par arbre                | ✅                                   |
| Enforcement rôles mutations        | ❌ documenté seulement               |

## Flux d'écriture

1. Requête HTTP → JWT → `TreeContextFilter` (arbre actif) → Controller → cas d'usage
2. Modification du modèle domaine en mémoire
3. `TreeRepository.save(treeId, …)` :
   - marque le cache "dirty"
   - append un enregistrement WAL synchrone (JSON complet)
4. Un scheduler écrit un snapshot YAML atomique puis purge le WAL

## Reprise après crash

Au démarrage, `InMemoryTreeRepository.init()` :
- assure `system/demo` (bootstrap YAML ou migration `tree.ged`)
- chaque `load(treeId)` lit `tree.yml` + rejoue le dernier WAL pending

## Cache mémoire

Un agrégat `Genealogy` par `treeId`, chargé à la demande.

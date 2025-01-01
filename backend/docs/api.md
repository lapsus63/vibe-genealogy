# API REST

Base URL : `http://localhost:8080`. Toutes les routes `/api/**` exigent un
`Authorization: Bearer <token>` (JWT Keycloak).

Header optionnel : `X-Tree-Id: {owner}/{slug}` — sinon l'arbre `default` de l'utilisateur est utilisé
(provisionné automatiquement au premier accès).

## Arbres

| Méthode | Chemin       | Body                 | Description                           |
|---------|--------------|----------------------|---------------------------------------|
| GET     | `/api/trees` | —                    | Liste des arbres du JWT `sub`         |
| POST    | `/api/trees` | `{ "slug", "name" }` | Crée un arbre (clone du démo système) |

## Arbre (données)

| Méthode | Chemin                                                    | Description                                                      |
|---------|-----------------------------------------------------------|------------------------------------------------------------------|
| GET     | `/api/tree`                                               | Arbre complet ; root = `defaultPersonId` (ex. `luc-dupont-1972`) |
| GET     | `/api/tree/expand?rootId=&ascendants=&descendants=&mode=` | Sous-arbre ; `mode` = `MIXED` \| `PEDIGREE` \| `DESCENDANTS`     |
| GET     | `/api/persons`                                            | Liste de toutes les fiches détaillées                            |
| GET     | `/api/persons/{id}`                                       | Fiche détaillée + timeline + galerie                             |
| POST    | `/api/persons`                                            | Créer une personne (id sémantique)                               |
| PATCH   | `/api/persons/{id}`                                       | Mettre à jour bio/nom/sexe/profession                            |
| DELETE  | `/api/persons/{id}`                                       | Supprimer (+ dissout les unions)                                 |

## Relations

| Méthode | Chemin                                               | Description                            |
|---------|------------------------------------------------------|----------------------------------------|
| POST    | `/api/relations/unions`                              | Créer une union `{ spouseA, spouseB }` |
| DELETE  | `/api/relations/unions/{unionId}`                    | Supprimer une union                    |
| POST    | `/api/relations/unions/{unionId}/children/{childId}` | Ajouter un enfant                      |

## Médias

| Méthode | Chemin                                       | Description                     |
|---------|----------------------------------------------|---------------------------------|
| POST    | `/api/persons/{id}/media` (multipart `file`) | Uploader photo/audio/vidéo/scan |
| DELETE  | `/api/media/{personId}/{mediaId}`            | Supprimer un média              |
| GET     | `/api/media/{personId}/{filename}`           | Servir le fichier               |

## Recherche & parenté

| Méthode | Chemin                                    | Description                              |
|---------|-------------------------------------------|------------------------------------------|
| GET     | `/api/search?q=&place=&yearFrom=&yearTo=` | Recherche (nom, bio, lieu, années)       |
| GET     | `/api/kinship?fromId=&toId=`              | Calcul du lien de parenté                |

## Import / Export

| Méthode | Chemin                                       | Description                                     |
|---------|----------------------------------------------|-------------------------------------------------|
| POST    | `/api/import` (multipart `file`)             | Fusionne un `.yml` / `.ged` / `.gefx` / `.json` |
| GET     | `/api/export?format=yml\|gedcom\|gefx\|json` | Télécharge l'arbre actif                        |

## Spécification OpenAPI

Swagger UI : `http://localhost:8080/swagger-ui.html`

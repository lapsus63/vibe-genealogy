# Variables d'environnement - Correspondance Backend/Frontend

## Contexte

Le backend et le frontend utilisent des **instances Keycloak différentes** selon l'environnement :

- **Backend** : Peut utiliser une URL interne (ex: `http://dc-keycloak-server:8080`)
- **Frontend** : Doit utiliser l'URL publique accessible par le navigateur (ex: `https://auth-xxx.infovergne.com`)

## Configuration par environnement

### Développement local

#### Backend (`.env` ou variables d'environnement)
```bash
VIBE_GENEALOGY_JWK_URI=http://localhost:8083/realms/default/protocol/openid-connect/certs
VIBE_GENEALOGY_ISSUER_URI=http://localhost:8083/realms/default
VIBE_GENEALOGY_AUTH_REALM=default
VIBE_GENEALOGY_AUTH_URL=http://localhost:8083
```

#### Frontend (`.env.local`)
```bash
VITE_API_BASE_URL=http://localhost:8080
VITE_KEYCLOAK_URL=http://localhost:8083
VITE_KEYCLOAK_REALM=default
VITE_KEYCLOAK_CLIENTID=vibe-genealogy-front
```

### Production / Staging

#### Backend
```bash
# URL interne (communication serveur à serveur)
VIBE_GENEALOGY_JWK_URI=

# URL publique (pour validation de l'issuer dans le JWT)
VIBE_GENEALOGY_ISSUER_URI=

VIBE_GENEALOGY_AUTH_REALM=
VIBE_GENEALOGY_AUTH_URL=
```

#### Frontend (variables injectées au build)
```bash
VITE_API_BASE_URL=https://app.infovergne.com/vibe-genealogy

# URL publique (accessible depuis le navigateur)
VITE_KEYCLOAK_URL=

VITE_KEYCLOAK_REALM=
VITE_KEYCLOAK_CLIENTID=
```

## Pourquoi deux URLs différentes ?

### Backend : URL interne
Le backend Spring Boot utilise `VIBE_GENEALOGY_JWK_URI` pour télécharger les clés publiques JWT et valider les tokens.
Cette URL peut être interne au réseau Docker/Kubernetes.

### Backend : URL publique (issuer)
Le JWT contient un claim `iss` (issuer) avec l'URL publique. Le backend vérifie que ce claim correspond à `VIBE_GENEALOGY_ISSUER_URI`.

### Frontend : URL publique uniquement
Le navigateur de l'utilisateur doit pouvoir accéder à Keycloak. L'URL doit être publique.

## Correspondance des variables

| Concept               | Backend                       | Frontend                  | Notes                                      |
|-----------------------|-------------------------------|---------------------------|--------------------------------------------|
| URL Keycloak          | `VIBE_GENEALOGY_AUTH_URL`     | `VITE_KEYCLOAK_URL`       | Peut être différente (interne vs publique) |
| Realm                 | `VIBE_GENEALOGY_AUTH_REALM`   | `VITE_KEYCLOAK_REALM`     | Doit être identique                        |
| URI des clés JWT      | `VIBE_GENEALOGY_JWK_URI`      | *(automatique)*           | Généré automatiquement côté frontend       |
| Issuer (validateur)   | `VIBE_GENEALOGY_ISSUER_URI`   | *(automatique)*           | Frontend ne le vérifie pas                 |
| Client ID             | *(non utilisé)*               | `VITE_KEYCLOAK_CLIENTID`  | Frontend uniquement                        |

**Note** : Le frontend utilise aussi `VITE_API_BASE_URL` pour l'URL de l'API backend.

## Exemple de configuration complète

### Docker Compose

```yaml
services:
  backend:
    environment:
      # URL interne pour communication serveur-serveur
      VIBE_GENEALOGY_JWK_URI: 
      # URL publique pour validation du claim 'iss' dans le JWT
      VIBE_GENEALOGY_ISSUER_URI: 
      VIBE_GENEALOGY_AUTH_REALM: 
      VIBE_GENEALOGY_AUTH_URL: 
  
  frontend:
    build:
      args:
        # URL publique pour que le navigateur accède à Keycloak
        VITE_KEYCLOAK_URL:
        VITE_KEYCLOAK_REALM: 
        VITE_KEYCLOAK_CLIENTID: 
        VITE_API_BASE_URL: 
```

## Vérification

### Backend
```bash
curl http://dc-keycloak-server:8080/realms/<AUTH_REALM>/protocol/openid-connect/certs
# Doit retourner les clés publiques JWT
```

### Frontend (dans le navigateur)
```javascript
// Console du navigateur
console.log(import.meta.env.VITE_KEYCLOAK_URL)
// Doit afficher l'URL publique accessible
```

## Dépannage

### Erreur "invalid_issuer"

Le claim `iss` du JWT ne correspond pas à `VIBE_GENEALOGY_ISSUER_URI` du backend.

**Solution** : S'assurer que `VIBE_GENEALOGY_ISSUER_URI` correspond à l'URL publique de Keycloak.

### Erreur "redirect_uri mismatch"

L'URL de redirection n'est pas dans la liste des **Valid Redirect URIs** du client Keycloak.

**Solution** : Ajouter les URLs dans la config du client :
- Développement : `http://localhost:5173/*`
- Production : `https://app.infovergne.com/vibe-genealogy/*`

### Le navigateur ne peut pas accéder à Keycloak

L'URL dans `VITE_KEYCLOAK_URL` n'est pas accessible depuis le navigateur.

**Solution** : Utiliser l'URL publique, pas l'URL interne Docker.

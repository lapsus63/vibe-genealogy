# Configuration Keycloak pour Vibe Genealogy

## Installation Keycloak locale (Docker)

```bash
docker run -d \
  --name keycloak \
  -p 8083:8080 \
  -e KEYCLOAK_ADMIN=admin \
  -e KEYCLOAK_ADMIN_PASSWORD=admin \
  quay.io/keycloak/keycloak:latest \
  start-dev
```

Accès console admin : http://localhost:8083 (admin/admin)

## Configuration du Realm

1. Créer un nouveau realm `vibe-genealogy`
2. Dans **Realm Settings** :
   - Activer **User Registration** si souhaité
   - Configurer **Login** selon vos besoins

## Configuration des Clients

### Backend (Resource Server)

1. Créer un client `vibe-genealogy-back`
2. **Settings** :
   - Client Protocol : `openid-connect`
   - Access Type : `bearer-only`
3. Sauvegarder

### Frontend (Public Client)

1. Créer un client `vibe-genealogy-front`
2. **Settings** :
   - Client Protocol : `openid-connect`
   - Access Type : `public`
   - Standard Flow Enabled : `ON`
   - Direct Access Grants Enabled : `ON`
   - Valid Redirect URIs : `http://localhost:5173/*`
   - Web Origins : `http://localhost:5173`
3. Sauvegarder

## Création des utilisateurs

1. Aller dans **Users** > **Add user**
2. Créer un utilisateur de test (ex: `testuser`)
3. Aller dans l'onglet **Credentials** et définir un mot de passe
4. Décocher **Temporary** si vous ne voulez pas forcer le changement

## Variables d'environnement

### Backend

Créer un fichier `.env` ou configurer les variables :

```bash
VIBE_GENEALOGY_JWK_URI=http://localhost:8083/realms/vibe-genealogy/protocol/openid-connect/certs
VIBE_GENEALOGY_ISSUER_URI=http://localhost:8083/realms/vibe-genealogy
VIBE_GENEALOGY_AUTH_REALM=vibe-genealogy
VIBE_GENEALOGY_AUTH_URL=http://localhost:8083
```

### Frontend

Créer un fichier `.env.local` :

```bash
VITE_API_BASE_URL=http://localhost:8080
VITE_KEYCLOAK_URL=http://localhost:8083
VITE_KEYCLOAK_REALM=vibe-genealogy
VITE_KEYCLOAK_CLIENTID=vibe-genealogy-front
```

## Démarrage

```bash
# Backend
cd backend && mvn spring-boot:run

# Frontend
cd frontend && bun run dev
```

## Vérification

1. Ouvrir http://localhost:5173
2. Vous serez redirigé vers Keycloak pour vous authentifier
3. Une fois connecté, vous serez redirigé vers l'application

## Troubleshooting

### Erreur "invalid_redirect_uri"

Vérifier que l'URL de redirection est bien configurée dans le client Keycloak (`http://localhost:5173/*`)

### Erreur "Invalid token"

1. Vérifier que `VIBE_GENEALOGY_JWK_URI` et `VIBE_GENEALOGY_ISSUER_URI` sont corrects
2. Vérifier que le realm existe dans Keycloak
3. Vérifier les logs du backend Spring Boot

### SSO silencieux ne fonctionne pas

Vérifier que le fichier `public/silent-check-sso.html` existe dans le frontend et est accessible via `http://localhost:5173/silent-check-sso.html`

## Production

Pour la production :

1. Utiliser HTTPS pour tous les endpoints
2. Configurer les CORS correctement
3. Utiliser un realm dédié
4. Configurer les **Valid Redirect URIs** avec les URLs de production
5. Activer les fonctionnalités de sécurité Keycloak (MFA, etc.)

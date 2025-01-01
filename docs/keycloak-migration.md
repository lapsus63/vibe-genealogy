# Migration vers Keycloak - Récapitulatif

## Changements effectués

### Backend (Spring Boot)

#### Dépendances (`pom.xml`)
- ❌ Supprimé : `jjwt-api`, `jjwt-impl`, `jjwt-jackson`
- ✅ Ajouté : `spring-boot-starter-oauth2-resource-server`

#### Configuration
- ❌ Supprimé : `application.properties` avec `JWT_SECRET`
- ✅ Créé : `application.yml` avec configuration OAuth2 Resource Server
  - `spring.security.oauth2.resourceserver.jwt.jwk-set-uri`
  - `spring.security.oauth2.resourceserver.jwt.issuer-uri`
- ✅ Créé : `application-prod.yml` avec context path `/vibe-genealogy`
- ✅ Créé : `.env.example` avec les variables Keycloak

#### Classes de sécurité
- ❌ Supprimé :
  - `JwtService.java` (génération/validation JWT personnalisés)
  - `JwtAuthFilter.java` (filtre d'authentification personnalisé)
  - `AuthController.java` (endpoints `/auth/login`, `/auth/logout`, `/auth/me`)
  - `UserStore.java` (stockage en mémoire des utilisateurs)

- ✅ Modifié : `SecurityConfig.java`
  - Utilisation de `.oauth2ResourceServer()` avec JWT decoder
  - Configuration automatique via `jwk-set-uri`
  - Support de `@EnableMethodSecurity` pour l'autorisation

#### Tests
- ✅ Créé : `src/test/resources/application-test.yml` avec config Keycloak mockée
- ✅ Créé : `src/test/resources/application-prod.yml` avec config Keycloak mockée
- ✅ Modifié : `ContextPathIntegrationTest.java` pour tester `/swagger-ui.html` au lieu de `/auth/me`

### Frontend (React)

#### Dépendances
- ✅ Ajouté : `keycloak-js@26.2.4`

#### Nouveaux fichiers
- ✅ `src/lib/keycloak.client.ts` : client Keycloak singleton
- ✅ `public/silent-check-sso.html` : page pour le SSO silencieux
- ✅ `.env.example` : exemple de configuration

#### Modifications
- ✅ `src/lib/genealogy/auth-context.tsx` : 
  - Remplacé l'authentification username/password par Keycloak
  - Interface changée : `{ user, loading, login(user, pass), logout }` → `{ ready, session, login(), logout() }`
  - Ajout du refresh automatique du token toutes les 20 secondes

- ✅ `src/lib/genealogy/api.ts` :
  - Supprimé : fonctions `login()`, `logout()`, `me()`, `setToken()`
  - Modifié : `getToken()` lit maintenant dans `localStorage` avec clé `vibe-genealogy-auth`
  - Le token est automatiquement ajouté aux headers `Authorization: Bearer ${token}`

- ✅ `src/pages/LoginPage.tsx` :
  - Supprimé le formulaire username/password
  - Redirection automatique vers Keycloak

- ✅ `src/components/layout/AuthenticatedLayout.tsx` :
  - Adapté pour utiliser `session` au lieu de `user`
  - Affichage de `session.identifier` au lieu de `user.username`

### Documentation

- ✅ `README.md` : Variables d'environnement Keycloak documentées
- ✅ `backend/.env.example` : Exemple de configuration backend
- ✅ `frontend/.env.example` : Exemple de configuration frontend
- ✅ `docs/keycloak-setup.md` : Guide complet de configuration Keycloak
- ✅ `docs/keycloak-migration.md` : Ce document

## Variables d'environnement requises

### Backend

```bash
VIBE_GENEALOGY_JWK_URI=http://localhost:8083/realms/vibe-genealogy/protocol/openid-connect/certs
VIBE_GENEALOGY_ISSUER_URI=http://localhost:8083/realms/vibe-genealogy
VIBE_GENEALOGY_AUTH_REALM=vibe-genealogy
VIBE_GENEALOGY_AUTH_URL=http://localhost:8083
```

### Frontend

```bash
VITE_API_BASE_URL=http://localhost:8080
VITE_KEYCLOAK_URL=http://localhost:8083
VITE_KEYCLOAK_REALM=vibe-genealogy
VITE_KEYCLOAK_CLIENTID=vibe-genealogy-front
```

## Tests

Les tests utilisent des configurations mockées dans `application-test.yml` et `application-prod.yml` :
- URI JWK mockée : `http://localhost:8083/realms/test/protocol/openid-connect/certs`
- Issuer URI mocké : `http://localhost:8083/realms/test`

Pour tester avec un vrai JWT, utilisez `@WithMockUser` ou mocker le JWT dans vos tests.

## Compatibilité

### Breaking Changes

1. **Authentification** : Les anciennes routes `/auth/login`, `/auth/logout`, `/auth/me` n'existent plus
2. **Stockage token** : La clé localStorage a changé de `genealogy.jwt` → `vibe-genealogy-auth`
3. **Interface AuthContext** : L'interface a changé (voir ci-dessus)
4. **Utilisateurs** : Plus de gestion interne des utilisateurs, tout passe par Keycloak

### Mode démo

Le mode démo (sans backend) continue de fonctionner si `VITE_API_BASE_URL` est vide. Dans ce cas, l'authentification Keycloak est contournée et les données mock sont utilisées.

## Prochaines étapes

1. **Configurer Keycloak** : Suivre le guide `docs/keycloak-setup.md`
2. **Tester l'authentification** : Créer un utilisateur de test dans Keycloak
3. **Configurer les rôles** (optionnel) : Mapper les rôles Keycloak vers les rôles application
4. **Production** : Configurer HTTPS et les URLs de production

## Démarrage rapide avec Keycloak

```bash
# 1. Démarrer Keycloak (Docker)
docker run -d --name keycloak \
  -p 8083:8080 \
  -e KEYCLOAK_ADMIN=admin \
  -e KEYCLOAK_ADMIN_PASSWORD=admin \
  quay.io/keycloak/keycloak:latest \
  start-dev

# 2. Configurer Keycloak (voir docs/keycloak-setup.md)
# - Créer realm "vibe-genealogy"
# - Créer clients "vibe-genealogy-back" et "vibe-genealogy-front"
# - Créer un utilisateur de test

# 3. Configurer les variables d'environnement
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local

# 4. Démarrer l'application
cd backend && mvn spring-boot:run
cd frontend && bun run dev
```

## Troubleshooting

### Tests : erreur "jwk-set-uri is required"

Les fichiers `application-test.yml` et `application-prod.yml` dans `src/test/resources` fournissent des valeurs mockées. Vérifier qu'ils existent.

### Rollback

Si nécessaire, le commit précédent cette migration contient l'implémentation JWT personnalisée.

## Support

En cas de problème :
1. Consulter `docs/keycloak-setup.md` section Troubleshooting
2. Vérifier les logs Spring Boot pour les erreurs JWT
3. Vérifier la console navigateur pour les erreurs Keycloak

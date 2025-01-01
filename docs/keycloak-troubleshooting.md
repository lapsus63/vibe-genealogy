# Troubleshooting Keycloak - Redirection infinie

## Symptômes

- "Page not found" sur Keycloak
- Erreur CSP (Content-Security-Policy) 
- "Timeout waiting for 3rd party check iframe"
- Redirection vers une URL incorrecte

## Causes

### 1. Valid Redirect URI mal configurée

L'erreur la plus fréquente est une **Valid Redirect URI** incorrecte dans la configuration du client Keycloak.

### 2. Silent SSO Check qui échoue

Le check SSO silencieux via iframe peut échouer à cause de CSP ou CORS.

## Solutions

### Dans Keycloak Admin Console

1. Aller dans **Clients** > `vibe-genealogy-front`

2. Configurer les URLs :

   **Settings** :
   ```
   Root URL: http://localhost:5173
   
   Valid Redirect URIs:
   - http://localhost:5173/*
   - http://localhost:5173/tree
   - http://localhost:5173/login
   
   Valid Post Logout Redirect URIs:
   - http://localhost:5173/*
   
   Web Origins:
   - http://localhost:5173
   ```

3. **Access Settings** :
   ```
   Standard Flow Enabled: ON
   Direct Access Grants Enabled: ON
   Implicit Flow Enabled: OFF
   ```

4. Sauvegarder

### Dans le frontend

Le code a été modifié pour :
- Désactiver `checkLoginIframe` (pas de SSO silencieux qui pose des problèmes CSP)
- Utiliser `window.location.origin + window.location.pathname` comme redirectUri dynamique

### Vérifier les variables d'environnement

`.env.local` :
```bash
VITE_API_BASE_URL=http://localhost:8080
VITE_KEYCLOAK_URL=http://localhost:8083
VITE_KEYCLOAK_REALM=default
VITE_KEYCLOAK_CLIENTID=vibe-genealogy-front
```

### Redémarrer le frontend

```bash
cd frontend
bun run dev
```

## Vérification

1. Ouvrir http://localhost:5173
2. Vous serez redirigé vers Keycloak
3. Après authentification, retour sur http://localhost:5173/tree

## Si le problème persiste

### ⚠️ Nettoyer le cache et localStorage (Important !)

Le client `keycloak-js` garde en cache des informations de configuration. Si vous avez déjà testé avec une autre URL, il faut nettoyer :

1. **Ouvrir DevTools** (F12)
2. **Application** (ou **Storage**)
3. **Local Storage** > `http://localhost:5173` > **Clear**
4. **Session Storage** > `http://localhost:5173` > **Clear**
5. **Cookies** > Supprimer tous les cookies de :
   - `localhost:5173`
   - `localhost:8083`
6. **Fermer tous les onglets** de ces domaines
7. **Redémarrer le serveur dev** : `bun run dev`
8. **Ouvrir en navigation privée** pour tester proprement

### Vérifier la console navigateur

Ouvrir les DevTools (F12) et regarder :
- **Console** : erreurs JavaScript Keycloak
- **Network** : requêtes vers Keycloak et codes de réponse
- **Application** > Local Storage : vérifier que le token est stocké

### Vérifier les logs Keycloak

```bash
docker logs keycloak
```

Chercher des erreurs de type "invalid redirect_uri".

### Nettoyer le cache

1. Supprimer le Local Storage : DevTools > Application > Local Storage > Clear
2. Supprimer les cookies Keycloak
3. Recharger la page (Ctrl+Shift+R)

## Configuration avancée

### Activer le SSO silencieux (production)

Si vous voulez activer le SSO silencieux en production :

1. Dans Keycloak, configurer les **Content Security Policy Headers** du realm
2. Dans `auth-context.tsx`, remplacer :
   ```typescript
   checkLoginIframe: false,
   ```
   par :
   ```typescript
   silentCheckSsoRedirectUri: window.location.origin + "/silent-check-sso.html",
   checkLoginIframe: true,
   ```

3. S'assurer que `public/silent-check-sso.html` est accessible

## Erreurs courantes

### "Invalid redirect_uri"

➜ Vérifier que l'URL exacte est dans **Valid Redirect URIs** de Keycloak

### "CORS error"

➜ Vérifier que **Web Origins** contient `http://localhost:5173`

### "We are sorry... Page not found"



## Configuration Keycloak pour la production

Pour que l'application fonctionne en production sur `https://app.infovergne.com/vibe-genealogy/`, configurez le client Keycloak `vibe-genealogy-front` dans le realm `infovergne-prod` :

### Settings

```
Root URL: https://app.infovergne.com/vibe-genealogy/

Valid Redirect URIs:
- https://app.infovergne.com/vibe-genealogy/*
- http://localhost:5173/*  (pour le dev local pointant vers la prod)

Valid Post Logout Redirect URIs:
- https://app.infovergne.com/vibe-genealogy/*
- http://localhost:5173/*  (pour le dev local pointant vers la prod)

Web Origins:
- https://app.infovergne.com
- http://localhost:5173  (pour le dev local pointant vers la prod)
```

### Notes importantes

1. **Base Path** : L'application est déployée sur `/vibe-genealogy/`, pas à la racine
2. **Logout** : Le `redirectUri` après déconnexion pointe vers `https://app.infovergne.com/vibe-genealogy/`
3. **Dev Local → Prod** : Si vous développez localement en pointant vers la prod (via `.env.local`), ajoutez `http://localhost:5173/*` dans les URIs
➜ Vérifier que le **realm** existe et que son nom est correct dans `.env.local`

### Token non stocké dans localStorage

➜ Vérifier que l'authentification a réussi en regardant les logs console

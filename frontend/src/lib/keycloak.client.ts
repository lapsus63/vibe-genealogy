import Keycloak from 'keycloak-js'

const AUTH_URL = import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8083'
const REALM = import.meta.env.VITE_KEYCLOAK_REALM ?? 'default'
const CLIENT_ID = import.meta.env.VITE_KEYCLOAK_CLIENTID ?? 'vibe-genealogy-front'

let instance: ReturnType<typeof Keycloak> | null = null

export function getKeycloak() {
  if (instance) return instance
  instance = new Keycloak({ url: AUTH_URL, realm: REALM, clientId: CLIENT_ID } as any)
  return instance
}

export default getKeycloak

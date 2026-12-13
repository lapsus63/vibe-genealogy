import type { GeoPoint } from "./types";

export interface GeocodingResult {
  geo?: GeoPoint;
  geoFailureReason?: string;
}

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const MIN_REQUEST_INTERVAL_MS = 1_000;
const REQUEST_TIMEOUT_MS = 8_000;
const resultCache = new Map<string, GeocodingResult>();
let lastRequestAt = 0;
let requestQueue = Promise.resolve();

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function lookupPlace(place: string): Promise<GeocodingResult> {
  const cacheKey = place.toLocaleLowerCase();
  const cached = resultCache.get(cacheKey);
  if (cached) return cached;

  const lookup = async (): Promise<GeocodingResult> => {
    const wait = Math.max(0, lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now());
    if (wait > 0) await delay(wait);
    lastRequestAt = Date.now();

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const url = new URL(NOMINATIM_URL);
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("limit", "1");
      url.searchParams.set("q", place);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        referrerPolicy: "strict-origin-when-cross-origin",
      });
      if (response.status === 429) {
        return { geoFailureReason: "Le service de géolocalisation limite temporairement les recherches. Réessayez plus tard." };
      }
      if (!response.ok) {
        return { geoFailureReason: `Le service de géolocalisation a renvoyé une erreur (HTTP ${response.status}).` };
      }

      const results: unknown = await response.json();
      if (!Array.isArray(results)) {
        return { geoFailureReason: "Le service de géolocalisation a renvoyé une réponse invalide." };
      }
      if (results.length === 0) {
        const result = { geoFailureReason: "Aucun résultat trouvé. Précisez la commune et le pays dans le lieu saisi." };
        resultCache.set(cacheKey, result);
        return result;
      }

      const first = results[0] as { lat?: unknown; lon?: unknown };
      const lat = typeof first?.lat === "string" ? Number(first.lat) : Number.NaN;
      const lng = typeof first?.lon === "string" ? Number(first.lon) : Number.NaN;
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        return { geoFailureReason: "Le service de géolocalisation a renvoyé des coordonnées invalides." };
      }

      const result = { geo: { lat, lng } };
      resultCache.set(cacheKey, result);
      return result;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return { geoFailureReason: "Le service de géolocalisation n'a pas répondu dans le délai imparti." };
      }
      return { geoFailureReason: "Impossible de contacter le service de géolocalisation. Vérifiez votre connexion et réessayez." };
    } finally {
      clearTimeout(timeout);
    }
  };

  const result = requestQueue.then(lookup, lookup);
  requestQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function geocodePlace(place: string): Promise<GeocodingResult> {
  const normalizedPlace = place.trim();
  if (!normalizedPlace) {
    return Promise.resolve({ geoFailureReason: "Le lieu est vide; aucune recherche de géolocalisation n'a été effectuée." });
  }
  return lookupPlace(normalizedPlace);
}

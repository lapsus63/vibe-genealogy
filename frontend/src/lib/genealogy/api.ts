// Thin API client for the Spring Boot backend, with mock fallback so the preview stays interactive even when the Java server is offline.

import type { ExpandParams, PersonDetail, TreeGraph } from "./types";
import { mockExpand, mockPerson, mockGraph } from "./mock-data";

const getApiBaseUrl = (): string => {
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (envUrl !== undefined && envUrl !== "") {
    return envUrl.replace(/\/$/, "");
  }
  if (import.meta.env.PROD) {
    return import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  }
  return "";
};

const BASE_URL = getApiBaseUrl();

const STORAGE_KEY = "vibe-genealogy-auth";
const TREE_ID_STORAGE_KEY = "vibe-genealogy-tree-id";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const session = window.localStorage.getItem(STORAGE_KEY);
    if (!session) return null;
    const parsed = JSON.parse(session);
    return parsed?.token ?? null;
  } catch {
    return null;
  }
}

export function getActiveTreeId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TREE_ID_STORAGE_KEY);
}

export function setActiveTreeId(treeId: string | null): void {
  if (typeof window === "undefined") return;
  if (!treeId) {
    window.localStorage.removeItem(TREE_ID_STORAGE_KEY);
  } else {
    window.localStorage.setItem(TREE_ID_STORAGE_KEY, treeId);
  }
}

function authHeaders(extra?: HeadersInit): HeadersInit {
  const token = getToken();
  const treeId = getActiveTreeId();
  return {
    ...(token ? { authorization: `Bearer ${token}` } : {}),
    ...(treeId ? { "X-Tree-Id": treeId } : {}),
    ...(extra ?? {}),
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!BASE_URL) throw new Error("NO_BACKEND");
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...authHeaders(init?.headers),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export interface AuthUser {
  username: string;
  role: "ADMIN" | "EDITOR" | "VIEWER";
}

export interface TreeSummary {
  id: string;
  slug: string;
  name: string;
  owner: string;
  defaultPersonId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export async function fetchTrees(): Promise<TreeSummary[]> {
  if (!BASE_URL) return [];
  return request<TreeSummary[]>("/api/trees");
}

export async function createTree(slug: string, name: string): Promise<TreeSummary> {
  if (!BASE_URL) throw new Error("Backend requis");
  return request<TreeSummary>("/api/trees", {
    method: "POST",
    body: JSON.stringify({ slug, name }),
  });
}

export async function fetchExpand(params: ExpandParams): Promise<TreeGraph> {
  if (!BASE_URL) return mockExpand(params.rootId, params.ascendants, params.descendants, params.mode);
  const q = new URLSearchParams({
    rootId: params.rootId,
    ascendants: String(params.ascendants),
    descendants: String(params.descendants),
    mode: params.mode,
  });
  return request<TreeGraph>(`/api/tree/expand?${q.toString()}`);
}

export async function fetchTreeRoot(): Promise<TreeGraph> {
  if (!BASE_URL) return mockGraph;
  return request<TreeGraph>("/api/tree");
}

export async function fetchPerson(id: string): Promise<PersonDetail> {
  if (!BASE_URL) {
    const p = mockPerson(id);
    if (!p) throw new Error("Personne introuvable");
    return p;
  }
  const person = await request<PersonDetail>(`/api/persons/${encodeURIComponent(id)}`);
  if (person && person.media) {
    person.media = person.media.map((m) => ({
      ...m,
      url: m.url.startsWith("/api/") ? `${BASE_URL}${m.url}` : m.url,
    }));
  }
  return person;
}

export interface AdvancedSearchQuery {
  q?: string;
  place?: string;
  yearFrom?: number;
  yearTo?: number;
}

function personMatches(p: PersonDetail, f: AdvancedSearchQuery): boolean {
  const q = (f.q ?? "").trim().toLowerCase();
  if (q) {
    const hay = [
      p.firstName,
      p.lastName,
      p.biography,
      p.occupation,
      p.birthPlace,
      p.deathPlace,
      ...(p.events?.map((e) => `${e.place ?? ""} ${e.description ?? ""}`) ?? []),
    ]
      .join(" ")
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }
  const place = (f.place ?? "").trim().toLowerCase();
  if (place) {
    const places = [p.birthPlace, p.deathPlace, ...(p.events?.map((e) => e.place) ?? [])]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!places.includes(place)) return false;
  }
  const parseYear = (s?: string) => {
    if (!s) return null;
    const m = s.match(/\d{4}/);
    return m ? parseInt(m[0], 10) : null;
  };
  const by = parseYear(p.birth);
  const dy = parseYear(p.death);
  if (f.yearFrom != null) {
    if ((by ?? Infinity) < f.yearFrom && (dy ?? -Infinity) < f.yearFrom) return false;
  }
  if (f.yearTo != null) {
    if ((by ?? Infinity) > f.yearTo) return false;
  }
  return true;
}

export async function searchPersonsAdvanced(f: AdvancedSearchQuery): Promise<PersonDetail[]> {
  if (!BASE_URL) {
    return mockGraph.nodes.map((p) => mockPerson(p.id)!).filter((p) => p && personMatches(p, f));
  }
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.place) params.set("place", f.place);
  if (f.yearFrom != null) params.set("yearFrom", String(f.yearFrom));
  if (f.yearTo != null) params.set("yearTo", String(f.yearTo));
  return request<PersonDetail[]>(`/api/search?${params.toString()}`);
}

export async function searchPersons(query: string): Promise<PersonDetail[]> {
  return searchPersonsAdvanced({ q: query });
}

export async function fetchAllPersons(): Promise<PersonDetail[]> {
  if (!BASE_URL) return mockGraph.nodes.map((p) => mockPerson(p.id)!).filter(Boolean);
  return request<PersonDetail[]>(`/api/persons`);
}

export async function importFile(file: File): Promise<{ imported: number }> {
  if (!BASE_URL) throw new Error("Backend requis pour l'import — définissez VITE_API_BASE_URL");
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${BASE_URL}/api/import`, {
    method: "POST",
    body: fd,
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Import échoué: HTTP ${res.status}`);
  return (await res.json()) as { imported: number };
}

export type ExportFormat = "gedcom" | "gefx" | "json" | "yml";

export async function exportFile(format: ExportFormat): Promise<void> {
  if (!BASE_URL) throw new Error("Backend requis pour l'export — définissez VITE_API_BASE_URL");
  const res = await fetch(`${BASE_URL}/api/export?format=${format}`, {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Export échoué: HTTP ${res.status}`);
  const blob = await res.blob();
  const ext = format === "gedcom" ? "ged" : format;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `family-tree.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface ReloadResult {
  treeId: string;
  persons: number;
  unions: number;
}

export async function reloadTree(): Promise<ReloadResult> {
  if (!BASE_URL) throw new Error("Backend requis pour le rechargement — définissez VITE_API_BASE_URL");
  return request<ReloadResult>("/api/trees/reload", {
    method: "POST",
  });
}

export const isDemoMode = () => !BASE_URL;

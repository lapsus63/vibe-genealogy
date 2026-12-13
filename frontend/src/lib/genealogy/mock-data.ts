import type { PersonDetail, PersonEvent, PersonLocationEventInput, PersonSummary, Source, TreeEdge, TreeGraph } from "./types";

// Small sample family used when the backend is unreachable.
// Deterministic IDs so URLs remain stable across reloads.
// Includes siblings, uncles/aunts and cousins on both sides.

const people: PersonSummary[] = [
  // Génération -2 (arrière-grands-parents côté paternel)
  { id: "I1", firstName: "Jean", lastName: "Dupont", sex: "M", birth: "1920", death: "1995" },
  { id: "I2", firstName: "Marie", lastName: "Martin", sex: "F", birth: "1922", death: "2001" },
  // Génération -2 (arrière-grands-parents côté maternel)
  { id: "I9", firstName: "Antoine", lastName: "Martin", sex: "M", birth: "1895", death: "1970" },
  { id: "I10", firstName: "Louise", lastName: "Roux", sex: "F", birth: "1898", death: "1978" },

  // Génération -1 (grands-parents et grands-oncles/tantes)
  { id: "I3", firstName: "Pierre", lastName: "Dupont", sex: "M", birth: "1945", death: "2020" },
  { id: "I4", firstName: "Sylvie", lastName: "Bernard", sex: "F", birth: "1948" },
  { id: "I20", firstName: "Claire", lastName: "Dupont", sex: "F", birth: "1947" }, // sœur de I3
  { id: "I21", firstName: "Marc", lastName: "Lefèvre", sex: "M", birth: "1944" }, // époux de I20

  // Génération 0 (parents et oncles/tantes)
  { id: "I5", firstName: "Luc", lastName: "Dupont", sex: "M", birth: "1972" },
  { id: "I6", firstName: "Emma", lastName: "Petit", sex: "F", birth: "1974" },
  { id: "I22", firstName: "Sophie", lastName: "Dupont", sex: "F", birth: "1975" }, // sœur de I5
  { id: "I23", firstName: "David", lastName: "Moreau", sex: "M", birth: "1973" }, // époux de I22
  { id: "I24", firstName: "Nicolas", lastName: "Lefèvre", sex: "M", birth: "1970" }, // cousin de I5 (fils de I20+I21)
  { id: "I25", firstName: "Julie", lastName: "Garnier", sex: "F", birth: "1972" }, // épouse de I24

  // Génération 1 (I5 + cousins de I7/I8)
  { id: "I7", firstName: "Léa", lastName: "Dupont", sex: "F", birth: "2001" },
  { id: "I8", firstName: "Hugo", lastName: "Dupont", sex: "M", birth: "2004" },
  { id: "I26", firstName: "Chloé", lastName: "Moreau", sex: "F", birth: "2003" }, // cousine germaine (fille de I22)
  { id: "I27", firstName: "Tom", lastName: "Moreau", sex: "M", birth: "2006" }, // cousin germain
  { id: "I28", firstName: "Manon", lastName: "Lefèvre", sex: "F", birth: "2000" }, // cousine issue de germain (fille de I24)
  { id: "I29", firstName: "Paul", lastName: "Lefèvre", sex: "M", birth: "2002" }, // cousin issu de germain
];

const edges: TreeEdge[] = [
  // Unions
  { id: "u1", type: "SPOUSE", source: "I1", target: "I2", unionId: "F1" },
  { id: "u2", type: "SPOUSE", source: "I3", target: "I4", unionId: "F2" },
  { id: "u3", type: "SPOUSE", source: "I5", target: "I6", unionId: "F3" },
  { id: "u4", type: "SPOUSE", source: "I9", target: "I10", unionId: "F4" },
  { id: "u5", type: "SPOUSE", source: "I20", target: "I21", unionId: "F5" }, // tante de I5
  { id: "u6", type: "SPOUSE", source: "I22", target: "I23", unionId: "F6" }, // sœur de I5
  { id: "u7", type: "SPOUSE", source: "I24", target: "I25", unionId: "F7" }, // cousin de I5

  // Filiations
  // I1+I2 -> I3, I20
  { id: "p1", type: "PARENT_CHILD", source: "I1", target: "I3" },
  { id: "p2", type: "PARENT_CHILD", source: "I2", target: "I3" },
  { id: "p1b", type: "PARENT_CHILD", source: "I1", target: "I20" },
  { id: "p2b", type: "PARENT_CHILD", source: "I2", target: "I20" },
  // I9+I10 -> I2
  { id: "p9", type: "PARENT_CHILD", source: "I9", target: "I2" },
  { id: "p10", type: "PARENT_CHILD", source: "I10", target: "I2" },
  // I3+I4 -> I5, I22
  { id: "p3", type: "PARENT_CHILD", source: "I3", target: "I5" },
  { id: "p4", type: "PARENT_CHILD", source: "I4", target: "I5" },
  { id: "p3b", type: "PARENT_CHILD", source: "I3", target: "I22" },
  { id: "p4b", type: "PARENT_CHILD", source: "I4", target: "I22" },
  // I20+I21 -> I24
  { id: "p20", type: "PARENT_CHILD", source: "I20", target: "I24" },
  { id: "p21", type: "PARENT_CHILD", source: "I21", target: "I24" },
  // I5+I6 -> I7, I8
  { id: "p5", type: "PARENT_CHILD", source: "I5", target: "I7" },
  { id: "p6", type: "PARENT_CHILD", source: "I6", target: "I7" },
  { id: "p7", type: "PARENT_CHILD", source: "I5", target: "I8" },
  { id: "p8", type: "PARENT_CHILD", source: "I6", target: "I8" },
  // I22+I23 -> I26, I27
  { id: "p22", type: "PARENT_CHILD", source: "I22", target: "I26" },
  { id: "p23", type: "PARENT_CHILD", source: "I23", target: "I26" },
  { id: "p24", type: "PARENT_CHILD", source: "I22", target: "I27" },
  { id: "p25", type: "PARENT_CHILD", source: "I23", target: "I27" },
  // I24+I25 -> I28, I29
  { id: "p26", type: "PARENT_CHILD", source: "I24", target: "I28" },
  { id: "p27", type: "PARENT_CHILD", source: "I25", target: "I28" },
  { id: "p28", type: "PARENT_CHILD", source: "I24", target: "I29" },
  { id: "p29", type: "PARENT_CHILD", source: "I25", target: "I29" },
];

export const mockGraph: TreeGraph = {
  rootId: "I5",
  nodes: people,
  edges,
};

function neighbors(id: string): { parents: string[]; children: string[]; spouses: string[] } {
  const parents = edges.filter((e) => e.type === "PARENT_CHILD" && e.target === id).map((e) => e.source);
  const children = edges.filter((e) => e.type === "PARENT_CHILD" && e.source === id).map((e) => e.target);
  const spouses = edges.filter((e) => e.type === "SPOUSE" && (e.source === id || e.target === id)).map((e) => (e.source === id ? e.target : e.source));
  return { parents, children, spouses };
}

const SOURCES: Source[] = [
  { id: "src1", title: "Registre d'état civil de Lyon", author: "Mairie de Lyon", repository: "Archives départementales du Rhône", url: "https://archives.rhone.fr" },
  { id: "src2", title: "Recensement de 1946", author: "INSEE", repository: "Archives nationales" },
  { id: "src3", title: "Lettres de famille (1940-1945)", author: "Fonds privé Dupont", repository: "Collection personnelle" },
  { id: "src4", title: "Témoignage oral de Sylvie Bernard", author: "Enregistrement 2018" },
];

const CITATIONS_BY_PERSON: Record<string, { citations: import("./types").Citation[] }> = {
  I1: {
    citations: [
      { id: "c1", sourceId: "src1", page: "f°42", note: "Acte de naissance n°128 du 15 mars 1920", scanUrl: "https://picsum.photos/seed/scan-i1-birth/800/600" },
      { id: "c2", sourceId: "src3", note: "Lettre à sa femme datée du 12 juin 1943", scanUrl: "https://picsum.photos/seed/scan-i1-letter/800/600" },
    ],
  },
  I3: {
    citations: [
      { id: "c3", sourceId: "src1", page: "f°17", note: "Acte de naissance de Pierre", scanUrl: "https://picsum.photos/seed/scan-i3-birth/800/600" },
      { id: "c4", sourceId: "src2", note: "Recensé au 12 rue de la République, Lyon" },
    ],
  },
  I5: {
    citations: [{ id: "c5", sourceId: "src4", note: "Sa mère raconte sa naissance à Villeurbanne", scanUrl: "https://picsum.photos/seed/scan-i5-audio/800/600" }],
  },
};

const MEDIA_BY_PERSON: Record<string, import("./types").MediaAsset[]> = {
  I1: [
    { id: "m1", url: "https://picsum.photos/seed/i1a/600/600", kind: "photo", date: "1945-06-01", caption: "Portrait en uniforme" },
    { id: "m2", url: "https://picsum.photos/seed/i1b/600/600", kind: "photo", date: "1970-08-15", caption: "Vacances en Bretagne" },
    { id: "m3", url: "https://cdn.pixabay.com/download/audio/2022/03/15/audio_2b0aecaa88.mp3", kind: "audio", date: "2018-01-01", caption: "Témoignage enregistré" },
  ],
  I3: [
    { id: "m4", url: "https://picsum.photos/seed/i3/600/600", kind: "photo", date: "1960-05-10", caption: "Communion" },
    { id: "m5", url: "https://www.w3schools.com/html/mov_bbb.mp4", kind: "video", date: "1995-12-24", caption: "Noël en famille" },
  ],
  I5: [{ id: "m6", url: "https://picsum.photos/seed/i5/600/600", kind: "photo", date: "1985-09-01", caption: "Rentrée des classes" }],
};

const MIGRATIONS_BY_PERSON: Record<string, import("./types").PersonEvent[]> = {
  I1: [
    { id: "mig-i1-a", type: "CUSTOM", date: "1920-03-15", place: "Lyon, France", geo: { lat: 45.764, lng: 4.8357 }, description: "Naissance" },
    { id: "mig-i1-b", type: "MIGRATION", date: "1940-06-01", place: "Marseille, France", geo: { lat: 43.2965, lng: 5.3698 }, description: "Mobilisation" },
    { id: "mig-i1-c", type: "MIGRATION", date: "1948-04-10", place: "Paris, France", geo: { lat: 48.8566, lng: 2.3522 }, description: "Installation professionnelle" },
    { id: "mig-i1-d", type: "CUSTOM", date: "1995-11-22", place: "Nice, France", geo: { lat: 43.7102, lng: 7.262 }, description: "Décès" },
    { id: "occupation-i1", type: "OCCUPATION", description: "Instituteur" },
  ],
  I3: [
    { id: "mig-i3-a", type: "RESIDENCE", date: "1945-07-02", place: "Lyon, France", geo: { lat: 45.764, lng: 4.8357 } },
    { id: "mig-i3-b", type: "MIGRATION", date: "1968-05-01", place: "Grenoble, France", geo: { lat: 45.1885, lng: 5.7245 }, description: "Études" },
    { id: "mig-i3-c", type: "RESIDENCE", date: "1975-09-15", place: "Villeurbanne, France", geo: { lat: 45.7712, lng: 4.8902 } },
    { id: "occupation-i3", type: "OCCUPATION", description: "Ingénieur" },
  ],
  I5: [
    { id: "mig-i5-a", type: "RESIDENCE", date: "1972-04-01", place: "Villeurbanne, France", geo: { lat: 45.7712, lng: 4.8902 } },
    { id: "mig-i5-b", type: "MIGRATION", date: "1998-06-10", place: "Montréal, Canada", geo: { lat: 45.5017, lng: -73.5673 }, description: "Expatriation" },
    { id: "mig-i5-c", type: "MIGRATION", date: "2010-01-20", place: "Paris, France", geo: { lat: 48.8566, lng: 2.3522 }, description: "Retour en France" },
    { id: "occupation-i5", type: "OCCUPATION", description: "Développeur" },
  ],
};

export function createMockLocationEvent(personId: string, input: PersonLocationEventInput): PersonEvent {
  if (!people.some((person) => person.id === personId)) throw new Error("Personne introuvable");
  const event: PersonEvent = {
    id: `location-${personId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type: input.type,
    date: input.date || undefined,
    place: input.place,
    geo: input.geo,
    geoFailureReason: input.geoFailureReason,
    description: input.description || undefined,
  };
  (MIGRATIONS_BY_PERSON[personId] ??= []).push(event);
  return event;
}

export function updateMockLocationEvent(personId: string, eventId: string, input: PersonLocationEventInput): PersonEvent {
  const events = MIGRATIONS_BY_PERSON[personId];
  const index = events?.findIndex((event) => event.id === eventId && (event.type === "RESIDENCE" || event.type === "MIGRATION" || event.type === "OCCUPATION")) ?? -1;
  if (index < 0) throw new Error("Évènement introuvable");
  const event: PersonEvent = {
    ...events![index],
    type: input.type,
    date: input.date || undefined,
    place: input.place,
    geo: input.geo,
    geoFailureReason: input.geoFailureReason,
    description: input.description || undefined,
  };
  events![index] = event;
  return event;
}

export function deleteMockLocationEvent(personId: string, eventId: string): void {
  const events = MIGRATIONS_BY_PERSON[personId];
  const index = events?.findIndex((event) => event.id === eventId && (event.type === "RESIDENCE" || event.type === "MIGRATION" || event.type === "OCCUPATION")) ?? -1;
  if (index < 0) throw new Error("Évènement introuvable");
  events!.splice(index, 1);
}

const BIOS: Record<string, string> = {
  I1: "Jean Dupont, ouvrier lyonnais mobilisé en 1940. Il tient une correspondance nourrie avec sa femme durant la guerre. Après-guerre, il s'installe à Paris où il travaille comme contremaître.",
  I3: "Pierre Dupont, ingénieur des Arts et Métiers, spécialiste des turbines hydrauliques. Marié à Sylvie Bernard en 1970, il élève ses enfants entre Grenoble et Villeurbanne.",
  I5: "Luc Dupont, développeur logiciel, expatrié au Canada de 1998 à 2010 avant de revenir à Paris. Passionné de généalogie, il est à l'origine de ce projet familial.",
};

export function mockPerson(id: string): PersonDetail | null {
  const p = people.find((x) => x.id === id);
  if (!p) return null;
  const { parents, children, spouses } = neighbors(id);
  const migrations = MIGRATIONS_BY_PERSON[id] ?? [];
  const citations = CITATIONS_BY_PERSON[id]?.citations ?? [];
  const sources = [...SOURCES];
  const media = MEDIA_BY_PERSON[id] ?? [];
  const birthEvt = migrations.find((e) => e.description === "Naissance") ?? migrations[0];
  const deathEvt = migrations.find((e) => e.description === "Décès");
  return {
    ...p,
    photoUrl: p.photoUrl ?? media.find((item) => item.kind === "photo")?.url,
    birthPlace: birthEvt?.place,
    birthGeo: birthEvt?.geo,
    deathPlace: deathEvt?.place,
    deathGeo: deathEvt?.geo,
    occupation: id === "I3" ? "Ingénieur" : id === "I5" ? "Développeur" : "Instituteur",
    biography: BIOS[id] ?? "Aucune biographie détaillée disponible pour cette personne.",
    events: [
      p.birth ? { id: `e-${id}-b`, type: "BIRTH" as const, date: p.birth, place: birthEvt?.place, geo: birthEvt?.geo, citationIds: citations.slice(0, 1).map((c) => c.id) } : null,
      p.death ? { id: `e-${id}-d`, type: "DEATH" as const, date: p.death, place: deathEvt?.place, geo: deathEvt?.geo } : null,
      ...migrations.filter((m) => m.description && m.description !== "Naissance" && m.description !== "Décès"),
    ].filter(Boolean) as PersonDetail["events"],
    media,
    citations,
    sources,
    parents,
    spouses,
    children,
  };
}

export function mockExpand(rootId: string, asc: number, desc: number, mode: "PEDIGREE" | "DESCENDANTS" | "MIXED" = "MIXED"): TreeGraph {
  const effAsc = mode === "DESCENDANTS" ? 0 : asc;
  const effDesc = mode === "PEDIGREE" ? 0 : desc;
  const keep = new Set<string>([rootId]);
  const ancestors = new Set<string>();
  const walkUp = (id: string, depth: number) => {
    if (depth <= 0) return;
    for (const p of neighbors(id).parents) {
      keep.add(p);
      ancestors.add(p);
      walkUp(p, depth - 1);
    }
  };
  const walkDown = (id: string, depth: number) => {
    if (depth <= 0) return;
    for (const c of neighbors(id).children) {
      keep.add(c);
      walkDown(c, depth - 1);
    }
  };
  walkUp(rootId, effAsc);
  walkDown(rootId, effDesc);

  // Siblings of root + cousins from ancestors: walk down from each ancestor
  // using the remaining descendant budget (distance from root).
  if (effDesc > 0) {
    // Root's siblings: from each parent, walkDown with effDesc levels.
    for (const p of neighbors(rootId).parents) {
      if (!keep.has(p)) continue;
      for (const c of neighbors(p).children) {
        if (c === rootId || keep.has(c)) continue;
        keep.add(c);
        walkDown(c, Math.max(0, effDesc - 1));
      }
    }
    // Higher ancestors: cousins-level branches, budget shrinks with distance.
    // distanceFromRoot(ancestor) = 1..effAsc. Budget = effDesc - distance + 1? No —
    // we want cousins at same generation as root's descendants. Simpler: for
    // each ancestor at distance d, allow walkDown of depth d (siblings, cousins,
    // etc. up to root's generation), not beyond.
    const distance = new Map<string, number>();
    const queue: Array<[string, number]> = [[rootId, 0]];
    while (queue.length) {
      const [id, d] = queue.shift()!;
      if (distance.has(id)) continue;
      distance.set(id, d);
      if (d < effAsc) {
        for (const p of neighbors(id).parents) queue.push([p, d + 1]);
      }
    }
    for (const [a, d] of distance) {
      if (d === 0) continue;
      for (const c of neighbors(a).children) {
        if (keep.has(c)) continue;
        keep.add(c);
        walkDown(c, Math.max(0, d - 1));
      }
    }
  }

  // Include spouses of kept people (last, so spouses don't seed further walks).
  for (const id of Array.from(keep)) {
    for (const s of neighbors(id).spouses) keep.add(s);
  }

  return {
    rootId,
    nodes: people.filter((p) => keep.has(p.id)),
    edges: edges.filter((e) => keep.has(e.source) && keep.has(e.target)),
  };
}

export interface UpdatePersonInput {
  firstName?: string;
  otherFirstNames?: string;
  lastName?: string;
  sex?: "M" | "F" | "U";
  occupation?: string;
  biography?: string;
  birth?: string;
  birthPlace?: string;
  birthGeo?: import("./types").GeoPoint;
  birthGeoFailureReason?: string;
  death?: string;
  deathPlace?: string;
  deathGeo?: import("./types").GeoPoint;
  deathGeoFailureReason?: string;
}

export function updateMockPerson(id: string, input: UpdatePersonInput): PersonDetail {
  const idx = people.findIndex((p) => p.id === id);
  if (idx < 0) throw new Error("Personne introuvable");

  const existing = people[idx];
  if (input.firstName !== undefined) existing.firstName = input.firstName;
  if (input.otherFirstNames !== undefined) existing.otherFirstNames = input.otherFirstNames;
  if (input.lastName !== undefined) existing.lastName = input.lastName;
  if (input.sex !== undefined) existing.sex = input.sex;
  if (input.birth !== undefined) existing.birth = input.birth;
  if (input.death !== undefined) existing.death = input.death;

  if (input.biography !== undefined) BIOS[id] = input.biography;

  if (!MIGRATIONS_BY_PERSON[id]) MIGRATIONS_BY_PERSON[id] = [];
  const migrations = MIGRATIONS_BY_PERSON[id];

  if (input.birthPlace !== undefined) {
    let bEvt = migrations.find((e) => e.description === "Naissance");
    if (!bEvt && input.birthPlace) {
      bEvt = {
        id: `mig-${id}-b`,
        type: "CUSTOM",
        date: input.birth,
        place: input.birthPlace,
        geo: input.birthGeo,
        geoFailureReason: input.birthGeoFailureReason,
        description: "Naissance",
      };
      migrations.unshift(bEvt);
    } else if (bEvt) {
      const placeUnchanged = bEvt.place?.trim() === input.birthPlace.trim();
      bEvt.place = input.birthPlace;
      if (input.birth) bEvt.date = input.birth;
      if (input.birthGeo !== undefined) bEvt.geo = input.birthGeo;
      else if (!placeUnchanged) bEvt.geo = undefined;
      if (input.birthGeoFailureReason !== undefined) bEvt.geoFailureReason = input.birthGeoFailureReason;
      else if (!placeUnchanged) bEvt.geoFailureReason = undefined;
    }
  }

  if (input.deathPlace !== undefined) {
    let dEvt = migrations.find((e) => e.description === "Décès");
    if (!dEvt && input.deathPlace) {
      dEvt = {
        id: `mig-${id}-d`,
        type: "CUSTOM",
        date: input.death,
        place: input.deathPlace,
        geo: input.deathGeo,
        geoFailureReason: input.deathGeoFailureReason,
        description: "Décès",
      };
      migrations.push(dEvt);
    } else if (dEvt) {
      const placeUnchanged = dEvt.place?.trim() === input.deathPlace.trim();
      dEvt.place = input.deathPlace;
      if (input.death) dEvt.date = input.death;
      if (input.deathGeo !== undefined) dEvt.geo = input.deathGeo;
      else if (!placeUnchanged) dEvt.geo = undefined;
      if (input.deathGeoFailureReason !== undefined) dEvt.geoFailureReason = input.deathGeoFailureReason;
      else if (!placeUnchanged) dEvt.geoFailureReason = undefined;
    }
  }

  return mockPerson(id)!;
}

export function uploadMockMedia(id: string, file: File): Promise<import("./types").MediaAsset> {
  const objUrl = URL.createObjectURL(file);
  const kind = file.type.startsWith("image/") ? "photo" : file.type.startsWith("audio/") ? "audio" : file.type.startsWith("video/") ? "video" : "document";

  const newMedia: import("./types").MediaAsset = {
    id: `m-mock-${Date.now()}`,
    url: objUrl,
    kind,
    caption: file.name,
    date: new Date().toISOString().split("T")[0],
  };

  if (!MEDIA_BY_PERSON[id]) MEDIA_BY_PERSON[id] = [];
  MEDIA_BY_PERSON[id].unshift(newMedia);

  if (kind === "photo") {
    const p = people.find((x) => x.id === id);
    if (p) p.photoUrl = objUrl;
  }

  return Promise.resolve(newMedia);
}

export function selectMockProfilePhoto(personId: string, mediaId: string): void {
  const photo = MEDIA_BY_PERSON[personId]?.find((media) => media.id === mediaId && media.kind === "photo");
  if (!photo) throw new Error("La photo sélectionnée est introuvable");
  const person = people.find((candidate) => candidate.id === personId);
  if (!person) throw new Error("Personne introuvable");
  person.photoUrl = photo.url;
}

let nextMockPersonId = 100;

export function createMockPerson(firstName: string, lastName: string, sex: "M" | "F" | "U"): PersonDetail {
  let newId = `I${nextMockPersonId++}`;
  while (people.some((person) => person.id === newId)) newId = `I${nextMockPersonId++}`;
  const p: PersonSummary = { id: newId, firstName, lastName, sex };
  people.push(p);
  if (!mockGraph.rootId) mockGraph.rootId = newId;
  return mockPerson(newId)!;
}

export function deleteMockPerson(id: string): Promise<void> {
  return deleteMockPersons([id]);
}

export function deleteMockPersons(ids: string[]): Promise<void> {
  const uniqueIds = [...new Set(ids)];
  const missingId = uniqueIds.find((id) => !people.some((person) => person.id === id));
  if (missingId) return Promise.reject(new Error(`Personne introuvable : ${missingId}`));

  for (const id of uniqueIds) {
    const index = people.findIndex((person) => person.id === id);
    people.splice(index, 1);
    for (let edgeIndex = edges.length - 1; edgeIndex >= 0; edgeIndex--) {
      if (edges[edgeIndex].source === id || edges[edgeIndex].target === id) edges.splice(edgeIndex, 1);
    }
    delete MEDIA_BY_PERSON[id];
    delete MIGRATIONS_BY_PERSON[id];
    delete BIOS[id];
    delete CITATIONS_BY_PERSON[id];
  }
  if (uniqueIds.includes(mockGraph.rootId)) mockGraph.rootId = people[0]?.id ?? "";
  return Promise.resolve();
}

export function addMockRelation(type: "parent" | "spouse" | "child", personId: string, targetId: string) {
  if (type === "parent") {
    edges.push({ id: `p-mock-${Date.now()}`, type: "PARENT_CHILD", source: targetId, target: personId });
  } else if (type === "child") {
    edges.push({ id: `p-mock-${Date.now()}`, type: "PARENT_CHILD", source: personId, target: targetId });
  } else if (type === "spouse") {
    edges.push({ id: `u-mock-${Date.now()}`, type: "SPOUSE", source: personId, target: targetId, unionId: `F-mock-${Date.now()}` });
  }
}

export function removeMockRelation(type: "parent" | "spouse" | "child", personId: string, targetId: string) {
  if (type === "parent") {
    const idx = edges.findIndex((e) => e.type === "PARENT_CHILD" && e.source === targetId && e.target === personId);
    if (idx >= 0) edges.splice(idx, 1);
  } else if (type === "child") {
    const idx = edges.findIndex((e) => e.type === "PARENT_CHILD" && e.source === personId && e.target === targetId);
    if (idx >= 0) edges.splice(idx, 1);
  } else if (type === "spouse") {
    const idx = edges.findIndex((e) => e.type === "SPOUSE" && ((e.source === personId && e.target === targetId) || (e.source === targetId && e.target === personId)));
    if (idx >= 0) edges.splice(idx, 1);
  }
}

export function deleteMockMedia(personId: string, mediaId: string): Promise<void> {
  const list = MEDIA_BY_PERSON[personId];
  if (list) {
    const idx = list.findIndex((m) => m.id === mediaId);
    const removed = idx >= 0 ? list[idx] : undefined;
    if (idx >= 0) list.splice(idx, 1);
    const p = people.find((x) => x.id === personId);
    if (p && removed?.url === p.photoUrl) {
      p.photoUrl = list.find((m) => m.kind === "photo")?.url;
    }
  }
  return Promise.resolve();
}

export function createMockSource(payload: Omit<import("./types").Source, "id">): Promise<import("./types").Source> {
  const src: import("./types").Source = { id: `src-mock-${Date.now()}`, ...payload };
  SOURCES.push(src);
  return Promise.resolve(src);
}

export function updateMockSource(sourceId: string, payload: Omit<import("./types").Source, "id">): Promise<import("./types").Source> {
  const idx = SOURCES.findIndex((s) => s.id === sourceId);
  if (idx < 0) return Promise.reject(new Error("Source introuvable"));
  const updated: import("./types").Source = { id: sourceId, ...payload };
  SOURCES[idx] = updated;
  return Promise.resolve(updated);
}

export function deleteMockSource(sourceId: string): Promise<void> {
  const idx = SOURCES.findIndex((s) => s.id === sourceId);
  if (idx >= 0) SOURCES.splice(idx, 1);
  for (const entry of Object.values(CITATIONS_BY_PERSON)) {
    entry.citations = entry.citations.filter((c) => c.sourceId !== sourceId);
  }
  return Promise.resolve();
}

export function addMockCitation(personId: string, payload: Omit<import("./types").Citation, "id">): Promise<import("./types").Citation> {
  if (!CITATIONS_BY_PERSON[personId]) CITATIONS_BY_PERSON[personId] = { citations: [] };
  const cit: import("./types").Citation = { id: `cit-mock-${Date.now()}`, ...payload };
  CITATIONS_BY_PERSON[personId].citations.push(cit);
  return Promise.resolve(cit);
}

export function updateMockCitation(personId: string, citationId: string, payload: Omit<import("./types").Citation, "id">): Promise<import("./types").Citation> {
  const entry = CITATIONS_BY_PERSON[personId];
  if (!entry) return Promise.reject(new Error("Citation introuvable"));
  const idx = entry.citations.findIndex((c) => c.id === citationId);
  if (idx < 0) return Promise.reject(new Error("Citation introuvable"));
  const updated: import("./types").Citation = { id: citationId, ...payload };
  entry.citations[idx] = updated;
  return Promise.resolve(updated);
}

export function deleteMockCitation(personId: string, citationId: string): Promise<void> {
  const entry = CITATIONS_BY_PERSON[personId];
  if (entry) {
    entry.citations = entry.citations.filter((c) => c.id !== citationId);
  }
  return Promise.resolve();
}

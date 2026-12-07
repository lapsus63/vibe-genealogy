import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addCitation,
  createSource,
  deleteCitation,
  deleteSource,
  updateCitation,
  updateSource,
  type CitationPayload,
  type SourcePayload,
} from "@/lib/genealogy/api";
import type { Citation, Source } from "@/lib/genealogy/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

interface PersonSourcesTabProps {
  personId: string;
  citations: Citation[];
  sources: Source[];
}

const emptySourceForm = (): SourcePayload => ({
  title: "",
  author: "",
  publication: "",
  repository: "",
  url: "",
});

const emptyCitationForm = (defaultSourceId = ""): CitationPayload => ({
  sourceId: defaultSourceId,
  page: "",
  note: "",
  scanUrl: "",
});

export function PersonSourcesTab({ personId, citations, sources }: PersonSourcesTabProps) {
  const queryClient = useQueryClient();

  const [citationFormOpen, setCitationFormOpen] = useState(false);
  const [editingCitationId, setEditingCitationId] = useState<string | null>(null);
  const [citationForm, setCitationForm] = useState<CitationPayload>(() =>
    emptyCitationForm(sources[0]?.id ?? "")
  );

  const [sourceFormOpen, setSourceFormOpen] = useState(false);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [sourceForm, setSourceForm] = useState<SourcePayload>(emptySourceForm);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["person", personId] });
  };

  const saveCitationMut = useMutation({
    mutationFn: () =>
      editingCitationId
        ? updateCitation(personId, editingCitationId, citationForm)
        : addCitation(personId, citationForm),
    onSuccess: () => {
      toast.success(editingCitationId ? "Citation mise à jour" : "Citation ajoutée");
      setCitationFormOpen(false);
      setEditingCitationId(null);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message || "Erreur lors de l'enregistrement"),
  });

  const deleteCitationMut = useMutation({
    mutationFn: (citationId: string) => deleteCitation(personId, citationId),
    onSuccess: () => {
      toast.success("Citation supprimée");
      refresh();
    },
    onError: (err: Error) => toast.error(err.message || "Suppression impossible"),
  });

  const saveSourceMut = useMutation({
    mutationFn: () =>
      editingSourceId
        ? updateSource(editingSourceId, sourceForm)
        : createSource(sourceForm),
    onSuccess: (saved) => {
      toast.success(editingSourceId ? "Source mise à jour" : "Source créée");
      setSourceFormOpen(false);
      setEditingSourceId(null);
      if (!editingSourceId && citationFormOpen && !citationForm.sourceId) {
        setCitationForm((prev) => ({ ...prev, sourceId: saved.id }));
      }
      refresh();
    },
    onError: (err: Error) => toast.error(err.message || "Erreur lors de l'enregistrement"),
  });

  const deleteSourceMut = useMutation({
    mutationFn: (sourceId: string) => deleteSource(sourceId),
    onSuccess: () => {
      toast.success("Source supprimée");
      refresh();
    },
    onError: (err: Error) => toast.error(err.message || "Suppression impossible"),
  });

  const openNewCitation = () => {
    setEditingCitationId(null);
    setCitationForm(emptyCitationForm(sources[0]?.id ?? ""));
    setCitationFormOpen(true);
  };

  const openEditCitation = (c: Citation) => {
    setEditingCitationId(c.id);
    setCitationForm({
      sourceId: c.sourceId,
      page: c.page ?? "",
      note: c.note ?? "",
      scanUrl: c.scanUrl ?? "",
    });
    setCitationFormOpen(true);
  };

  const openNewSource = () => {
    setEditingSourceId(null);
    setSourceForm(emptySourceForm());
    setSourceFormOpen(true);
  };

  const openEditSource = (s: Source) => {
    setEditingSourceId(s.id);
    setSourceForm({
      title: s.title,
      author: s.author ?? "",
      publication: s.publication ?? "",
      repository: s.repository ?? "",
      url: s.url ?? "",
    });
    setSourceFormOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Citations de la personne */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Citations</h3>
          <Button size="sm" variant="outline" onClick={openNewCitation}>
            <Plus className="h-4 w-4 mr-1" /> Ajouter une citation
          </Button>
        </div>

        {citationFormOpen && (
          <Card className="p-4 space-y-3 border-primary/40">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">
                {editingCitationId ? "Modifier la citation" : "Nouvelle citation"}
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={() => setCitationFormOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!citationForm.sourceId) {
                  toast.error("Veuillez sélectionner ou créer une source");
                  return;
                }
                saveCitationMut.mutate();
              }}
            >
              <div className="space-y-1">
                <Label htmlFor="cit-source">Source *</Label>
                {sources.length === 0 ? (
                  <div className="flex items-center justify-between gap-2 rounded-md border p-2 text-xs text-muted-foreground">
                    <span>Aucune source disponible dans cet arbre.</span>
                    <Button type="button" size="sm" variant="secondary" onClick={openNewSource}>
                      Créer une source
                    </Button>
                  </div>
                ) : (
                  <select
                    id="cit-source"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={citationForm.sourceId}
                    onChange={(e) => setCitationForm({ ...citationForm, sourceId: e.target.value })}
                    required
                  >
                    <option value="">-- Choisir une source --</option>
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                        {s.repository ? ` (${s.repository})` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="cit-page">Page / Référence</Label>
                  <Input
                    id="cit-page"
                    placeholder="ex. f°42, acte n°12"
                    value={citationForm.page ?? ""}
                    onChange={(e) => setCitationForm({ ...citationForm, page: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cit-scan">URL du scan (optionnel)</Label>
                  <Input
                    id="cit-scan"
                    placeholder="https://..."
                    value={citationForm.scanUrl ?? ""}
                    onChange={(e) => setCitationForm({ ...citationForm, scanUrl: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="cit-note">Note / Transcription</Label>
                <Textarea
                  id="cit-note"
                  rows={2}
                  placeholder="Extrait, commentaire..."
                  value={citationForm.note ?? ""}
                  onChange={(e) => setCitationForm({ ...citationForm, note: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setCitationFormOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" size="sm" disabled={saveCitationMut.isPending}>
                  {saveCitationMut.isPending ? "Enregistrement…" : "Enregistrer"}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {citations.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground text-center">
            Aucune citation attachée à cette personne.
          </Card>
        ) : (
          citations.map((c) => {
            const src = sources.find((s) => s.id === c.sourceId);
            return (
              <Card key={c.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm">{src?.title ?? "Source inconnue"}</div>
                    <div className="text-xs text-muted-foreground">
                      {[src?.author, src?.repository].filter(Boolean).join(" · ")}
                    </div>
                    {c.page && (
                      <div className="text-xs text-muted-foreground mt-0.5">Réf. {c.page}</div>
                    )}
                    {c.note && <div className="text-sm mt-2 whitespace-pre-wrap">{c.note}</div>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {src?.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 text-primary hover:bg-muted rounded"
                        title="Ouvrir la source en ligne"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      title="Modifier la citation"
                      onClick={() => openEditCitation(c)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      title="Supprimer la citation"
                      disabled={deleteCitationMut.isPending}
                      onClick={() => deleteCitationMut.mutate(c.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {c.scanUrl && (
                  <a
                    href={c.scanUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-md border bg-muted"
                  >
                    <img
                      src={c.scanUrl}
                      alt={`Scan — ${src?.title ?? ""}`}
                      className="h-40 w-full object-cover"
                    />
                  </a>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Catalogue des sources de l'arbre */}
      <div className="space-y-3 pt-2 border-t">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Sources de l'arbre</h3>
          <Button size="sm" variant="outline" onClick={openNewSource}>
            <Plus className="h-4 w-4 mr-1" /> Nouvelle source
          </Button>
        </div>

        {sourceFormOpen && (
          <Card className="p-4 space-y-3 border-primary/40">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">
                {editingSourceId ? "Modifier la source" : "Nouvelle source"}
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={() => setSourceFormOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!sourceForm.title.trim()) {
                  toast.error("Le titre est requis");
                  return;
                }
                saveSourceMut.mutate();
              }}
            >
              <div className="space-y-1">
                <Label htmlFor="src-title">Titre *</Label>
                <Input
                  id="src-title"
                  placeholder="ex. Registre d'état civil de Clermont-Ferrand"
                  value={sourceForm.title}
                  onChange={(e) => setSourceForm({ ...sourceForm, title: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="src-author">Auteur</Label>
                  <Input
                    id="src-author"
                    value={sourceForm.author ?? ""}
                    onChange={(e) => setSourceForm({ ...sourceForm, author: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="src-repo">Dépôt / Archives</Label>
                  <Input
                    id="src-repo"
                    placeholder="ex. Archives départementales"
                    value={sourceForm.repository ?? ""}
                    onChange={(e) => setSourceForm({ ...sourceForm, repository: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="src-pub">Publication / Année</Label>
                  <Input
                    id="src-pub"
                    value={sourceForm.publication ?? ""}
                    onChange={(e) => setSourceForm({ ...sourceForm, publication: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="src-url">URL (optionnel)</Label>
                  <Input
                    id="src-url"
                    placeholder="https://..."
                    value={sourceForm.url ?? ""}
                    onChange={(e) => setSourceForm({ ...sourceForm, url: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setSourceFormOpen(false)}>
                  Annuler
                </Button>
                <Button type="submit" size="sm" disabled={saveSourceMut.isPending}>
                  {saveSourceMut.isPending ? "Enregistrement…" : "Enregistrer"}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {sources.length === 0 ? (
          <Card className="p-4 text-xs text-muted-foreground text-center">
            Aucune source enregistrée dans cet arbre.
          </Card>
        ) : (
          <div className="space-y-2">
            {sources.map((s) => (
              <Card key={s.id} className="p-3 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm truncate">{s.title}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {[s.author, s.repository, s.publication].filter(Boolean).join(" · ") || "—"}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {s.url && (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 text-primary hover:bg-muted rounded"
                      title="Ouvrir la source"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    title="Modifier la source"
                    onClick={() => openEditSource(s)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-destructive hover:text-destructive"
                    title="Supprimer la source"
                    disabled={deleteSourceMut.isPending}
                    onClick={() => deleteSourceMut.mutate(s.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

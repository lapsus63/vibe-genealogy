import { useRef } from "react";
import { useParams, useSearchParams, useNavigate, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deletePersonMedia, fetchPerson, uploadPersonMedia } from "@/lib/genealogy/api";
import { useTreeStore } from "@/lib/genealogy/store";
import { chronologicalDateValue } from "@/lib/genealogy/dates";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MigrationMap } from "@/components/tree/MigrationMap";
import { PersonFamilyEditor, PersonIdentityEditor } from "@/components/tree/PersonEditSections";
import { PersonSourcesTab } from "@/components/tree/PersonSourcesTab";
import { PersonLocationEventsEditor } from "@/components/tree/PersonLocationEventsEditor";
import { ArrowLeft, Target, MapPin, FileText, Play, Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

type PersonTab = "identity" | "timeline" | "media" | "sources" | "migrations" | "family";
const TABS: PersonTab[] = ["identity", "timeline", "media", "sources", "migrations", "family"];
const TAB_ALIASES: Record<string, PersonTab> = {
  bio: "identity",
  gallery: "media",
  map: "migrations",
};

export default function PersonPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const setRoot = useTreeStore((s) => s.setRoot);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const rawTab = searchParams.get("tab");
  const currentTab: PersonTab = rawTab && TABS.includes(rawTab as PersonTab) ? (rawTab as PersonTab) : (rawTab && TAB_ALIASES[rawTab]) || "identity";

  const { data, isLoading, error } = useQuery({
    queryKey: ["person", id],
    queryFn: () => fetchPerson(id),
  });

  const refreshMedia = () => {
    queryClient.invalidateQueries({ queryKey: ["person", id] });
    queryClient.invalidateQueries({ queryKey: ["tree"] });
    queryClient.invalidateQueries({ queryKey: ["tree-root"] });
    queryClient.invalidateQueries({ queryKey: ["all-persons"] });
  };

  const uploadMediaMutation = useMutation({
    mutationFn: (file: File) => uploadPersonMedia(id, file),
    onSuccess: () => {
      toast.success("Photo ajoutée");
      refreshMedia();
    },
    onError: (err: Error) => toast.error(err.message || "Erreur lors de l'envoi de la photo"),
  });

  const deleteMediaMutation = useMutation({
    mutationFn: (mediaId: string) => deletePersonMedia(id, mediaId),
    onSuccess: () => {
      toast.success("Photo supprimée");
      refreshMedia();
    },
    onError: (err: Error) => toast.error(err.message || "Suppression de la photo impossible"),
  });

  if (isLoading) return <div className="p-6 text-sm text-muted-foreground">Chargement…</div>;
  if (error || !data) return <div className="p-6 text-sm text-destructive">Personne introuvable.</div>;

  const sortedMedia = [...data.media].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const citations = data.citations ?? [];
  const sources = data.sources ?? [];

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/tree">
            <ArrowLeft className="h-4 w-4 mr-1" /> Arbre
          </Link>
        </Button>

        <Button
          size="sm"
          onClick={() => {
            setRoot(id);
            navigate("/tree");
          }}
        >
          <Target className="h-4 w-4 mr-1" /> Centrer sur cette personne
        </Button>
      </div>

      <Tabs value={currentTab} onValueChange={(v) => setSearchParams({ tab: v }, { replace: true })}>
        <TabsList className="grid h-auto w-full grid-cols-3 gap-1 p-1 sm:grid-cols-6">
          <TabsTrigger value="identity" className="min-w-0 px-1 py-2 text-[11px] leading-tight sm:px-2 sm:text-sm">
            Identité
          </TabsTrigger>
          <TabsTrigger value="timeline" className="min-w-0 px-1 py-2 text-[11px] leading-tight sm:px-2 sm:text-sm">
            Timeline
          </TabsTrigger>
          <TabsTrigger value="media" className="min-w-0 px-1 py-2 text-[11px] leading-tight sm:px-2 sm:text-sm">
            Médias
          </TabsTrigger>
          <TabsTrigger value="sources" className="min-w-0 px-1 py-2 text-[11px] leading-tight sm:px-2 sm:text-sm">
            Sources
          </TabsTrigger>
          <TabsTrigger value="migrations" className="min-w-0 px-1 py-2 text-[11px] leading-tight sm:px-2 sm:text-sm">
            Migrations
          </TabsTrigger>
          <TabsTrigger value="family" className="min-w-0 px-1 py-2 text-[11px] leading-tight sm:px-2 sm:text-sm">
            Famille
          </TabsTrigger>
        </TabsList>

        <TabsContent value="identity" className="mt-3 data-[state=inactive]:hidden" forceMount>
          <PersonIdentityEditor key={data.id} person={data} />
        </TabsContent>

        <TabsContent value="timeline" className="mt-3">
          <Card className="p-4">
            {data.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun événement enregistré.</p>
            ) : (
              <ol className="space-y-3">
                {[...data.events]
                  .sort((a, b) => chronologicalDateValue(a.date) - chronologicalDateValue(b.date) || (a.date ?? "").localeCompare(b.date ?? ""))
                  .map((e) => (
                    <li key={e.id} className="flex gap-3 text-sm">
                      <div className="w-20 shrink-0 font-mono text-xs text-muted-foreground">{e.date ?? "?"}</div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{e.type === "OCCUPATION" ? "Profession" : e.type}</div>
                        {e.place && (
                          <div className="text-xs text-muted-foreground">
                            <MapPin className="inline h-3 w-3 mr-1" />
                            {e.place}
                          </div>
                        )}
                        {e.description && <div className="mt-1 text-xs">{e.description}</div>}
                        {e.citationIds && e.citationIds.length > 0 && (
                          <div className="mt-1 text-[11px] text-primary">
                            <FileText className="inline h-3 w-3 mr-1" />
                            {e.citationIds.length} citation(s)
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
              </ol>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="media" className="mt-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Photos et autres médias de cette personne.</p>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) uploadMediaMutation.mutate(file);
                event.target.value = "";
              }}
            />
            <Button size="sm" onClick={() => photoInputRef.current?.click()} disabled={uploadMediaMutation.isPending}>
              {uploadMediaMutation.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Camera className="mr-1 h-4 w-4" />}
              Ajouter une photo
            </Button>
          </div>
          {sortedMedia.length === 0 ? (
            <Card className="p-6 text-sm text-muted-foreground text-center">Aucun média pour l'instant.</Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sortedMedia.map((m) => (
                <Card key={m.id} className="overflow-hidden">
                  {m.kind === "photo" && (
                    <a href={m.url} target="_blank" rel="noreferrer" className="block aspect-video bg-muted">
                      <img src={m.url} alt={m.caption ?? ""} className="h-full w-full object-cover" />
                    </a>
                  )}
                  {m.kind === "video" && <video src={m.url} controls className="aspect-video w-full bg-black" />}
                  {m.kind === "audio" && (
                    <div className="flex items-center gap-3 p-4 bg-muted/40">
                      <Play className="h-5 w-5 text-primary" />
                      <audio src={m.url} controls className="w-full" />
                    </div>
                  )}
                  {m.kind === "document" && (
                    <a href={m.url} target="_blank" rel="noreferrer" className="grid aspect-video place-items-center bg-muted text-sm hover:bg-muted/70">
                      <FileText className="h-8 w-8" />
                    </a>
                  )}
                  <div className="flex items-start justify-between gap-2 p-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{m.caption ?? m.kind}</div>
                      {m.date && <div className="text-muted-foreground">{m.date}</div>}
                    </div>
                    {m.kind === "photo" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-destructive hover:text-destructive"
                        title="Supprimer la photo"
                        aria-label="Supprimer la photo"
                        disabled={deleteMediaMutation.isPending}
                        onClick={() => {
                          if (window.confirm("Supprimer cette photo ?")) {
                            deleteMediaMutation.mutate(m.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="sources" className="mt-3">
          <PersonSourcesTab personId={id} citations={citations} sources={sources} />
        </TabsContent>

        <TabsContent value="migrations" className="mt-3">
          <div className="space-y-3">
            <PersonLocationEventsEditor person={data} />
            <Card className="p-3">
              <div className="mb-2 text-xs text-muted-foreground">Carte des lieux géolocalisés, dans l'ordre chronologique.</div>
              <MigrationMap events={data.events} />
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="family" className="mt-3 space-y-3">
          <PersonFamilyEditor person={data} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { searchPersonsAdvanced } from "@/lib/genealogy/api";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KinshipSection } from "./KinshipPage";
import { Search, X } from "lucide-react";
import { chronologicalDateValue } from "@/lib/genealogy/dates";

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("section") === "kinship" ? "kinship" : "search";
  const [q, setQ] = useState("");
  const [place, setPlace] = useState("");
  const [yearFrom, setYearFrom] = useState("");
  const [yearTo, setYearTo] = useState("");

  const filters = {
    q: q.trim() || undefined,
    place: place.trim() || undefined,
    yearFrom: yearFrom ? parseInt(yearFrom, 10) : undefined,
    yearTo: yearTo ? parseInt(yearTo, 10) : undefined,
  };
  const active = !!(filters.q || filters.place || filters.yearFrom || filters.yearTo);

  const { data = [] } = useQuery({
    queryKey: ["search-adv", filters],
    queryFn: () => searchPersonsAdvanced(filters),
    enabled: active,
  });

  const reset = () => {
    setQ("");
    setPlace("");
    setYearFrom("");
    setYearTo("");
  };

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6 space-y-4">
      <div>
        <h1 className="text-xl font-bold">Recherche</h1>
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setSearchParams(value === "kinship" ? { section: "kinship" } : {}, { replace: true })} className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-2 p-1">
          <TabsTrigger value="search" className="gap-1 px-2 py-1.5 text-xs sm:text-sm">
            <Search className="hidden h-3.5 w-3.5 sm:inline" /> Recherche avancée
          </TabsTrigger>
          <TabsTrigger value="kinship" className="px-2 py-1.5 text-xs sm:text-sm">
            Lien de parenté
          </TabsTrigger>
        </TabsList>

        <TabsContent value="search" className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Recherche avancée</h2>
            <p className="text-sm text-muted-foreground">Interroge nom, prénom, biographie, profession, lieux et descriptions d'événements.</p>
          </div>

          <Card className="space-y-3 p-4">
            <div>
              <label className="text-xs font-medium">Mot-clé</label>
              <Input placeholder="Nom, prénom, biographie, profession…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus={activeTab === "search"} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-medium">Lieu</label>
                <Input placeholder="ex. Lyon" value={place} onChange={(e) => setPlace(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium">Année min.</label>
                <Input type="number" placeholder="1900" value={yearFrom} onChange={(e) => setYearFrom(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-medium">Année max.</label>
                <Input type="number" placeholder="2000" value={yearTo} onChange={(e) => setYearTo(e.target.value)} />
              </div>
            </div>
            {active && (
              <div className="flex justify-end">
                <Button size="sm" variant="ghost" onClick={reset}>
                  <X className="mr-1 h-3.5 w-3.5" /> Réinitialiser
                </Button>
              </div>
            )}
          </Card>

          <div className="space-y-2">
            {active && (
              <div className="text-xs text-muted-foreground">
                {data.length} résultat{data.length > 1 ? "s" : ""}
              </div>
            )}
            {data.map((p) => {
              const occupations = [...p.events]
                .filter((event) => event.type === "OCCUPATION" && event.description)
                .sort((a, b) => chronologicalDateValue(a.date) - chronologicalDateValue(b.date) || (a.date ?? "").localeCompare(b.date ?? ""));
              const occupation = occupations[occupations.length - 1]?.description ?? p.occupation;
              return (
                <Link key={p.id} to={`/persons/${p.id}`}>
                  <Card className="p-3 transition-colors hover:bg-muted/50">
                    <div className="font-semibold">
                      {p.firstName} {p.lastName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.birth ?? "?"} – {p.death ?? ""} {p.birthPlace && `· ${p.birthPlace}`}
                      {occupation && ` · ${occupation}`}
                    </div>
                    {p.biography && <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.biography}</div>}
                  </Card>
                </Link>
              );
            })}
            {active && data.length === 0 && <p className="text-sm text-muted-foreground">Aucun résultat.</p>}
          </div>
        </TabsContent>

        <TabsContent value="kinship">
          <KinshipSection />
        </TabsContent>
      </Tabs>
    </div>
  );
}

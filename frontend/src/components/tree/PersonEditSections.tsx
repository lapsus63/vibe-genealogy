import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchAllPersons, removeRelation, setPersonProfilePhoto, updatePerson, uploadPersonMedia } from "@/lib/genealogy/api";
import { geocodePlace, type GeocodingResult } from "@/lib/genealogy/geocoding";
import type { MediaAsset, PersonDetail, Sex } from "@/lib/genealogy/types";
import { PersonRelationEditor } from "@/components/tree/PersonRelationEditor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Calendar, Heart, Loader2, MapPin, Trash2, Upload, User } from "lucide-react";

export function PersonIdentityEditor({ person }: { person: PersonDetail }) {
  const queryClient = useQueryClient();
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [firstName, setFirstName] = useState(person.firstName ?? "");
  const [otherFirstNames, setOtherFirstNames] = useState(person.otherFirstNames ?? "");
  const [lastName, setLastName] = useState(person.lastName ?? "");
  const [sex, setSex] = useState<Sex>(person.sex ?? "U");
  const [biography, setBiography] = useState(person.biography ?? "");
  const [birth, setBirth] = useState(person.birth ?? "");
  const [birthPlace, setBirthPlace] = useState(person.birthPlace ?? "");
  const [death, setDeath] = useState(person.death ?? "");
  const [deathPlace, setDeathPlace] = useState(person.deathPlace ?? "");
  const [photoPreview, setPhotoPreview] = useState(person.photoUrl ?? person.media.find((media) => media.kind === "photo")?.url ?? null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSelectingPhoto, setIsSelectingPhoto] = useState(false);

  useEffect(() => {
    setPhotoPreview(person.photoUrl ?? person.media.find((media) => media.kind === "photo")?.url ?? null);
  }, [person.photoUrl, person.media]);

  const refreshPerson = () => {
    queryClient.invalidateQueries({ queryKey: ["person", person.id] });
    queryClient.invalidateQueries({ queryKey: ["tree"] });
    queryClient.invalidateQueries({ queryKey: ["tree-root"] });
    queryClient.invalidateQueries({ queryKey: ["all-persons"] });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const resolvePlace = (place: string, previousPlace: string | undefined, previousGeo: PersonDetail["birthGeo"]): Promise<GeocodingResult> => {
        if (!place.trim()) return Promise.resolve({});
        if (previousGeo && previousPlace?.trim().toLocaleLowerCase() === place.trim().toLocaleLowerCase()) {
          return Promise.resolve({ geo: previousGeo });
        }
        return geocodePlace(place.trim());
      };
      const [birthResolution, deathResolution] = await Promise.all([resolvePlace(birthPlace, person.birthPlace, person.birthGeo), resolvePlace(deathPlace, person.deathPlace, person.deathGeo)]);
      await updatePerson(person.id, {
        firstName,
        otherFirstNames,
        lastName,
        sex,
        biography,
        birth,
        birthPlace,
        birthGeo: birthResolution.geo,
        birthGeoFailureReason: birthResolution.geoFailureReason,
        death,
        deathPlace,
        deathGeo: deathResolution.geo,
        deathGeoFailureReason: deathResolution.geoFailureReason,
      });
      refreshPerson();
      toast.success("Informations modifiées avec succès !");
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de la sauvegarde des modifications.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsUploadingPhoto(true);
    try {
      const asset = await uploadPersonMedia(person.id, file);
      await setPersonProfilePhoto(person.id, asset.id);
      setPhotoPreview(asset.url);
      refreshPerson();
      toast.success("Photo de profil téléversée avec succès !");
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de l'envoi de la photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handlePhotoSelection = async (photo: MediaAsset) => {
    if (photo.url === photoPreview) return;
    setIsSelectingPhoto(true);
    try {
      await setPersonProfilePhoto(person.id, photo.id);
      setPhotoPreview(photo.url);
      refreshPerson();
      toast.success("Photo de profil mise à jour !");
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors du changement de photo de profil.");
    } finally {
      setIsSelectingPhoto(false);
    }
  };

  const photos = person.media.filter((media) => media.kind === "photo");

  return (
    <Card className="space-y-4 p-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <User className="h-4 w-4" /> Identité
        </h2>
        <p className="text-sm text-muted-foreground">Profil, dates et photo de la personne. Les lieux sont recherchés via OpenStreetMap lors de l’enregistrement.</p>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed bg-muted/20 p-4 text-center">
          <div
            className="grid h-24 w-24 place-items-center rounded-full bg-muted text-xl font-bold ring-4 ring-primary/20 bg-cover bg-center"
            style={photoPreview ? { backgroundImage: `url(${photoPreview})` } : undefined}
          >
            {!photoPreview && `${firstName[0] ?? ""}${lastName[0] ?? ""}`}
          </div>
          <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
          <div className="space-y-1">
            <Button type="button" variant="outline" size="sm" disabled={isUploadingPhoto || isSelectingPhoto} onClick={() => photoInputRef.current?.click()}>
              {isUploadingPhoto ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Upload className="mr-1.5 h-4 w-4" />}
              {photoPreview ? "Changer la photo" : "Téléverser une photo"}
            </Button>
            <p className="text-[11px] text-muted-foreground">Formats acceptés : PNG, JPG, WebP (max 10 Mo)</p>
          </div>
          {photos.length > 0 && (
            <div className="w-full space-y-2">
              <p className="text-xs font-medium">Ou choisir dans les médias</p>
              <div className="flex flex-wrap justify-center gap-2">
                {photos.map((photo) => (
                  <Button
                    key={photo.id}
                    type="button"
                    variant="ghost"
                    className={`h-16 w-16 overflow-hidden rounded-lg p-0 ${photo.url === photoPreview ? "ring-2 ring-primary ring-offset-2" : ""}`}
                    aria-label={`Choisir ${photo.caption || "cette photo"} comme photo de profil`}
                    aria-pressed={photo.url === photoPreview}
                    disabled={isUploadingPhoto || isSelectingPhoto}
                    onClick={() => void handlePhotoSelection(photo)}
                  >
                    <img className="h-full w-full object-cover" src={photo.url} alt={photo.caption || "Photo existante"} />
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3">
          <div className="space-y-1">
            <Label htmlFor="person-first-name">Prénom</Label>
            <Input id="person-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="Jean" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="person-last-name">Nom de famille</Label>
            <Input id="person-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Dupont" />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="person-other-first-names">Autres prénoms</Label>
            <Input id="person-other-first-names" value={otherFirstNames} onChange={(event) => setOtherFirstNames(event.target.value)} placeholder="Marie, Anne" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="person-sex">Sexe</Label>
            <Select value={sex} onValueChange={(value) => setSex(value as Sex)}>
              <SelectTrigger id="person-sex">
                <SelectValue placeholder="Sélectionner le sexe" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="M">Masculin (Homme)</SelectItem>
                <SelectItem value="F">Féminin (Femme)</SelectItem>
                <SelectItem value="U">Inconnu / Autre</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3 border-t pt-4">
          <h3 className="flex items-center gap-2 font-semibold">
            <Calendar className="h-4 w-4" /> Dates
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="person-birth">Date de naissance</Label>
              <Input id="person-birth" value={birth} onChange={(event) => setBirth(event.target.value)} placeholder="ex. 15/03/1945 ou 1945" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="person-birth-place">Lieu de naissance</Label>
              <div className="relative">
                <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input id="person-birth-place" className="pl-9" value={birthPlace} onChange={(event) => setBirthPlace(event.target.value)} placeholder="Lyon, France" />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="person-death">Date de décès</Label>
              <Input id="person-death" value={death} onChange={(event) => setDeath(event.target.value)} placeholder="ex. 22/11/2010 ou 2010" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="person-death-place">Lieu de décès</Label>
              <div className="relative">
                <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input id="person-death-place" className="pl-9" value={deathPlace} onChange={(event) => setDeathPlace(event.target.value)} placeholder="Paris, France" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2 border-t pt-4">
        <div>
          <h3 className="font-semibold">Histoire</h3>
          <p className="text-sm text-muted-foreground">Biographie et souvenirs personnels.</p>
        </div>
        <Textarea
          aria-label="Histoire personnelle / Biographie"
          rows={6}
          value={biography}
          onChange={(event) => setBiography(event.target.value)}
          placeholder="Racontez le parcours de vie, la carrière, les anecdotes et souvenirs précieux..."
          className="leading-relaxed"
        />
      </div>

      <div className="flex justify-end border-t pt-3">
        <Button type="button" size="sm" disabled={isSaving || isUploadingPhoto || isSelectingPhoto} onClick={handleSave}>
          {isSaving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
          {isSaving ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </Card>
  );
}

type RelationType = "parent" | "spouse" | "child";

export function PersonFamilyEditor({ person }: { person: PersonDetail }) {
  const queryClient = useQueryClient();
  const { data: allPersons = [] } = useQuery({ queryKey: ["all-persons"], queryFn: fetchAllPersons });

  const refreshRelations = () => {
    queryClient.invalidateQueries({ queryKey: ["person", person.id] });
    queryClient.invalidateQueries({ queryKey: ["tree"] });
    queryClient.invalidateQueries({ queryKey: ["tree-root"] });
    queryClient.invalidateQueries({ queryKey: ["all-persons"] });
  };

  const removeMutation = useMutation({
    mutationFn: ({ type, id }: { type: RelationType; id: string }) => removeRelation(type, person.id, id),
    onSuccess: () => {
      refreshRelations();
      toast.success("Relation retirée.");
    },
    onError: (error: Error) => toast.error(error.message || "Erreur lors de la suppression de la relation."),
  });

  const relations: { title: string; type: RelationType; ids: string[]; icon?: React.ReactNode }[] = [
    { title: "Parents", type: "parent", ids: person.parents },
    { title: "Conjoint(e)s", type: "spouse", ids: person.spouses, icon: <Heart className="mr-1 h-3.5 w-3.5 text-rose-500" /> },
    { title: "Enfants", type: "child", ids: person.children },
  ];

  return (
    <div className="space-y-3">
      <Card className="space-y-3 p-4">
        <div>
          <h2 className="font-semibold">Ajouter une relation familiale</h2>
          <p className="text-sm text-muted-foreground">Associez cette personne à un membre existant ou créez-le.</p>
        </div>
        <PersonRelationEditor person={person} allPersons={allPersons} onRelationsChanged={refreshRelations} />
      </Card>

      {relations.map(({ title, type, ids, icon }) => (
        <Card key={type} className="p-4">
          <div className="mb-2 flex items-center text-xs font-semibold uppercase text-muted-foreground">
            {icon}
            {title} ({ids.length})
          </div>
          {ids.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun enregistrement.</p>
          ) : (
            <div className="space-y-1">
              {ids.map((relatedId) => {
                const related = allPersons.find((candidate) => candidate.id === relatedId);
                return (
                  <div key={relatedId} className="flex items-center justify-between gap-2 rounded-md border bg-card p-2 text-sm">
                    <Link to={`/persons/${relatedId}`} className="min-w-0 truncate font-medium hover:underline">
                      {related ? `${related.firstName} ${related.lastName}` : relatedId}
                      {related?.birth ? <span className="ml-1 text-xs text-muted-foreground">({related.birth})</span> : null}
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-destructive hover:bg-destructive/10"
                      disabled={removeMutation.isPending}
                      onClick={() => removeMutation.mutate({ type, id: relatedId })}
                      title="Retirer cette relation"
                      aria-label={`Retirer ${related ? `${related.firstName} ${related.lastName}` : "cette relation"}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

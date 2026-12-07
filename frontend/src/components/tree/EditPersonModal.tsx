import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  fetchPerson,
  fetchAllPersons,
  updatePerson,
  uploadPersonMedia,
  addRelation,
  removeRelation,
} from "@/lib/genealogy/api";
import type { PersonDetail, Sex } from "@/lib/genealogy/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import {
  User,
  Calendar,
  MapPin,
  Briefcase,
  FileText,
  Camera,
  Users,
  Plus,
  Trash2,
  Loader2,
  Upload,
  Heart,
} from "lucide-react";

interface EditPersonModalProps {
  personId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function EditPersonModal({ personId, open, onOpenChange, onSuccess }: EditPersonModalProps) {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<string>("general");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Form states
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [sex, setSex] = useState<Sex>("U");
  const [occupation, setOccupation] = useState("");
  const [biography, setBiography] = useState("");
  const [birth, setBirth] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [death, setDeath] = useState("");
  const [deathPlace, setDeathPlace] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // Relation adding state
  const [addRelType, setAddRelType] = useState<"parent" | "spouse" | "child">("parent");
  const [selectedRelPersonId, setSelectedRelPersonId] = useState<string>("");

  const { data: person, isLoading } = useQuery<PersonDetail | null>({
    queryKey: ["person", personId],
    queryFn: () => (personId ? fetchPerson(personId) : Promise.resolve(null)),
    enabled: !!personId && open,
  });

  const { data: allPersons = [] } = useQuery({
    queryKey: ["all-persons"],
    queryFn: fetchAllPersons,
    enabled: open,
  });

  useEffect(() => {
    if (person) {
      setFirstName(person.firstName ?? "");
      setLastName(person.lastName ?? "");
      setSex(person.sex ?? "U");
      setOccupation(person.occupation ?? "");
      setBiography(person.biography ?? "");
      setBirth(person.birth ?? "");
      setBirthPlace(person.birthPlace ?? "");
      setDeath(person.death ?? "");
      setDeathPlace(person.deathPlace ?? "");
      setPhotoPreview(person.photoUrl ?? null);
    }
  }, [person]);

  if (!open || !personId) return null;

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["person"] });
    queryClient.invalidateQueries({ queryKey: ["tree"] });
    queryClient.invalidateQueries({ queryKey: ["tree-root"] });
    queryClient.invalidateQueries({ queryKey: ["all-persons"] });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updatePerson(personId, {
        firstName,
        lastName,
        sex,
        occupation,
        biography,
        birth,
        birthPlace,
        death,
        deathPlace,
      });

      refreshAll();

      toast.success("Informations modifiées avec succès !");
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de la sauvegarde des modifications.");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPhoto(true);
    try {
      const asset = await uploadPersonMedia(personId, file);
      setPhotoPreview(asset.url);
      refreshAll();
      toast.success("Photo de profil téléversée avec succès !");
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de l'envoi de la photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleAddRelation = async () => {
    if (!selectedRelPersonId) return;
    try {
      await addRelation(addRelType, personId, selectedRelPersonId);
      refreshAll();
      setSelectedRelPersonId("");
      toast.success("Relation ajoutée avec succès !");
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de l'ajout de la relation.");
    }
  };

  const handleRemoveRelation = async (type: "parent" | "spouse" | "child", targetId: string) => {
    try {
      await removeRelation(type, personId, targetId);
      refreshAll();
      toast.success("Relation retirée.");
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors de la suppression de la relation.");
    }
  };

  const availablePersonsForRelation = allPersons.filter(
    (p) =>
      p.id !== personId &&
      !person?.parents.includes(p.id) &&
      !person?.spouses.includes(p.id) &&
      !person?.children.includes(p.id)
  );

  const formContent = (
    <div className="space-y-4 px-1 py-2">
      {isLoading ? (
        <div className="flex items-center justify-center p-8 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin mr-2" /> Chargement…
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid grid-cols-5 h-auto p-1 bg-muted">
            <TabsTrigger value="general" className="text-xs px-1 py-1.5 flex items-center justify-center gap-1">
              <User className="h-3.5 w-3.5 hidden sm:inline" /> Profil
            </TabsTrigger>
            <TabsTrigger value="dates" className="text-xs px-1 py-1.5 flex items-center justify-center gap-1">
              <Calendar className="h-3.5 w-3.5 hidden sm:inline" /> Dates
            </TabsTrigger>
            <TabsTrigger value="bio" className="text-xs px-1 py-1.5 flex items-center justify-center gap-1">
              <FileText className="h-3.5 w-3.5 hidden sm:inline" /> Histoire
            </TabsTrigger>
            <TabsTrigger value="photo" className="text-xs px-1 py-1.5 flex items-center justify-center gap-1">
              <Camera className="h-3.5 w-3.5 hidden sm:inline" /> Photo
            </TabsTrigger>
            <TabsTrigger value="family" className="text-xs px-1 py-1.5 flex items-center justify-center gap-1">
              <Users className="h-3.5 w-3.5 hidden sm:inline" /> Famille
            </TabsTrigger>
          </TabsList>

          {/* Onglet Général */}
          <TabsContent value="general" className="space-y-3 mt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="firstName">Prénom</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Jean"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="lastName">Nom de famille</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Dupont"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="sex">Sexe</Label>
                <Select value={sex} onValueChange={(val) => setSex(val as Sex)}>
                  <SelectTrigger id="sex">
                    <SelectValue placeholder="Sélectionner le sexe" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="M">Masculin (Homme)</SelectItem>
                    <SelectItem value="F">Féminin (Femme)</SelectItem>
                    <SelectItem value="U">Inconnu / Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="occupation">Profession / Métier</Label>
                <div className="relative">
                  <Briefcase className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="occupation"
                    className="pl-9"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="Ingénieur, Institutrice..."
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Onglet Dates & Lieux */}
          <TabsContent value="dates" className="space-y-4 mt-4">
            <div className="rounded-lg border p-3 bg-muted/20 space-y-3">
              <div className="text-xs font-semibold uppercase text-primary flex items-center gap-1.5">
                <Calendar className="h-4 w-4" /> Naissance
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="birth">Date de naissance</Label>
                  <Input
                    id="birth"
                    value={birth}
                    onChange={(e) => setBirth(e.target.value)}
                    placeholder="ex: 15/03/1945 ou 1945"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="birthPlace">Lieu de naissance</Label>
                  <div className="relative">
                    <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="birthPlace"
                      className="pl-9"
                      value={birthPlace}
                      onChange={(e) => setBirthPlace(e.target.value)}
                      placeholder="ex: Lyon, France"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border p-3 bg-muted/20 space-y-3">
              <div className="text-xs font-semibold uppercase text-rose-500 flex items-center gap-1.5">
                <Calendar className="h-4 w-4" /> Décès
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="death">Date de décès</Label>
                  <Input
                    id="death"
                    value={death}
                    onChange={(e) => setDeath(e.target.value)}
                    placeholder="ex: 22/11/2010 ou 2010"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="deathPlace">Lieu de décès</Label>
                  <div className="relative">
                    <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="deathPlace"
                      className="pl-9"
                      value={deathPlace}
                      onChange={(e) => setDeathPlace(e.target.value)}
                      placeholder="ex: Paris, France"
                    />
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Onglet Histoire & Biographie */}
          <TabsContent value="bio" className="space-y-3 mt-4">
            <div className="space-y-1">
              <Label htmlFor="biography">Histoire personnelle / Biographie</Label>
              <Textarea
                id="biography"
                rows={6}
                value={biography}
                onChange={(e) => setBiography(e.target.value)}
                placeholder="Racontez le parcours de vie, la carrière, les anecdotes et souvenirs précieux..."
                className="leading-relaxed"
              />
            </div>
          </TabsContent>

          {/* Onglet Photo */}
          <TabsContent value="photo" className="space-y-4 mt-4">
            <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed rounded-xl bg-muted/20 text-center gap-3">
              <div
                className="h-24 w-24 rounded-full bg-muted grid place-items-center text-xl font-bold ring-4 ring-primary/20 overflow-hidden bg-cover bg-center"
                style={
                  photoPreview
                    ? { backgroundImage: `url(${photoPreview})` }
                    : undefined
                }
              >
                {!photoPreview && (
                  <span>
                    {(firstName[0] ?? "") + (lastName[0] ?? "")}
                  </span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoUpload}
              />

              <div className="space-y-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isUploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploadingPhoto ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  ) : (
                    <Upload className="h-4 w-4 mr-1.5" />
                  )}
                  {photoPreview ? "Changer la photo" : "Téléverser une photo"}
                </Button>
                <p className="text-[11px] text-muted-foreground">Formats acceptés : PNG, JPG, WebP (max 10 Mo)</p>
              </div>
            </div>
          </TabsContent>

          {/* Onglet Filiations & Famille */}
          <TabsContent value="family" className="space-y-4 mt-4">
            <div className="rounded-lg border p-3 bg-muted/10 space-y-3">
              <Label className="text-xs font-semibold uppercase text-muted-foreground">
                Ajouter une relation familiale
              </Label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Select value={addRelType} onValueChange={(val) => setAddRelType(val as any)}>
                  <SelectTrigger className="w-full sm:w-[130px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="parent">Parent</SelectItem>
                    <SelectItem value="spouse">Conjoint(e)</SelectItem>
                    <SelectItem value="child">Enfant</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={selectedRelPersonId} onValueChange={setSelectedRelPersonId}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Choisir une personne de l'arbre..." />
                  </SelectTrigger>
                  <SelectContent>
                    {availablePersonsForRelation.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.firstName} {p.lastName} {p.birth ? `(${p.birth})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  size="sm"
                  disabled={!selectedRelPersonId}
                  onClick={handleAddRelation}
                >
                  <Plus className="h-4 w-4 mr-1" /> Ajouter
                </Button>
              </div>
            </div>

            {/* Liste des parents */}
            <RelationCategoryList
              title="Parents"
              ids={person?.parents ?? []}
              allPersons={allPersons}
              onRemove={(id) => handleRemoveRelation("parent", id)}
            />

            {/* Liste des conjoints */}
            <RelationCategoryList
              title="Conjoint(e)s"
              ids={person?.spouses ?? []}
              allPersons={allPersons}
              onRemove={(id) => handleRemoveRelation("spouse", id)}
              icon={<Heart className="h-3.5 w-3.5 text-rose-500 mr-1" />}
            />

            {/* Liste des enfants */}
            <RelationCategoryList
              title="Enfants"
              ids={person?.children ?? []}
              allPersons={allPersons}
              onRemove={(id) => handleRemoveRelation("child", id)}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );

  const footerButtons = (
    <div className="flex items-center justify-end gap-2 w-full pt-2 border-t">
      <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
        Annuler
      </Button>
      <Button type="button" size="sm" disabled={isSaving || isLoading} onClick={handleSave}>
        {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
        Enregistrer les modifications
      </Button>
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[92vh] px-4 pb-4">
          <DrawerHeader className="text-left px-0 pb-2">
            <DrawerTitle className="text-lg font-bold flex items-center gap-2">
              Modifier {firstName} {lastName}
            </DrawerTitle>
          </DrawerHeader>
          <div className="overflow-y-auto flex-1">{formContent}</div>
          <DrawerFooter className="px-0 pt-2">{footerButtons}</DrawerFooter>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            Modifier {firstName} {lastName}
          </DialogTitle>
        </DialogHeader>
        <div className="overflow-y-auto flex-1 pr-1">{formContent}</div>
        <DialogFooter>{footerButtons}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RelationCategoryList({
  title,
  ids,
  allPersons,
  onRemove,
  icon,
}: {
  title: string;
  ids: string[];
  allPersons: any[];
  onRemove: (id: string) => void;
  icon?: React.ReactNode;
}) {
  const personMap = new Map(allPersons.map((p) => [p.id, p]));

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold uppercase text-muted-foreground flex items-center">
        {icon}
        {title} ({ids.length})
      </div>
      {ids.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">Aucun enregistrement.</p>
      ) : (
        <div className="space-y-1">
          {ids.map((id) => {
            const p = personMap.get(id);
            const name = p ? `${p.firstName} ${p.lastName}` : id;
            return (
              <div
                key={id}
                className="flex items-center justify-between p-2 rounded-md border bg-card text-xs"
              >
                <span className="font-medium">{name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-destructive hover:bg-destructive/10"
                  onClick={() => onRemove(id)}
                  title="Retirer cette relation"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

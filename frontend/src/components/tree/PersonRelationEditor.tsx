import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { addRelation, createPerson, type PersonRelationType } from "@/lib/genealogy/api";
import type { PersonDetail, Sex } from "@/lib/genealogy/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, UserPlus } from "lucide-react";

interface PersonRelationEditorProps {
  person: PersonDetail;
  allPersons: PersonDetail[];
  onRelationsChanged: () => void;
}

export function PersonRelationEditor({ person, allPersons, onRelationsChanged }: PersonRelationEditorProps) {
  const [relationType, setRelationType] = useState<PersonRelationType>("parent");
  const [selectedPersonId, setSelectedPersonId] = useState("");
  const [isCreatingPerson, setIsCreatingPerson] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [sex, setSex] = useState<Sex>("U");

  const availablePersons = allPersons
    .filter((candidate) => candidate.id !== person.id && !person.parents.includes(candidate.id) && !person.spouses.includes(candidate.id) && !person.children.includes(candidate.id))
    .sort((a, b) => {
      const lastNameComparison = (a.lastName ?? "").localeCompare(b.lastName ?? "", "fr");
      return lastNameComparison !== 0 ? lastNameComparison : (a.firstName ?? "").localeCompare(b.firstName ?? "", "fr");
    });

  const resetForm = () => {
    setSelectedPersonId("");
    setFirstName("");
    setLastName("");
    setSex("U");
    setIsCreatingPerson(false);
    onRelationsChanged();
    toast.success("Relation ajoutée avec succès !");
  };

  const addMutation = useMutation({
    mutationFn: () => addRelation(relationType, person.id, selectedPersonId),
    onSuccess: resetForm,
    onError: (error: Error) => toast.error(error.message || "Erreur lors de l'ajout de la relation."),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const creationRelationType = relationType === "parent" ? "child" : relationType === "child" ? "parent" : "spouse";
      return createPerson({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        sex,
        relationType: creationRelationType,
        relatedPersonId: person.id,
      });
    },
    onSuccess: resetForm,
    onError: (error: Error) => toast.error(error.message || "Erreur lors de la création de la personne."),
  });

  const isPending = addMutation.isPending || createMutation.isPending;

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select value={relationType} onValueChange={(value) => setRelationType(value as PersonRelationType)}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="parent">Parent</SelectItem>
            <SelectItem value="spouse">Conjoint(e)</SelectItem>
            <SelectItem value="child">Enfant</SelectItem>
          </SelectContent>
        </Select>

        {!isCreatingPerson ? (
          <>
            <Select value={selectedPersonId} onValueChange={setSelectedPersonId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Choisir une personne de l'arbre..." />
              </SelectTrigger>
              <SelectContent>
                {availablePersons.length === 0 ? (
                  <SelectItem value="none" disabled>
                    Aucune autre personne disponible
                  </SelectItem>
                ) : (
                  availablePersons.map((candidate) => (
                    <SelectItem key={candidate.id} value={candidate.id}>
                      {candidate.firstName} {candidate.lastName} {candidate.birth ? `(${candidate.birth})` : ""}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <Button type="button" size="sm" disabled={!selectedPersonId || isPending} onClick={() => addMutation.mutate()}>
              {addMutation.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />}
              Ajouter
            </Button>
          </>
        ) : null}
      </div>

      {isCreatingPerson ? (
        <div className="space-y-2 rounded-md border bg-background p-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="relation-person-first-name">Prénom</Label>
              <Input id="relation-person-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="Jean" disabled={isPending} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="relation-person-last-name">Nom</Label>
              <Input id="relation-person-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Dupont" disabled={isPending} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="relation-person-sex">Sexe</Label>
              <Select value={sex} onValueChange={(value) => setSex(value as Sex)}>
                <SelectTrigger id="relation-person-sex">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="M">Masculin</SelectItem>
                  <SelectItem value="F">Féminin</SelectItem>
                  <SelectItem value="U">Inconnu / Autre</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={() => setIsCreatingPerson(false)}>
              Annuler
            </Button>
            <Button type="button" size="sm" disabled={!firstName.trim() || !lastName.trim() || isPending} onClick={() => createMutation.mutate()}>
              {createMutation.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <UserPlus className="mr-1 h-4 w-4" />}
              Créer et ajouter
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={() => setIsCreatingPerson(true)}>
          <UserPlus className="mr-1 h-4 w-4" /> Créer une nouvelle personne
        </Button>
      )}
    </div>
  );
}

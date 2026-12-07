import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TreeCanvas } from "@/components/tree/TreeCanvas";
import { ExpansionControls } from "@/components/tree/ExpansionControls";
import { useTreeStore } from "@/lib/genealogy/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { createPerson, deletePersons, fetchTreeRoot, getActiveTreeId, type PersonRelationType } from "@/lib/genealogy/api";
import type { TreeGraph } from "@/lib/genealogy/types";
import { CirclePlus, Settings2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { findDetachedPersonIds } from "@/lib/genealogy/graph-integrity";

export default function TreePage() {
  const queryClient = useQueryClient();
  const { rootId, setRoot, setInitialRoot } = useTreeStore();
  const { data: fullTree } = useQuery({ queryKey: ["tree-root", getActiveTreeId()], queryFn: fetchTreeRoot });
  const [showControls, setShowControls] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>([]);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [sex, setSex] = useState<"M" | "F" | "U">("U");
  const [relationType, setRelationType] = useState<PersonRelationType>("parent");
  const [relatedPersonId, setRelatedPersonId] = useState("");

  async function refreshPersonData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["tree"] }),
      queryClient.invalidateQueries({ queryKey: ["tree-root"] }),
      queryClient.invalidateQueries({ queryKey: ["persons"] }),
      queryClient.invalidateQueries({ queryKey: ["all-persons"] }),
      queryClient.invalidateQueries({ queryKey: ["search-adv"] }),
    ]);
  }

  const createMutation = useMutation({
    mutationFn: createPerson,
    onSuccess: async (person) => {
      await refreshPersonData();
      setInitialRoot(person.id);
      setCreateOpen(false);
      setFirstName("");
      setLastName("");
      setSex("U");
      setRelationType("parent");
      setRelatedPersonId("");
      toast.success(`${person.firstName} ${person.lastName} a été ajouté à l'arbre`);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Création impossible"),
  });

  const deleteMutation = useMutation({
    mutationFn: deletePersons,
    onSuccess: async (_, deletedIds) => {
      await refreshPersonData();
      if (deletedIds.includes(rootId)) {
        const graph = queryClient.getQueryData<TreeGraph>(["tree-root", getActiveTreeId()]);
        if (graph?.rootId) setInitialRoot(graph.rootId);
      }
      setSelectedPersonIds([]);
      setSelectionMode(false);
      setDeleteConfirmOpen(false);
      toast.success(`${deletedIds.length} personne${deletedIds.length > 1 ? "s" : ""} supprimée${deletedIds.length > 1 ? "s" : ""}`);
    },
    onError: async (error) => {
      await refreshPersonData();
      toast.error(error instanceof Error ? error.message : "Suppression impossible");
    },
  });

  function togglePersonSelection(id: string) {
    setSelectedPersonIds((ids) => (ids.includes(id) ? ids.filter((selectedId) => selectedId !== id) : [...ids, id]));
  }

  function cancelSelection() {
    setSelectionMode(false);
    setSelectedPersonIds([]);
  }

  function isDeletionSafe() {
    if (!fullTree) {
      toast.error("Le graphe complet n'est pas encore chargé");
      return false;
    }
    const detachedIds = findDetachedPersonIds(fullTree, selectedPersonIds);
    if (detachedIds.length) {
      const names = detachedIds
        .map((id) => fullTree.nodes.find((person) => person.id === id))
        .filter((person) => person)
        .map((person) => `${person!.firstName} ${person!.lastName}`);
      toast.error(`Suppression bloquée : cette action détacherait les personnes suivantes du reste de l'arbre : ${names.join(", ")}.`);
      return false;
    }
    return true;
  }

  const hasExistingPersons = !!fullTree?.nodes.length;

  return (
    <div className="relative h-[calc(100vh-96px)] w-full">
      <TreeCanvas
        selectionMode={selectionMode}
        selectedPersonIds={selectedPersonIds}
        onTogglePersonSelection={togglePersonSelection}
        onNodeClick={(id) => {
          if (selectionMode) return;
          if (id === rootId) return;
          setRoot(id);
          toast.success("Arbre recentré", { duration: 1200 });
        }}
      />

      <div className="absolute top-3 left-3 z-20 flex max-w-[calc(100%-5rem)] flex-wrap gap-2">
        <Button size="sm" variant="secondary" className="shadow-md" disabled={!fullTree} onClick={() => setCreateOpen(true)}>
          <CirclePlus className="h-4 w-4" />
          Ajouter
        </Button>
        {!selectionMode ? (
          <Button size="sm" variant="secondary" className="shadow-md" onClick={() => setSelectionMode(true)}>
            <Trash2 className="h-4 w-4" />
            Sélectionner
          </Button>
        ) : (
          <>
            <Button size="sm" variant="outline" className="shadow-md" onClick={cancelSelection}>
              Annuler ({selectedPersonIds.length})
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="shadow-md"
              disabled={selectedPersonIds.length === 0 || deleteMutation.isPending}
              onClick={() => {
                if (isDeletionSafe()) setDeleteConfirmOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" />
              Supprimer
            </Button>
          </>
        )}
      </div>

      {/* Bouton flottant pour ouvrir les options d'affichage */}
      <div className="absolute top-3 right-3 z-20">
        {!showControls ? (
          <Button size="sm" variant="secondary" className="shadow-md" onClick={() => setShowControls(true)}>
            <Settings2 className="h-4 w-4 mr-1.5" />
            Options
          </Button>
        ) : (
          <div className="w-64 max-w-[calc(100vw-24px)] relative">
            <Button
              size="icon"
              variant="ghost"
              className="absolute -top-1 -right-1 z-10 h-7 w-7 rounded-full bg-card border shadow"
              onClick={() => setShowControls(false)}
              aria-label="Fermer les options"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
            <ExpansionControls />
          </div>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajouter une personne</DialogTitle>
            <DialogDescription>
              {hasExistingPersons ? "Choisissez au moins une relation avec une personne déjà présente dans l'arbre." : "L'arbre est vide : cette première personne deviendra son point de départ."}
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              createMutation.mutate({
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                sex,
                ...(hasExistingPersons ? { relationType, relatedPersonId } : {}),
              });
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="new-person-first-name">Prénom</Label>
              <Input id="new-person-first-name" value={firstName} onChange={(event) => setFirstName(event.target.value)} required autoFocus />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-person-last-name">Nom</Label>
              <Input id="new-person-last-name" value={lastName} onChange={(event) => setLastName(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-person-sex">Sexe</Label>
              <select
                id="new-person-sex"
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={sex}
                onChange={(event) => setSex(event.target.value as "M" | "F" | "U")}
              >
                <option value="U">Non précisé</option>
                <option value="F">Féminin</option>
                <option value="M">Masculin</option>
              </select>
            </div>
            {hasExistingPersons && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="new-person-relation-type">Relation</Label>
                  <select
                    id="new-person-relation-type"
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={relationType}
                    onChange={(event) => setRelationType(event.target.value as PersonRelationType)}
                    required
                  >
                    <option value="parent">La personne créée est l’enfant de…</option>
                    <option value="child">La personne créée est le parent de…</option>
                    <option value="spouse">La personne créée est le conjoint de…</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-person-related-person">Personne liée</Label>
                  <select
                    id="new-person-related-person"
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={relatedPersonId}
                    onChange={(event) => setRelatedPersonId(event.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Choisir une personne
                    </option>
                    {fullTree?.nodes.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.firstName} {person.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={createMutation.isPending || !fullTree}>
                {createMutation.isPending ? "Création…" : "Créer la personne"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer les personnes sélectionnées ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action supprimera {selectedPersonIds.length} personne{selectedPersonIds.length > 1 ? "s" : ""} et ses liens familiaux. Elle est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (!isDeletionSafe()) return;
                deleteMutation.mutate(selectedPersonIds);
              }}
            >
              {deleteMutation.isPending ? "Suppression…" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

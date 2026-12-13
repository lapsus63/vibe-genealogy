import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createPersonLocationEvent, deletePersonLocationEvent, updatePersonLocationEvent } from "@/lib/genealogy/api";
import { chronologicalDateValue } from "@/lib/genealogy/dates";
import { geocodePlace } from "@/lib/genealogy/geocoding";
import type { EditablePersonEventType, PersonDetail, PersonEvent, PersonLocationEventInput } from "@/lib/genealogy/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Briefcase, Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";

type EventDialog = PersonEvent | "new" | "legacy-occupation" | null;

function eventTypeLabel(type: EditablePersonEventType): string {
  if (type === "RESIDENCE") return "Lieu de vie";
  if (type === "MIGRATION") return "Migration";
  return "Profession";
}

export function PersonLocationEventsEditor({ person }: { person: PersonDetail }) {
  const queryClient = useQueryClient();
  const [dialogEvent, setDialogEvent] = useState<EventDialog>(null);

  const refreshPerson = () => {
    queryClient.invalidateQueries({ queryKey: ["person", person.id] });
    queryClient.invalidateQueries({ queryKey: ["all-persons"] });
  };

  const saveMutation = useMutation({
    mutationFn: ({ eventId, payload }: { eventId?: string; payload: PersonLocationEventInput }) =>
      eventId ? updatePersonLocationEvent(person.id, eventId, payload) : createPersonLocationEvent(person.id, payload),
    onSuccess: (_, variables) => {
      refreshPerson();
      setDialogEvent(null);
      toast.success(variables.payload.type === "OCCUPATION" ? "Profession enregistrée" : variables.eventId ? "Lieu modifié" : "Lieu ajouté");
    },
    onError: () => toast.error("Impossible d'enregistrer cet évènement."),
  });

  const deleteMutation = useMutation({
    mutationFn: (eventId: string) => deletePersonLocationEvent(person.id, eventId),
    onSuccess: () => {
      refreshPerson();
      toast.success("Évènement supprimé");
    },
    onError: () => toast.error("Impossible de supprimer cet évènement."),
  });

  const events = person.events
    .filter((event) => event.type === "RESIDENCE" || event.type === "MIGRATION" || event.type === "OCCUPATION")
    .sort((a, b) => chronologicalDateValue(a.date) - chronologicalDateValue(b.date) || (a.date ?? "").localeCompare(b.date ?? ""));
  const legacyOccupation = events.some((event) => event.type === "OCCUPATION") ? undefined : person.occupation;

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Lieux de vie, migrations et professions</h2>
          <p className="text-sm text-muted-foreground">Ajoutez les étapes du parcours de vie dans l'ordre chronologique.</p>
        </div>
        <Button size="sm" onClick={() => setDialogEvent("new")}>
          <Plus className="mr-1 h-4 w-4" /> Ajouter
        </Button>
      </div>

      {events.length === 0 && !legacyOccupation ? (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">Aucun lieu, déplacement ou profession enregistré.</p>
      ) : (
        <ol className="space-y-2">
          {legacyOccupation && (
            <li className="flex items-start gap-3 rounded-md border p-3">
              <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-medium">{legacyOccupation}</span>
                  <span className="text-xs text-muted-foreground">Profession existante</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Convertissez-la en évènement pour pouvoir la dater et la modifier ici.</p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                title="Convertir en évènement"
                aria-label="Convertir en évènement"
                onClick={() => setDialogEvent("legacy-occupation")}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            </li>
          )}
          {events.map((event) => (
            <li key={event.id} className="flex items-start gap-3 rounded-md border p-3">
              {event.type === "OCCUPATION" ? <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="font-medium">{event.type === "OCCUPATION" ? event.description : event.place}</span>
                  <span className="text-xs text-muted-foreground">{eventTypeLabel(event.type as EditablePersonEventType)}</span>
                  {event.date && <span className="font-mono text-xs text-muted-foreground">{event.date}</span>}
                </div>
                {event.type === "OCCUPATION" && event.place && <p className="mt-1 text-sm text-muted-foreground">Lieu : {event.place}</p>}
                {event.description && event.type !== "OCCUPATION" && <p className="mt-1 text-sm text-muted-foreground">{event.description}</p>}
                {event.place && event.geo && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {event.geo.lat}, {event.geo.lng}
                  </p>
                )}
                {event.place && !event.geo && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Géolocalisation non calculée : {event.geoFailureReason || "lieu enregistré antérieurement; modifiez-le et enregistrez-le pour tenter le calcul."}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button type="button" size="icon" variant="ghost" className="h-8 w-8" title="Modifier l'évènement" aria-label="Modifier l'évènement" onClick={() => setDialogEvent(event)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  title="Supprimer l'évènement"
                  aria-label="Supprimer l'évènement"
                  disabled={deleteMutation.isPending}
                  onClick={() => {
                    if (window.confirm(`Supprimer « ${event.type === "OCCUPATION" ? event.description : event.place} » ?`)) deleteMutation.mutate(event.id);
                  }}
                >
                  {deleteMutation.isPending && deleteMutation.variables === event.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <Dialog open={dialogEvent !== null} onOpenChange={(open) => !open && setDialogEvent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogEvent === "new"
                ? "Ajouter un lieu, une migration ou une profession"
                : dialogEvent === "legacy-occupation"
                  ? "Convertir la profession existante en évènement"
                  : "Modifier un évènement de vie"}
            </DialogTitle>
            <DialogDescription>La date est facultative. Le lieu saisi est recherché auprès d’OpenStreetMap.</DialogDescription>
          </DialogHeader>
          {dialogEvent !== null && (
            <LocationEventForm
              key={dialogEvent === "new" || dialogEvent === "legacy-occupation" ? dialogEvent : dialogEvent.id}
              event={dialogEvent === "new" || dialogEvent === "legacy-occupation" ? undefined : dialogEvent}
              defaultType={dialogEvent === "legacy-occupation" ? "OCCUPATION" : undefined}
              defaultDescription={dialogEvent === "legacy-occupation" ? legacyOccupation : undefined}
              isSaving={saveMutation.isPending}
              onCancel={() => setDialogEvent(null)}
              onSave={(payload) => saveMutation.mutate({ eventId: dialogEvent === "new" || dialogEvent === "legacy-occupation" ? undefined : dialogEvent.id, payload })}
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function LocationEventForm({
  event,
  defaultType,
  defaultDescription,
  isSaving,
  onCancel,
  onSave,
}: {
  event?: PersonEvent;
  defaultType?: EditablePersonEventType;
  defaultDescription?: string;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (payload: PersonLocationEventInput) => void;
}) {
  const [type, setType] = useState<EditablePersonEventType>(event?.type === "OCCUPATION" ? "OCCUPATION" : event?.type === "MIGRATION" ? "MIGRATION" : (defaultType ?? "RESIDENCE"));
  const [date, setDate] = useState(event?.date ?? "");
  const [place, setPlace] = useState(event?.place ?? "");
  const [description, setDescription] = useState(event?.description ?? defaultDescription ?? "");
  const [validationError, setValidationError] = useState("");
  const [isGeocoding, setIsGeocoding] = useState(false);
  const isOccupation = type === "OCCUPATION";

  const handleSubmit = async (formEvent: React.FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    if (!isOccupation && !place.trim()) {
      setValidationError("Le lieu est obligatoire.");
      return;
    }
    if (isOccupation && !description.trim()) {
      setValidationError("La profession est obligatoire.");
      return;
    }
    setValidationError("");
    setIsGeocoding(true);
    const trimmedPlace = place.trim();
    const samePlace = trimmedPlace && event?.place?.trim().toLocaleLowerCase() === trimmedPlace.toLocaleLowerCase();
    const resolution = !trimmedPlace ? {} : event?.geo && samePlace ? { geo: event.geo } : await geocodePlace(trimmedPlace);
    onSave({
      type,
      date: date.trim() || undefined,
      place: trimmedPlace || undefined,
      geo: resolution.geo,
      geoFailureReason: resolution.geoFailureReason,
      description: description.trim() || undefined,
    });
    setIsGeocoding(false);
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="location-event-type">Type</Label>
          <Select value={type} onValueChange={(value) => setType(value as EditablePersonEventType)}>
            <SelectTrigger id="location-event-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="RESIDENCE">Lieu de vie</SelectItem>
              <SelectItem value="MIGRATION">Migration</SelectItem>
              <SelectItem value="OCCUPATION">Profession</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="location-event-date">Date</Label>
          <Input id="location-event-date" value={date} onChange={(inputEvent) => setDate(inputEvent.target.value)} placeholder="ex. 15/03/1945 ou 1945" />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor="location-event-place">Lieu{isOccupation ? " (facultatif)" : ""}</Label>
        <Input id="location-event-place" value={place} onChange={(inputEvent) => setPlace(inputEvent.target.value)} placeholder="Lyon, France" required={!isOccupation} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="location-event-description">{isOccupation ? "Profession / Métier" : "Description (facultative)"}</Label>
        {isOccupation ? (
          <Input id="location-event-description" value={description} onChange={(inputEvent) => setDescription(inputEvent.target.value)} placeholder="Ingénieur, institutrice…" required />
        ) : (
          <Textarea id="location-event-description" value={description} onChange={(inputEvent) => setDescription(inputEvent.target.value)} placeholder="Installation, études, déménagement…" rows={3} />
        )}
      </div>
      {isGeocoding && <p className="text-sm text-muted-foreground">Recherche des coordonnées du lieu…</p>}
      {validationError && <p className="text-sm text-destructive">{validationError}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" disabled={isSaving || isGeocoding}>
          {(isSaving || isGeocoding) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Enregistrer
        </Button>
      </div>
    </form>
  );
}

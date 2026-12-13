import { useEffect } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { chronologicalDateValue } from "@/lib/genealogy/dates";
import type { PersonEvent } from "@/lib/genealogy/types";

// Fix default marker icons (Vite doesn't resolve leaflet's asset URLs).
const icon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 6 });
  }, [map, points]);
  return null;
}

export function MigrationMap({ events }: { events: PersonEvent[] }) {
  const ordered = events
    .filter((event) => (event.type === "RESIDENCE" || event.type === "MIGRATION") && event.place?.trim())
    .sort((a, b) => chronologicalDateValue(a.date) - chronologicalDateValue(b.date) || (a.date ?? "").localeCompare(b.date ?? ""));
  const withGeo = ordered.filter((event) => event.geo);
  const points: [number, number][] = withGeo.map((event) => [event.geo!.lat, event.geo!.lng]);

  return (
    <div className="space-y-3">
      {points.length === 0 ? (
        <div className="grid h-64 place-items-center rounded-lg border bg-muted/30 text-sm text-muted-foreground">Aucun lieu géolocalisé pour cette personne.</div>
      ) : (
        <div className="relative z-0 h-[360px] w-full overflow-hidden rounded-lg border">
          <MapContainer center={points[0]} zoom={5} scrollWheelZoom className="h-full w-full">
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Polyline positions={points} pathOptions={{ color: "hsl(var(--primary))", weight: 3, dashArray: "6 6" }} />
            {withGeo.map((event, index) => (
              <Marker key={event.id} position={[event.geo!.lat, event.geo!.lng]} icon={icon}>
                <Popup>
                  <div className="text-xs">
                    <div className="font-semibold">
                      {index + 1}. {event.place}
                    </div>
                    <div className="text-muted-foreground">{event.date}</div>
                    {event.description && <div className="mt-1">{event.description}</div>}
                  </div>
                </Popup>
              </Marker>
            ))}
            <FitBounds points={points} />
          </MapContainer>
        </div>
      )}
      {ordered.length > 0 && (
        <ol className="space-y-2" aria-label="Lieux dans l'ordre chronologique">
          {ordered.map((event) => (
            <li key={event.id} className="rounded-md border p-3 text-sm">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-medium">{event.place}</span>
                <span className="font-mono text-xs text-muted-foreground">{event.date || "Date inconnue"}</span>
              </div>
              {event.geo ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Géolocalisé — {event.geo.lat}, {event.geo.lng}
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  Géolocalisation impossible : {event.geoFailureReason || "lieu enregistré antérieurement; modifiez-le et enregistrez-le pour tenter le calcul."}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

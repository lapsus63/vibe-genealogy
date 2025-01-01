import { useRef, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { exportFile, importFile, isDemoMode, reloadTree, type ExportFormat } from "@/lib/genealogy/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, Download, RotateCw } from "lucide-react";

const EXPORT_FORMATS: ExportFormat[] = ["yml", "gedcom", "json", "gefx"];

export default function ImportExportPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const queryClient = useQueryClient();

  async function handleFile(f: File) {
    setLoading(true);
    try {
      const res = await importFile(f);
      await queryClient.invalidateQueries({ queryKey: ["tree"] });
      await queryClient.invalidateQueries({ queryKey: ["tree-root"] });
      toast.success(`${res.imported} personnes importées`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import échoué");
    } finally {
      setLoading(false);
    }
  }

  async function handleExport(fmt: ExportFormat) {
    setExporting(fmt);
    try {
      await exportFile(fmt);
      toast.success(`Export ${fmt.toUpperCase()} téléchargé`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export échoué");
    } finally {
      setExporting(null);
    }
  }

  async function handleReload() {
    setReloading(true);
    try {
      const res = await reloadTree();
      await queryClient.invalidateQueries({ queryKey: ["tree"] });
      await queryClient.invalidateQueries({ queryKey: ["tree-root"] });
      await queryClient.invalidateQueries({ queryKey: ["persons"] });
      await queryClient.invalidateQueries({ queryKey: ["all-persons"] });
      await queryClient.invalidateQueries({ queryKey: ["search-adv"] });
      toast.success(`Arbre rechargé : ${res.persons} personnes, ${res.unions} unions`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Rechargement échoué");
    } finally {
      setReloading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6 space-y-4">
      <h1 className="text-xl font-bold">Import / Export</h1>

      {isDemoMode() && (
        <Card className="p-3 text-xs text-muted-foreground bg-muted/40">
          Mode démo : configurez <code>VITE_API_BASE_URL</code> pour activer l'import/export et le rechargement contre votre backend Spring Boot.
        </Card>
      )}

      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <RotateCw className="h-5 w-5" />
          <h2 className="font-semibold">Recharger depuis le disque</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Recharge la mémoire de l'arbre actif à partir du fichier source <code>tree.yml</code> présent sur le serveur.
        </p>
        <Button
          variant="outline"
          disabled={isDemoMode() || loading || reloading || exporting !== null}
          onClick={() => void handleReload()}
        >
          {reloading ? "Rechargement…" : "Recharger l'arbre actif"}
        </Button>
      </Card>

      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Upload className="h-5 w-5" />
          <h2 className="font-semibold">Importer un fichier</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Formats acceptés : <b>.yml</b> (source de vérité), <b>.ged</b> (GEDCOM 5.5.1),{" "}
          <b>.json</b>, <b>.gefx</b>.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".yml,.yaml,.ged,.gefx,.json,.xml"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        <Button onClick={() => inputRef.current?.click()} disabled={loading || reloading || exporting !== null}>
          {loading ? "Import…" : "Choisir un fichier"}
        </Button>
      </Card>

      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          <h2 className="font-semibold">Exporter</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {EXPORT_FORMATS.map((fmt) => (
            <Button
              key={fmt}
              variant="outline"
              disabled={isDemoMode() || loading || reloading || exporting !== null}
              onClick={() => handleExport(fmt)}
            >
              {exporting === fmt ? "…" : fmt.toUpperCase()}
            </Button>
          ))}
        </div>
      </Card>
    </div>
  );
}


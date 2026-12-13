import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/genealogy/auth-context";
import { createTree, fetchTrees, getActiveTreeId, isDemoMode, reloadTree, setActiveTreeId, type TreeSummary } from "@/lib/genealogy/api";
import { Button } from "@/components/ui/button";
import { TreePine, Search, Upload, LogOut, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

class PageErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Erreur d'affichage de la page", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="grid min-h-[50vh] place-content-center gap-3 p-6 text-center">
          <p className="text-sm text-destructive">Une erreur a empêché l’affichage de cette page.</p>
          <button type="button" className="mx-auto rounded-md border px-3 py-2 text-sm hover:bg-muted" onClick={() => window.location.reload()}>
            Recharger la page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AuthenticatedLayout() {
  const { ready, session, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const [activeTreeId, setActiveTreeIdState] = useState<string | null>(() => getActiveTreeId());
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (ready && !session) navigate("/login");
  }, [ready, session, navigate]);

  const { data: trees = [] } = useQuery({
    queryKey: ["trees"],
    queryFn: fetchTrees,
    enabled: !!session && !isDemoMode(),
  });

  useEffect(() => {
    if (!trees.length) return;
    const current = getActiveTreeId();
    const stillValid = current && trees.some((t) => t.id === current);
    if (!stillValid) {
      const preferred = trees.find((t) => t.slug === "default") ?? trees[0];
      setActiveTreeId(preferred.id);
      setActiveTreeIdState(preferred.id);
      void queryClient.invalidateQueries({ queryKey: ["tree"] });
      void queryClient.invalidateQueries({ queryKey: ["tree-root"] });
    } else if (current !== activeTreeId) {
      setActiveTreeIdState(current);
    }
  }, [trees, activeTreeId, queryClient]);

  async function onTreeChange(treeId: string) {
    setActiveTreeId(treeId);
    setActiveTreeIdState(treeId);
    await queryClient.invalidateQueries({ queryKey: ["tree"] });
    await queryClient.invalidateQueries({ queryKey: ["tree-root"] });
    await queryClient.invalidateQueries({ queryKey: ["persons"] });
  }

  async function onCreateTree() {
    const slug = window.prompt("Identifiant de l'arbre (slug)", "famille");
    if (!slug) return;
    const name = window.prompt("Nom affiché", slug) ?? slug;
    try {
      const created: TreeSummary = await createTree(slug, name);
      await queryClient.invalidateQueries({ queryKey: ["trees"] });
      await onTreeChange(created.id);
      toast.success(`Arbre « ${created.name} » créé`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Création échouée");
    }
  }

  async function onReloadTree() {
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

  if (!ready || !session) {
    return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Chargement…</div>;
  }

  const links = [
    { to: "/tree", label: "Arbre", icon: TreePine },
    { to: "/search", label: "Recherche", icon: Search },
    { to: "/import-export", label: "Import/Export", icon: Upload },
  ] as const;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b bg-card/80 backdrop-blur px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <TreePine className="h-5 w-5 shrink-0 text-primary" />
          <span className="truncate text-sm font-semibold">Arbre généalogique</span>
          {!isDemoMode() && trees.length > 0 && (
            <select
              className="ml-2 max-w-[10rem] truncate rounded-md border bg-background px-2 py-1 text-xs"
              value={activeTreeId ?? trees[0]?.id ?? ""}
              onChange={(e) => void onTreeChange(e.target.value)}
              aria-label="Arbre actif"
            >
              {trees.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          {!isDemoMode() && (
            <Button variant="ghost" size="sm" className="text-xs px-2" title="Créer un nouvel arbre" aria-label="Créer un nouvel arbre" onClick={() => void onCreateTree()}>
              +
            </Button>
          )}
          {!isDemoMode() && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs px-2"
              title="Recharger l'arbre actif depuis le disque (tree.yml)"
              aria-label="Recharger l'arbre"
              disabled={reloading}
              onClick={() => void onReloadTree()}
            >
              <RotateCw className={cn("h-3.5 w-3.5", reloading && "animate-spin")} />
            </Button>
          )}
        </div>
        <div className="flex items-center gap-1">
          <span className="hidden text-xs text-muted-foreground sm:inline mr-2">{session.identifier}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              await logout();
            }}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <nav className="flex items-center gap-1 overflow-x-auto border-b bg-card/60 px-2 py-1">
        {links.map((l) => {
          const Icon = l.icon;
          const active = pathname.startsWith(l.to);
          return (
            <Link
              key={l.to}
              to={l.to}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {l.label}
            </Link>
          );
        })}
      </nav>

      <main className="flex-1 min-h-0">
        <PageErrorBoundary key={pathname}>
          <Outlet />
        </PageErrorBoundary>
      </main>
    </div>
  );
}

import { useEffect } from "react";
import { useAuth } from "@/lib/genealogy/auth-context";
import { Card } from "@/components/ui/card";
import { TreePine } from "lucide-react";

export default function LoginPage() {
  const { ready, session, login } = useAuth();

  useEffect(() => {
    // If Keycloak is ready and we are not authenticated, redirect to Keycloak login
    if (ready && !session) {
      login();
    }
  }, [ready, session, login]);

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-background to-muted p-4">
      <Card className="w-full max-w-sm p-6 space-y-5">
        <div className="flex items-center gap-2">
          <TreePine className="h-6 w-6 text-primary" />
          <h1 className="text-lg font-semibold">Arbre généalogique</h1>
        </div>
        <p className="text-sm text-muted-foreground text-center">
          {ready ? "Redirection vers Keycloak…" : "Initialisation de l'authentification…"}
        </p>
      </Card>
    </div>
  );
}

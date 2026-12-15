"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, createContext, useContext, ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";

export type DemoRole = "citizen" | "officer" | "admin" | "reviewer";

interface ActorContextValue {
  actor: string;
  role: DemoRole;
  setActor: (id: string, role: DemoRole) => void;
}

const ActorContext = createContext<ActorContextValue | null>(null);

export function useActor() {
  const ctx = useContext(ActorContext);
  if (!ctx) throw new Error("useActor must be used within Providers");
  return ctx;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  const [actor, setActorState] = useState("CIT-201");
  const [role, setRoleState] = useState<DemoRole>("citizen");

  const setActor = (id: string, newRole: DemoRole) => {
    setActorState(id);
    setRoleState(newRole);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ActorContext.Provider value={{ actor, role, setActor }}>
        <ToastProvider>{children}</ToastProvider>
      </ActorContext.Provider>
    </QueryClientProvider>
  );
}

"use client";

import { useUser } from "@clerk/nextjs";
import {
  type PaginatedQueryItem,
  useConvexAuth,
  useMutation,
  useQuery,
} from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { getErrorMessage } from "@/lib/format";
import { LOANS_PER_PAGE, TOOLS_PER_PAGE } from "@/lib/pageSizes";
import { type PagedQuery, usePagedQuery } from "@/lib/usePagedQuery";
import { api } from "../../convex/_generated/api";

export type CatalogTool = PaginatedQueryItem<typeof api.tools.listCatalog>;
export type Loan = PaginatedQueryItem<typeof api.loans.listMyRequests>;

interface ToastState {
  message: string;
  isError: boolean;
}

interface AppContextValue {
  viewer: "loading" | "guest" | "member";
  isAuthenticated: boolean;
  me: FunctionReturnType<typeof api.users.getMe> | undefined;
  navCounts: FunctionReturnType<typeof api.users.getNavCounts> | undefined;
  allTools: PagedQuery<CatalogTool>;
  myTools: PagedQuery<CatalogTool>;
  incomingRequests: PagedQuery<Loan>;
  myRequests: PagedQuery<Loan>;
  toast: ToastState | null;
  syncError: string | null;
  notify: (message: string, isError?: boolean) => void;
  dismissToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useAppShell() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppShell must be used inside AppProvider");
  }
  return ctx;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { isSignedIn, isLoaded } = useUser();
  const { isAuthenticated } = useConvexAuth();
  const syncCurrentUser = useMutation(api.users.syncCurrentUser);
  const syncedRef = useRef(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const viewer = !isLoaded ? "loading" : isSignedIn ? "member" : "guest";
  useEffect(() => {
    if (viewer !== "loading") document.documentElement.dataset.viewer = viewer;
  }, [viewer]);

  useEffect(() => {
    if (!isAuthenticated) {
      syncedRef.current = false;
      return;
    }
    if (syncedRef.current) return;
    syncedRef.current = true;
    syncCurrentUser({}).catch((err) => {
      syncedRef.current = false;
      setSyncError(getErrorMessage(err));
    });
  }, [isAuthenticated, syncCurrentUser]);

  // Everything loads in one batch as soon as the session is ready, and stays loaded so switching pages is instant.
  const args = isAuthenticated ? {} : "skip";
  const me = useQuery(api.users.getMe, args);
  const navCounts = useQuery(api.users.getNavCounts, args);
  const allTools = usePagedQuery(api.tools.listCatalog, args, TOOLS_PER_PAGE);
  const myTools = usePagedQuery(
    api.tools.listCatalog,
    isAuthenticated ? { mine: true } : "skip",
    TOOLS_PER_PAGE,
  );
  const incomingRequests = usePagedQuery(
    api.loans.listIncomingRequests,
    args,
    LOANS_PER_PAGE,
  );
  const myRequests = usePagedQuery(
    api.loans.listMyRequests,
    args,
    LOANS_PER_PAGE,
  );

  return (
    <AppContext.Provider
      value={{
        viewer,
        isAuthenticated,
        me,
        navCounts,
        allTools,
        myTools,
        incomingRequests,
        myRequests,
        toast,
        syncError,
        notify,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

import { Suspense } from "react";
import { AdminFromUrl, AdminView } from "@/components/AdminView";
import { AuthGate } from "@/components/AuthGate";

export default function AdminPage() {
  return (
    <AuthGate title="Sign in as an admin">
      <Suspense fallback={<AdminView />}>
        <AdminFromUrl />
      </Suspense>
    </AuthGate>
  );
}

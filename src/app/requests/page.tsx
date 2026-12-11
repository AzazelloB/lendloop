import { Suspense } from "react";
import { AuthGate } from "@/components/AuthGate";
import { RequestsFromUrl, RequestsView } from "@/components/RequestsView";

export default function RequestsPage() {
  return (
    <AuthGate title="Sign in to view your requests">
      <Suspense fallback={<RequestsView />}>
        <RequestsFromUrl />
      </Suspense>
    </AuthGate>
  );
}

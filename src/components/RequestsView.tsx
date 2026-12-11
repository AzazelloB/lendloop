"use client";

import { useSearchParams } from "next/navigation";
import { useAppShell } from "@/components/AppContext";
import { IncomingRequests } from "@/components/IncomingRequests";
import { MyRequests } from "@/components/MyRequests";
import { PageFrame } from "@/components/PageFrame";
import { ViewTabs } from "@/components/ViewTabs";

export function RequestsView({ mine = false }: { mine?: boolean }) {
  const { navCounts } = useAppShell();

  return (
    <PageFrame
      title={
        <ViewTabs
          active={mine ? "mine" : null}
          tabs={[
            {
              label: "Incoming requests",
              value: null,
              count: navCounts?.pendingIncoming,
              isUrgent: true,
            },
            { label: "My requests", value: "mine", count: navCounts?.requests },
          ]}
        />
      }
    >
      {mine ? <MyRequests /> : <IncomingRequests />}
    </PageFrame>
  );
}

export function RequestsFromUrl() {
  return <RequestsView mine={useSearchParams().get("view") === "mine"} />;
}

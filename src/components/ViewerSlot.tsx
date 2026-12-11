"use client";

import type { ReactNode } from "react";
import { useAppShell } from "@/components/AppContext";

// Until Clerk loads, both versions are in the static HTML and the boot script's data-viewer decides which one shows.
export function ViewerSlot({
  guest,
  member,
}: {
  guest?: ReactNode;
  member?: ReactNode;
}) {
  const { viewer } = useAppShell();
  const isLoading = viewer === "loading";

  return (
    <>
      {viewer !== "member" && (
        <div className={isLoading ? "contents member:hidden" : "contents"}>
          {guest}
        </div>
      )}
      {viewer !== "guest" && (
        <div className={isLoading ? "contents guest:hidden" : "contents"}>
          {member}
        </div>
      )}
    </>
  );
}

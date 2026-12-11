"use client";

import { useMutation } from "convex/react";
import { useAppShell } from "@/components/AppContext";
import { Button } from "@/components/Button";
import { getErrorMessage } from "@/lib/format";
import { updatePages } from "@/lib/updatePages";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export function RemoveTool({
  tool,
  onClose,
}: {
  tool: { _id: Id<"tools">; name: string };
  onClose: () => void;
}) {
  const { notify } = useAppShell();
  const removeTool = useMutation(api.tools.remove).withOptimisticUpdate(
    (store, { toolId }) =>
      updatePages(store, api.tools.listCatalog, (tools) =>
        tools.filter((item) => item._id !== toolId),
      ),
  );

  async function handleRemove() {
    onClose();
    try {
      await removeTool({ toolId: tool._id });
      notify(`Removed "${tool.name}".`);
    } catch (err) {
      notify(getErrorMessage(err), true);
    }
  }

  return (
    <>
      <span className="truncate text-sm font-medium text-ink">
        Remove this tool?
      </span>
      <div className="flex shrink-0 gap-1.5">
        <Button onClick={onClose}>Keep</Button>
        <Button variant="danger" onClick={handleRemove}>
          Remove
        </Button>
      </div>
    </>
  );
}

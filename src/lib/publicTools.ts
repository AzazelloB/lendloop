import { fetchQuery } from "convex/nextjs";
import type { FunctionReturnType } from "convex/server";
import { cacheLife } from "next/cache";
import { TOOLS_PER_PAGE } from "@/lib/pageSizes";
import { api } from "../../convex/_generated/api";

export type PublicToolsPage = FunctionReturnType<typeof api.tools.listPublic>;

// Puts the first page of the board in the static HTML. The browser then takes over with a live query.
export async function getPublicTools(): Promise<PublicToolsPage | null> {
  "use cache";
  cacheLife("minutes");
  try {
    return await fetchQuery(api.tools.listPublic, {
      paginationOpts: { numItems: TOOLS_PER_PAGE, cursor: null },
    });
  } catch {
    return null;
  }
}

import { Suspense } from "react";
import { MemberTools } from "@/components/MemberTools";
import { PublicBoard } from "@/components/PublicBoard";
import { ToolsView } from "@/components/ToolsView";
import { ViewerSlot } from "@/components/ViewerSlot";
import { getPublicTools } from "@/lib/publicTools";

export default async function HomePage() {
  const firstPage = await getPublicTools();

  return (
    <ViewerSlot
      guest={<PublicBoard firstPage={firstPage} />}
      member={
        <Suspense fallback={<ToolsView />}>
          <MemberTools />
        </Suspense>
      }
    />
  );
}

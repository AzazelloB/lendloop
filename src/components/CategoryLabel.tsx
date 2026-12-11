import {
  Box,
  Car,
  Sprout,
  Tent,
  UtensilsCrossed,
  Wrench,
  Zap,
} from "lucide-react";
import { formatCategory } from "@/lib/format";
import type { ToolCategory } from "../../convex/lib/constants";

const CATEGORY_ICON: Record<ToolCategory, typeof Wrench> = {
  power_tools: Zap,
  garden: Sprout,
  kitchen: UtensilsCrossed,
  camping: Tent,
  automotive: Car,
  hand_tools: Wrench,
  other: Box,
};

export function CategoryIcon({ category }: { category: ToolCategory }) {
  const Icon = CATEGORY_ICON[category];
  return <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />;
}

export function CategoryLabel({ category }: { category: ToolCategory }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-ink-secondary">
      <CategoryIcon category={category} />
      {formatCategory(category)}
    </span>
  );
}

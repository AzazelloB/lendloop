import type { ReactNode } from "react";

export const TOOL_GRID_CLASS =
  "grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 @7xl:grid-cols-4 gap-4";
export const LOAN_GRID_CLASS = "grid grid-cols-1 @4xl:grid-cols-2 gap-4";

export function PageFrame({
  title,
  toolbar,
  children,
}: {
  title: ReactNode;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="flex shrink-0 flex-col gap-4 border-b border-line-card px-6 py-4">
        {typeof title === "string" ? (
          <h1 className="text-lg font-semibold tracking-tight text-ink">
            {title}
          </h1>
        ) : (
          title
        )}
        {toolbar}
      </header>
      <div className="@container min-h-0 flex-1 overflow-y-auto p-6">
        {children}
      </div>
    </div>
  );
}

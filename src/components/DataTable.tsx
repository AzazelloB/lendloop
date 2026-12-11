import type { ReactNode } from "react";

export function DataTable({
  columns,
  isLoading,
  children,
}: {
  columns: string[];
  isLoading: boolean;
  children: ReactNode;
}) {
  if (isLoading) {
    return (
      <div className="h-96 rounded-xl border border-line-card bg-card animate-pulse" />
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-line-card bg-card">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line-card text-xs text-ink-muted">
          <tr>
            {columns.map((column) => (
              <th key={column} className="px-4 py-2.5 last:text-right">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-card">{children}</tbody>
      </table>
    </div>
  );
}

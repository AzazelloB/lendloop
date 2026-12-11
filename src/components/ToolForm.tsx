"use client";

import { useMutation } from "convex/react";
import { type FormEvent, useState } from "react";
import { type CatalogTool, useAppShell } from "@/components/AppContext";
import { Button } from "@/components/Button";
import {
  CATEGORY_OPTIONS,
  CONDITION_OPTIONS,
  getErrorMessage,
} from "@/lib/format";
import { INPUT_CLASS } from "@/lib/formStyles";
import { useEscape } from "@/lib/useEscape";
import { api } from "../../convex/_generated/api";
import type { ToolCategory, ToolCondition } from "../../convex/lib/constants";

export function ToolForm({
  tool,
  onClose,
}: {
  tool?: CatalogTool;
  onClose: () => void;
}) {
  const { notify } = useAppShell();
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);

  const [name, setName] = useState(tool?.name ?? "");
  const [category, setCategory] = useState<ToolCategory>(
    tool?.category ?? "power_tools",
  );
  const [condition, setCondition] = useState<ToolCondition>(
    tool?.condition ?? "good",
  );
  const [description, setDescription] = useState(tool?.description ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEscape(onClose);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const fields = { name, category, condition, description };
    try {
      if (tool) await updateTool({ toolId: tool._id, ...fields });
      else await createTool(fields);
      notify(tool ? "Changes saved." : "Tool listed.");
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex h-full flex-col gap-2">
      <input
        type="text"
        aria-label="Tool name"
        placeholder="Tool name"
        // biome-ignore lint/a11y/noAutofocus: Opens in response to a click, so focus belongs in the form.
        autoFocus
        required
        minLength={2}
        maxLength={80}
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={`${INPUT_CLASS} h-8 shrink-0 font-medium`}
      />

      <div className="grid shrink-0 grid-cols-2 gap-2">
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as ToolCategory)}
          className={`${INPUT_CLASS} h-8`}
        >
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Condition"
          value={condition}
          onChange={(e) => setCondition(e.target.value as ToolCondition)}
          className={`${INPUT_CLASS} h-8`}
        >
          {CONDITION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <textarea
        aria-label="Description"
        placeholder="Short description: what's included, pickup notes"
        required
        minLength={5}
        maxLength={500}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className={`${INPUT_CLASS} min-h-0 flex-1 resize-none py-1.5`}
      />

      <div className="mt-1 flex h-8 shrink-0 items-center justify-end gap-1.5">
        {error && (
          <p
            role="alert"
            title={error}
            className="mr-auto line-clamp-2 text-xs text-rose-700 dark:text-rose-400"
          >
            {error}
          </p>
        )}
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={submitting}>
          {tool ? "Save" : "List tool"}
        </Button>
      </div>
    </form>
  );
}

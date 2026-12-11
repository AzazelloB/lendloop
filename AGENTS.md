<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Engineering Guidelines

### Linting, Formatting & TypeScript

- Use **Biome** (`bun run check`, `bun run format`) for all linting and formatting. Run `bun run check` and `bun run typecheck` after code edits.
- Never use `any` (enforced by Biome `noExplicitAny: "error"`). Prefer strict types, `unknown` with narrowing, or generated Convex types.
- Keep files small, cohesive, and well-structured; split large components or backend modules by responsibility.

### Testing Policy

- Never create unit tests unless explicitly requested by the user.
- Do not run unit tests during normal edits. Unit tests run automatically in the git pre-commit hook (`.githooks/pre-commit`).

### Styling (Tailwind CSS)

- Use standard Tailwind utility classes and theme tokens defined in `src/app/globals.css` (`@theme inline`).
- Avoid arbitrary Tailwind bracket values (square-bracket sizing, spacing, or inline CSS-variable utilities). Extend the theme in `src/app/globals.css` instead of scattering arbitrary values.
- Custom or inline CSS is permitted only on rare occasions where a unique component genuinely needs it.

### UI Conventions

- Icons come from `lucide-react` only.
- Never use decorative status dots next to text or inside pills. Convey status with text, color, or an icon.
- Category icons always appear directly beside their category label, using `CategoryLabel` or `CategoryIcon`.
- No modals for app features: forms and confirmations open inside the card they belong to.
- Color means status or action only. Category and condition stay neutral.
- Swapping content in place (inline forms, errors, loading states) must not change the size of its container.
- User-provided text must survive maximum length and unbroken strings (`truncate`, `line-clamp-*`, `wrap-anywhere`).
- Paginate every list that can grow in Convex (`paginationOptsValidator` with `.paginate()` on an index), and render it with `usePagedQuery` and `PagedList`. Never `.collect()` a whole table in a public query, and never filter pages after fetching them.

### Comments & Copy

- Do not write comments explaining obvious code, function headers, or section dividers. Comments are permitted only on rare occasions for unique, non-obvious logic (1 to 2 lines explaining what it does and why).
- Never use em dashes (`—`) anywhere in UI copy, code comments, email templates, or documentation. Use commas, colons, parentheses, or short separate sentences instead.
- Never use middots (`·`) as inline separators in UI copy, labels, metadata rows, or documentation. Use flex gap spacing, separate elements, or plain text instead.
- Never use Unicode arrow characters (`→`, `←`, `↔`, `⇒`, `⇐`) in UI copy, date ranges, labels, or documentation. Use plain words like "to" or UI icons instead.

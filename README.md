# LendLoop

**Borrow what you need. Lend what you don't.**

A neighborhood tool-lending board built with Next.js (App Router), TypeScript, Clerk, Convex, and n8n.

**[Live demo](https://lendloop-omega-seven.vercel.app)**: sign up with any email to lend and borrow. The neighbors are demo data. Admin access is shared privately, because admins can remove listings and see members' emails.

## Architecture

```mermaid
flowchart LR
    Browser["Next.js + Clerk"] -->|"Queries and mutations"| Convex
    Convex -->|"Loan events (signed)"| N8N["n8n workflows"]
    N8N -->|"Overdue loans, reminder status, errors (signed)"| Convex
    N8N --> Mail["Gmail or SMTP"]
```

- `src/`: static Next.js pages. The public board is in the HTML, refreshed every minute. Everything else comes from live, cursor-paginated Convex queries.
- `convex/`: schema, business rules, roles, and the HTTP endpoints n8n calls.
- `n8n/workflows/`: exported workflows.
  - `01`: emails the lender or borrower when a request is created or changes status.
  - `02`: runs daily at 09:00 UTC, emails borrowers with overdue tools, and records each result on the loan.
  - `03`: reports failed runs of `01` and `02` to Convex and emails the admin.

### Booking rules

Every status change goes through one state machine, `convex/lib/loanMachine.ts`. It decides who can do what and when, and the UI shows only the actions it allows.

```mermaid
stateDiagram-v2
    [*] --> Pending: borrower requests
    Pending --> Approved: owner approves
    Pending --> Declined: owner declines
    Pending --> Cancelled: borrower cancels
    Approved --> Declined: owner cancels before handover
    Approved --> Cancelled: borrower cancels before handover
    Approved --> Returned: owner or admin, once it has started
```

Overdue, expired, and similar states are worked out from the dates, so they are never out of sync. A tool that is overdue cannot be approved for anyone else until it is returned.

## Local Setup

You need Bun, a Clerk app, a Convex account, and Docker (or n8n Cloud).

### 1. Clerk

```bash
bun install
cp .env.example .env.local
```

Add your publishable key to `.env.local`. In the Clerk dashboard, activate the Convex integration, then open Sessions and set the custom session token to:

```json
{
  "aud": "convex",
  "name": "{{user.full_name}}",
  "email": "{{user.primary_email_address}}",
  "email_verified": "{{user.email_verified}}"
}
```

### 2. Convex

Run `bunx convex dev`, then set the Convex variables from the table below with `bunx convex env set NAME value`. Generate each secret with `openssl rand -hex 32`.

To erase members who delete their account, add a webhook in the Clerk dashboard that sends `user.deleted` to `https://<deployment>.convex.site/clerk-webhook`, and set its signing secret as `CLERK_WEBHOOK_SIGNING_SECRET`.

### 3. n8n

```bash
cp .env.n8n.example .env.n8n   # fill in both values first
docker compose up -d
docker compose exec n8n n8n import:workflow --separate --input=/workflows
```

At `http://localhost:5678` (or in n8n Cloud, importing the files by hand):

1. Create two JWT credentials (passphrase, HS256): `LendLoop Webhook JWT` with `N8N_WEBHOOK_SECRET`, and `LendLoop Convex API JWT` with `CONVEX_N8N_API_SECRET`.
2. Create a Gmail credential. To stay fully local, swap the Gmail nodes for Send Email nodes using SMTP host `mailpit`, port `1025`, with SSL/TLS off and STARTTLS disabled. Mail appears at `http://localhost:8025`.
3. Attach the credentials. Set your `.convex.site` URL in `02` and `03`, and the admin address in `03`.
4. Choose `03` as the error workflow in the settings of `01` and `02`, then publish all three.

Convex must be able to reach n8n. Point a tunnel at port `5680`, for example `cloudflared tunnel --url http://localhost:5680`, and use its address as `WEBHOOK_URL`. That port serves only the one webhook Convex calls. Never tunnel `5678`: it is the n8n editor.

### 4. Run and seed

```bash
bun run dev
bunx convex run seed:seedDemoData '{"forEmail":"you@example.com"}'
```

Sign in once before seeding. The seed adds neighbors, tools, and loans in every state around your account, and can be rerun to reset them. The neighbors are demo members with addresses that cannot receive mail, so the app skips their emails.

### 5. Test

```bash
bun run test
```

The tests run the real Convex functions in memory. They cover permissions, data privacy, booking rules, account deletion, n8n signatures, and reminder retries, and also run before every commit.

## Environment Variables

| Variable                            | Location     | Purpose                                |
| ----------------------------------- | ------------ | -------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk frontend key                     |
| `CONVEX_DEPLOYMENT`                 | `.env.local` | Written by `convex dev`                |
| `NEXT_PUBLIC_CONVEX_URL`            | `.env.local` | Written by `convex dev`                |
| `CLERK_JWT_ISSUER_DOMAIN`           | Convex       | Clerk issuer URL                       |
| `ADMIN_EMAILS`, `ADMIN_CLERK_IDS`   | Convex       | Comma-separated admins                 |
| `CLERK_WEBHOOK_SIGNING_SECRET`      | Convex       | Verifies account deletions from Clerk  |
| `N8N_REQUEST_WEBHOOK_URL`           | Convex       | `<n8n>/webhook/lendloop-request-event` |
| `N8N_WEBHOOK_SECRET`                | Convex, n8n  | Signs Convex to n8n calls              |
| `CONVEX_N8N_API_SECRET`             | Convex, n8n  | Signs n8n to Convex calls              |
| `WEBHOOK_URL`, `N8N_ENCRYPTION_KEY` | `.env.n8n`   | Public n8n URL, credential encryption  |

## Security and Data Minimization

**Access**

- Apart from the public board, every Convex function checks identity, ownership, and role on the server.
- Admins are listed only in the server settings. Nothing is stored per user, so removing someone there revokes their access.
- The admin Activity tab records who approved, declined, cancelled, or returned a loan, removed a listing, or changed a Trusted Lender.
- Each member can send 10 borrow requests a day, because every request emails a lender.

**Personal data**

- Signed-out visitors receive only the name and category of available tools.
- Only admins see members' emails and raw delivery errors, which can quote an address. A member without a name is shown as "Neighbor", never as part of their email.
- n8n receives only what it needs to write each message. It deletes the data of successful runs. Failed runs are kept for debugging, for three days in the Docker setup.
- Deleting an account in Clerk erases the name, email, and listing descriptions, removes the listings, and closes bookings that have not started. The activity log stores only IDs, so the name disappears there too. A tool that is still out stays on loan until it is marked returned.

**Automation**

- Calls are signed in both directions, each with its own secret. The five-minute HS256 token covers the body, and calls to Convex are also tied to one endpoint, issuer, and audience.
- Every event has an idempotency key. Convex records a repeated report once, and n8n skips an event it has already emailed.
- Secrets live in environment variables and n8n credentials. The exported workflows contain placeholders.

**Browser**

- A content security policy allows only this app, Clerk, and Convex, and no other site can embed the pages. Inline scripts stay allowed because the pages are static and cannot carry a per-request nonce.

## Production Changes

- Run n8n with Postgres and queue mode behind TLS, and use production Clerk and Convex instances.
- Send mail from a verified domain through a transactional provider.
- Keep secrets in a managed store and support two active keys during rotation.
- Add rate limits to the remaining mutations and the HTTP endpoints.
- Set a retention period for old loans and activity records.
- Send logs to a monitoring service and alert on repeated automation failures.

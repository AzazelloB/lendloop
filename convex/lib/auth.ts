import type { UserIdentity } from "convex/server";
import { ConvexError } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type AuthCtx = QueryCtx | MutationCtx;
export type CurrentUser = Doc<"users"> & { role: "admin" | "user" };

function readList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

// The server settings are the only source of admin rights. Nothing is stored, so removing someone there revokes access.
export function getRole(
  clerkId: string,
  verifiedEmail: string | undefined,
): CurrentUser["role"] {
  const isAdmin =
    readList(process.env.ADMIN_CLERK_IDS).includes(clerkId.toLowerCase()) ||
    (!!verifiedEmail &&
      readList(process.env.ADMIN_EMAILS).includes(verifiedEmail.toLowerCase()));
  return isAdmin ? "admin" : "user";
}

// Other members see this name, so it must never fall back to any part of the email address.
export function extractDisplayName(identity: UserIdentity): string {
  const fullName = [identity.givenName, identity.familyName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return (
    identity.name?.trim() || fullName || identity.nickname?.trim() || "Neighbor"
  );
}

export async function getCurrentUserOrNull(
  ctx: AuthCtx,
): Promise<CurrentUser | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .unique();
  if (!user || user.deletedAt) return null;

  const verifiedEmail = identity.emailVerified ? identity.email : undefined;
  return { ...user, role: getRole(identity.subject, verifiedEmail) };
}

export async function requireCurrentUser(ctx: AuthCtx): Promise<CurrentUser> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError("Authentication required");
  const user = await getCurrentUserOrNull(ctx);
  if (!user) {
    throw new ConvexError("User profile is initializing. Try again shortly.");
  }
  return user;
}

export async function requireAdmin(ctx: AuthCtx): Promise<CurrentUser> {
  const user = await requireCurrentUser(ctx);
  if (user.role !== "admin") {
    throw new ConvexError("Forbidden: admin role required");
  }
  return user;
}

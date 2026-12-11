"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import type { ReactNode } from "react";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

export function Providers({ children }: { children: ReactNode }) {
  if (!convex || !clerkPublishableKey) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-line-panel bg-panel p-6">
          <h1 className="text-base font-semibold text-ink">
            Missing environment variables
          </h1>
          <p className="mt-2 text-xs text-ink-secondary">
            Set <code className="font-mono">NEXT_PUBLIC_CONVEX_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code>{" "}
            in <code className="font-mono">.env.local</code>.
          </p>
        </div>
      </main>
    );
  }

  return (
    <ClerkProvider publishableKey={clerkPublishableKey} telemetry={false}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}

"use client";

import { SignInButton } from "@clerk/nextjs";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import { ViewerSlot } from "@/components/ViewerSlot";

export function AuthGate({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <ViewerSlot
      guest={
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="flex w-full max-w-xs flex-col items-center gap-4 text-center">
            <Lock className="h-5 w-5 text-ink-muted" />
            <h1 className="text-base font-semibold text-ink">{title}</h1>
            <SignInButton mode="modal">
              <Button variant="primary">Sign in to lend or borrow</Button>
            </SignInButton>
          </div>
        </div>
      }
      member={children}
    />
  );
}

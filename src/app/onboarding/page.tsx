"use client";

import { useRouter } from "next/navigation";
import { saveSettings } from "@/lib/storage";
import { Button } from "@/components/ui";

// Placeholder until step 2 (priority picker).
export default function OnboardingPage() {
  const router = useRouter();
  return (
    <div className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <h1 className="text-[28px] font-semibold">What does good sound like to you?</h1>
        <p className="mt-2 text-muted">The priority picker arrives in step 2.</p>
        <Button
          className="mt-6"
          onClick={() => {
            saveSettings({
              onboarded: true,
              priorities: ["setup-first", "get-to-the-point", "name-the-feeling"],
            });
            router.replace("/");
          }}
        >
          Continue
        </Button>
      </div>
    </div>
  );
}

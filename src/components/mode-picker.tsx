"use client";

import { useOptimistic, useTransition } from "react";
import type { Mode } from "@/lib/rules.ts";
import { ModeOptions } from "./mode-options.tsx";

export function ModePicker({ value, onChange }: { value: Mode; onChange: (mode: Mode) => Promise<void> }) {
  const [shown, setShown] = useOptimistic(value);
  const [, startTransition] = useTransition();
  return (
    <ModeOptions
      value={shown}
      onChange={(mode) =>
        startTransition(async () => {
          setShown(mode);
          await onChange(mode);
        })
      }
    />
  );
}

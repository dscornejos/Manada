"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { cx } from "./cx";

/** Dentro de un `Link`: se atenúa apenas se toca, mientras llega la otra pantalla. */
export function AlTocar({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span className={cx("transition-opacity", pending && "animate-pulse opacity-50", className)}>
      {children}
    </span>
  );
}

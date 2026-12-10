"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CleanButton, type CleanButtonSize } from "@ui/clean/CleanButton";
import { CleanSwitcher } from "@ui/clean/CleanSwitcher";
import { CleanCheckbox } from "@ui/clean/CleanCheckbox";
import { CLEAN, TRAY_SHADOW } from "@ui/clean/material";

// The Clean material only reads on its own pale page, so every demo sits on one.
function Stage({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex w-[min(640px,calc(100vw-32px))] flex-col items-center justify-center gap-8 rounded-[36px] px-6 py-14"
      style={{ background: CLEAN.page, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)" }}
    >
      {children}
    </div>
  );
}

function Tray({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-[26px] p-3" style={{ background: CLEAN.tray, boxShadow: TRAY_SHADOW }}>
      {children}
    </div>
  );
}

export function CleanButtonDemo(props: { label?: string; size?: CleanButtonSize; variant?: "primary" | "soft" }) {
  const [page, setPage] = useState(1);
  return (
    <Stage>
      <Tray>
        <CleanButton size={props.size} variant={props.variant ?? "primary"}>
          {props.label ?? "Storage"}
        </CleanButton>
        <CleanButton size={props.size} variant="soft">
          Inactive
        </CleanButton>
      </Tray>
      {/* The same keys as a pager: the current page is the black key. */}
      <nav aria-label="Pages">
        <Tray>
          <CleanButton size="md" variant="soft" square aria-label="Previous page" onClick={() => setPage((p) => Math.max(1, p - 1))}>
            <ChevronLeft className="size-5" strokeWidth={2} />
          </CleanButton>
          {[1, 2, 3, 4, 5].map((n) => (
            <CleanButton
              key={n}
              size="md"
              square
              variant={n === page ? "primary" : "soft"}
              aria-current={n === page ? "page" : undefined}
              onClick={() => setPage(n)}
            >
              {n}
            </CleanButton>
          ))}
          <CleanButton size="md" variant="soft" square aria-label="Next page" onClick={() => setPage((p) => Math.min(5, p + 1))}>
            <ChevronRight className="size-5" strokeWidth={2} />
          </CleanButton>
        </Tray>
      </nav>
    </Stage>
  );
}

export function CleanSwitcherDemo(props: { size?: "sm" | "md" | "lg" }) {
  return (
    <Stage>
      <CleanSwitcher aria-label="Disk view" size={props.size} options={["Storage", "Inactive"]} />
      <CleanSwitcher aria-label="Range" size={props.size ?? "sm"} options={["Day", "Week", "Month", "Year"]} defaultValue="Week" />
    </Stage>
  );
}

export function CleanCheckboxDemo(props: { label?: string; size?: "sm" | "md" | "lg" }) {
  return (
    <Stage>
      <div className="flex items-center gap-12 rounded-[30px] px-8 py-6" style={{ background: CLEAN.tray, boxShadow: TRAY_SHADOW }}>
        <CleanCheckbox size={props.size} defaultChecked label={props.label ?? "Check"} />
        <CleanCheckbox size={props.size} label={props.label ?? "Check"} />
      </div>
    </Stage>
  );
}

"use client";

import { usePathname } from "next/navigation";

// A light enter for each route. No exit and no "wait": the old page stays on screen until the new
// one is ready (the App Router's default), so navigating never shows a blank screen. The fade is a
// CSS animation the compositor runs even while the main thread is busy mounting a heavy page (the
// old framer-motion version sat at opacity 0 for seconds on Home and Gallery), and it starts half
// visible, so even a delayed first frame never reads as black. `backwards` fill means no transform
// lingers afterwards to trap position:fixed children.
const CSS = `
.page-enter{animation:page-enter 260ms cubic-bezier(0.32,0.72,0,1) backwards}
@keyframes page-enter{from{opacity:.5;transform:translateY(4px)}}
@media (prefers-reduced-motion:reduce){.page-enter{animation:none}}
`;

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <>
      <style>{CSS}</style>
      <div key={pathname} className="page-enter flex w-full flex-1 flex-col">
        {children}
      </div>
    </>
  );
}

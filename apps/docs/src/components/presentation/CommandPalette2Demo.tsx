"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CommandPalette2, commandPalette2Items, type CommandPalette2Props } from "@ui/animated/CommandPalette2";
import { DialogButton } from "@ui/primitives/Dialog";

// Pictures of this site's own pages. The component ships without them, so an installed copy
// doesn't point at files it doesn't have.
const ITEMS = commandPalette2Items.map((item) =>
  item.group === "Pages" ? { ...item, image: `/command-palette-2/${item.id}.webp` } : item
);

type DemoProps = Pick<CommandPalette2Props, "placeholder" | "color" | "defaultPreview" | "defaultSound" | "inline">;

export function CommandPalette2Demo({ inline, ...props }: DemoProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  // The defaults are only read at the start, so start again when the panel changes them.
  const key = `${props.defaultPreview}-${props.defaultSound}`;

  return (
    <div className="flex min-h-[500px] w-full flex-col items-center justify-center p-8">
      {inline ? (
        <CommandPalette2 key={key} {...props} inline items={ITEMS} onNavigate={router.push} />
      ) : (
        <>
          <DialogButton onClick={() => setOpen(true)}>Open palette</DialogButton>
          <CommandPalette2 key={key} {...props} open={open} onOpenChange={setOpen} items={ITEMS} onNavigate={router.push} />
        </>
      )}
    </div>
  );
}

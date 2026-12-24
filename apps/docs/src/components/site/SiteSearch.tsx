"use client";

import { useRouter } from "next/navigation";
import {
  Bug01Icon,
  ChartHistogramIcon,
  CursorPointer02Icon,
  DashboardSquare02Icon,
  Layers01Icon,
  Layout01Icon,
  Linkedin02Icon,
  PaintBoardIcon,
  SparklesIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { CommandPalette2, commandPalette2Items, type CommandPalette2Item } from "@ui/animated/CommandPalette2";
import { CONTACT } from "@/app/contact/contact.config";
import { usePresentationStore } from "@/lib/presentation/store";
import { presentationEntries } from "@/components/presentation/presentation-registry";
import { usePresentation } from "@/components/presentation/hooks/usePresentation";

const componentUrl = (entry: { category: string; slug: string }) => `/present/${entry.category}/${entry.slug}`;

/** Components have no picture, so each kind gets an icon and a colour. */
const KINDS: Record<string, Pick<CommandPalette2Item, "icon" | "color">> = {
  animated: { icon: SparklesIcon, color: "#cfbfff" },
  primitives: { icon: Layers01Icon, color: "#a8d3ff" },
  backgrounds: { icon: PaintBoardIcon, color: "#ffb3c9" },
  buttons: { icon: CursorPointer02Icon, color: "#ffc7a6" },
  charts: { icon: ChartHistogramIcon, color: "#a6e9c5" },
  templates: { icon: Layout01Icon, color: "#fbe08f" },
  widgets: { icon: DashboardSquare02Icon, color: "#9fe6e6" },
};

const ITEMS: CommandPalette2Item[] = [
  ...commandPalette2Items
    .filter((item) => item.group === "Pages")
    .map((item) => ({ ...item, image: `/command-palette-2/${item.id}.webp` })),
  {
    id: "issues",
    label: "Report a bug",
    group: "Pages",
    icon: Bug01Icon,
    color: "#fbe08f",
    description: "Something broken or not quite right? Open the bug report form and say what happened.",
    url: "/issues",
    keywords: ["issue", "feedback", "support"],
  },
  ...commandPalette2Items.filter((item) => item.id === "github" || item.id === "x"),
  {
    id: "linkedin",
    label: "LinkedIn",
    group: "Elsewhere",
    icon: Linkedin02Icon,
    color: "#cfbfff",
    description: "Ajinkya Dharkar on LinkedIn. Opens in a new tab.",
    url: CONTACT.socials.linkedin,
  },
  {
    id: "portfolio",
    label: "Portfolio",
    group: "Elsewhere",
    icon: UserIcon,
    color: "#ffc7a6",
    description: "Ajinkya's own site, with the rest of the work. Opens in a new tab.",
    url: CONTACT.portfolio,
  },
  ...presentationEntries.map((entry) => ({
    ...(KINDS[entry.category] ?? KINDS.primitives),
    id: `component-${entry.slug}`,
    label: entry.name,
    group: "Components",
    description: entry.description,
    url: componentUrl(entry),
    keywords: [entry.slug, entry.category],
  })),
];

/** The site-wide ⌘K search, opened from the Navbar. */
export function SiteSearch() {
  const router = useRouter();
  const open = usePresentationStore((state) => state.commandPaletteOpen);
  const presentation = usePresentation(presentationEntries[0]!);

  // Components go through the presentation store so the viewer opens on the right entry.
  const navigate = (url: string) => {
    const entry = presentationEntries.find((candidate) => componentUrl(candidate) === url);
    if (entry) presentation.navigateTo(entry);
    else router.push(url);
  };

  return (
    <CommandPalette2
      open={open}
      onOpenChange={(next) => {
        const store = usePresentationStore.getState();
        if (store.commandPaletteOpen !== next) store.toggleCommandPalette();
      }}
      items={ITEMS}
      placeholder="Search components and pages"
      onNavigate={navigate}
    />
  );
}

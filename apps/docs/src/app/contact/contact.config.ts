// Everything the contact page shows about you lives here, so links can change in one place.
export const CONTACT = {
  name: "Ajinkya Dharkar",
  role: "Building void/ui",
  photo: "/previews/cartoon.jpeg",
  // The shuffling photo stack in the hero, front first. Drop your photos into public/contact/
  // and list them here (portrait, roughly 4:5, works best).
  photos: ["/previews/cartoon.jpeg", "/previews/cartoon.jpeg", "/previews/cartoon.jpeg"],
  timezone: "Asia/Kolkata",
  place: "India",
  // Working hours in `timezone`, used for the available/away dot. Mon–Fri.
  hours: { start: 10, end: 19 },
  email: "ajinkyadharkar88@gmail.com",
  calLink: "ajinkya-dharkar-oqbbdf/let-s-chat",
  socials: {
    github: "https://github.com/ajinkya-cell",
    linkedin: "https://www.linkedin.com/in/ajinkya-dharkar-a844b1258/",
    x: "https://x.com/ajinkyacell",
  },
  portfolio: "https://www.ajinkya.org/",
  // The top marquee. PLACEHOLDERS: swap in the people who actually inspired you.
  // href "" means no link yet; the chip still shows, just not clickable.
  inspirations: [
    { name: "Harkirat Singh", note: "started the 100xDevs cohort", href: "https://100xdevs.com" },
    { name: "Manu Arora", note: "Aceternity UI", href: "https://ui.aceternity.com" },
    { name: "Guri", note: "Skiper UI", href: "https://skiper-ui.com" },
    { name: "Dillion Verma", note: "Magic UI", href: "https://magicui.design" },
    { name: "shadcn", note: "shadcn/ui, copy-paste components", href: "https://ui.shadcn.com" },
    { name: "Benji Taylor", note: "interfaces with soul", href: "https://benji.org" },
    { name: "Nitish Khagwal", note: "design craft", href: "" },
    { name: "Henry Heffernan", note: "the portfolio inside a computer", href: "https://henryheffernan.com" },
    { name: "Rauno Freiberg", note: "interaction craft", href: "https://rauno.me" },
    { name: "Emil Kowalski", note: "Sonner and Vaul", href: "https://emilkowal.ski" },
    { name: "Paco Coursey", note: "cmdk", href: "https://paco.me" },
    { name: "Pedro Duarte", note: "Radix UI", href: "https://www.radix-ui.com" },
    { name: "Jakub Antalík", note: "transitions.dev", href: "https://transitions.dev" },
    { name: "David Haz", note: "React Bits", href: "https://reactbits.dev" },
    { name: "Hayden Bleasel", note: "Kibo UI", href: "https://www.kibo-ui.com" },
    { name: "Julien Thibeaut", note: "Motion Primitives", href: "https://motion-primitives.com" },
    { name: "Pasquale Vitiello", note: "Origin UI", href: "https://originui.com" },
    { name: "Josh W. Comeau", note: "CSS, explained", href: "https://www.joshwcomeau.com" },
    { name: "Bruno Simon", note: "the web as a playground", href: "https://bruno-simon.com" },
  ],
  // "Built with": cartridges in a slot. tag is the sticker, use is the caption.
  stack: [
    { tag: "NEXT", name: "Next.js", use: "the app router every page here runs on", color: "#e5e5e5" },
    { tag: "REACT", name: "React", use: "every component, one hook at a time", color: "#61dafb" },
    { tag: "TS", name: "TypeScript", use: "so the props tweaker never lies", color: "#3178c6" },
    { tag: "TW", name: "Tailwind CSS", use: "layout and the dark material", color: "#38bdf8" },
    { tag: "MOTION", name: "framer-motion", use: "springs, layout moves and page entrances", color: "#ff4d8d" },
    { tag: "THREE", name: "three.js", use: "shaders and the 3D bits", color: "#9ca3af" },
    { tag: "AUDIO", name: "Web Audio", use: "the clicks, thunks and that boom", color: "#ffa62b" },
    { tag: "FIGMA", name: "Figma", use: "where everything starts as a sketch", color: "#a259ff" },
  ],
  // "Things I've done": shown as tilting cards.
  work: [
    { title: "Void UI", blurb: "This library. Dark, tactile React components.", href: "https://www.voidui.in", image: "/previews/void.png", tag: "Library" },
    { title: "Rusper", blurb: "A product site I designed and built.", href: "https://rusper-website.vercel.app/", image: "/previews/rusper.png", tag: "Website" },
    { title: "Portfolio", blurb: "Everything else I've made lives here.", href: "https://www.ajinkya.org/", image: "/previews/cartoon.jpeg", tag: "ajinkya.org" },
  ],
  topics: [
    { value: "project", label: "Project" },
    { value: "collab", label: "Collab" },
    { value: "hey", label: "Just a hey" },
  ],
} as const;

export type ContactTopic = (typeof CONTACT.topics)[number]["value"];

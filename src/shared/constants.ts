/** JEXXXUS ecosystem platform URLs and shared constants */

export const SECURE_BASE_URL = "https://secure.jexxx.us";

export type PlatformSection = "main" | "utility";

export interface PlatformConfig {
  id: string;
  label: string;
  url: string;
  icon: string;
  description: string;
  section: PlatformSection;
}

export const PLATFORMS: readonly PlatformConfig[] = [
  {
    id: "blxckbook",
    label: "BLXCKBOOK",
    url: "https://dxsh.blxckbook.jexxx.us",
    icon: "book",
    description: "Private vault — contacts, journals, timeline",
    section: "main",
  },
  {
    id: "nxt",
    label: "NXT.spread",
    url: "https://dxsh.nxt.jexxx.us",
    icon: "spreadsheet",
    description: "Memory synthesis dashboard",
    section: "main",
  },
  {
    id: "blxckchat",
    label: "BLXCKCHAT",
    url: "https://blxckchat.jexxx.us/chat",
    icon: "message-circle",
    description: "AI agent chat terminal",
    section: "main",
  },
  {
    id: "tv",
    label: "JEXXXUS | TV",
    url: "https://tv.jexxx.us",
    icon: "tv",
    description: "Biblio-erotic video streaming",
    section: "main",
  },
  {
    id: "veil",
    label: "VEIL",
    url: "https://veil.jexxx.us",
    icon: "feather",
    description: "Public written erotica",
    section: "main",
  },
  {
    id: "music",
    label: "JEXXXUS | Music",
    url: "https://music.jexxx.us",
    icon: "music",
    description: "Kingdom music platform",
    section: "main",
  },
  {
    id: "bible",
    label: "JEXXXUS | Bible",
    url: "https://bible.jexxx.us",
    icon: "cross",
    description: "Biblio-erotic scriptures and reference",
    section: "main",
  },
  {
    id: "law",
    label: "JEXXXUS | Law",
    url: "https://law.jexxx.us",
    icon: "favicon-law",
    description: "Terms, privacy, refunds, and DMCA policies",
    section: "utility",
  },
  {
    id: "docs",
    label: "JEXXXUS | Docs",
    url: "https://docs.jexxx.us",
    icon: "favicon-docs",
    description: "Kingdom documentation and guides",
    section: "utility",
  },
] as const;

export const MAIN_PLATFORMS = PLATFORMS.filter((p) => p.section === "main");
export const UTILITY_PLATFORMS = PLATFORMS.filter((p) => p.section === "utility");

/** Origins used for session cookie injection (auth, theme sync). */
export const PLATFORM_ORIGINS: readonly string[] = [
  ...new Set([
    ...PLATFORMS.map((p) => new URL(p.url).origin),
    SECURE_BASE_URL,
    "https://blxckbook.jexxx.us",
    "https://nxt.jexxx.us",
    "https://blxckchat.jexxx.us",
    "https://bible.jexxx.us",
  ]),
];

/** Clerk publishable key for secure.jexxx.us */
export const CLERK_PUBLISHABLE_KEY = "pk_live_Y2xlcmsuamV4eHgudXMk";

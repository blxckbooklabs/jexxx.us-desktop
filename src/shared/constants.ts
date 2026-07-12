/** JEXXXUS ecosystem platform URLs and shared constants */

export const SECURE_BASE_URL = "https://secure.jexxx.us";

export interface PlatformConfig {
  id: string;
  label: string;
  url: string;
  icon: string;
  description: string;
}

export const PLATFORMS: readonly PlatformConfig[] = [
  {
    id: "blxckbook",
    label: "BLXCKBOOK",
    url: "https://dxsh.blxckbook.jexxx.us",
    icon: "book",
    description: "Private vault — contacts, journals, timeline",
  },
  {
    id: "blxckchat",
    label: "BLXCKCHAT",
    url: "https://blxckchat.jexxx.us/chat",
    icon: "message-circle",
    description: "AI agent chat terminal",
  },
  {
    id: "nxt",
    label: "NXT.spread",
    url: "https://dxsh.nxt.jexxx.us",
    icon: "spreadsheet",
    description: "Memory synthesis dashboard",
  },
  {
    id: "tv",
    label: "JEXXXUS | TV",
    url: "https://tv.jexxx.us",
    icon: "tv",
    description: "Biblio-erotic video streaming",
  },
  {
    id: "music",
    label: "JEXXXUS | Music",
    url: "https://music.jexxx.us",
    icon: "music",
    description: "Kingdom music platform",
  },
  {
    id: "veil",
    label: "VEIL",
    url: "https://veil.jexxx.us",
    icon: "feather",
    description: "Public written erotica",
  },
];

/** Clerk publishable key for secure.jexxx.us */
export const CLERK_PUBLISHABLE_KEY = "pk_live_Y2xlcmsuamV4eHgudXMk";

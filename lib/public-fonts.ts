import {
  Newsreader,
  IBM_Plex_Sans,
  IBM_Plex_Mono,
  Noto_Sans_Sinhala,
  Noto_Sans_Tamil,
} from "next/font/google";

export const publicDisplayFont = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: ["400", "500", "600"],
  axes: ["opsz"],
  variable: "--font-public-display",
  display: "swap",
  preload: true,
});

export const publicSansFont = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-public-sans",
  display: "swap",
  preload: true,
});

export const publicMonoFont = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-public-mono",
  display: "swap",
  preload: true,
});

export const publicSinhalaFont = Noto_Sans_Sinhala({
  subsets: ["sinhala", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-public-sinhala",
  display: "swap",
  preload: false,
});

export const publicTamilFont = Noto_Sans_Tamil({
  subsets: ["tamil", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-public-tamil",
  display: "swap",
  preload: false,
});

export const publicFontClassName = [
  publicDisplayFont.variable,
  publicSansFont.variable,
  publicMonoFont.variable,
  publicSinhalaFont.variable,
  publicTamilFont.variable,
].join(" ");

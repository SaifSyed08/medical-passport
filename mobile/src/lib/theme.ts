// Design tokens: Tandem (Saif's navy, gold and white, set in Poppins), from interpreter/src/tandem/tandem.css.
// `color` keeps the names the screens already use, mapped onto Tandem's palette; `tandem` holds his own tokens.
import { Platform } from "react-native";

/** Saif's Tandem palette (tandem.css: --t-*). */
export const tandem = {
  navy: "#0b1d5a",
  navy2: "#102a72",
  navy3: "#18388a",
  navyDeep: "#07143f",
  ink: "#0b1d4d",
  ink2: "#4a5a80",
  ink3: "#8090b0",
  card: "#eef1f9",
  card2: "#e5e9f5",
  line: "#dde3f0",
  line2: "#cfd7ea",
  gold: "#f2c14e",
  gold2: "#f7d77e",
  goldSoft: "#fdf1cf",
  /** --t-gold-grad, left to right. */
  goldGrad: ["#fdf0c6", "#f8dc8c", "#f4c75c"] as const,
  red: "#c8242c",
  redSoft: "#fdeceb",
  redLine: "#e9545a",
  green: "#13873b",
  amber: "#b7791f",
  /** The navy header, top to bottom (t-head). */
  headGrad: ["#07143f", "#0b1d5a", "#102a72"] as const,
  /** The Medical ID card when open (t-home-cardbg::before). */
  idGrad: ["#050b2a", "#0a1748", "#13307f", "#1a3c93"] as const,
} as const;

export const color = {
  ink: tandem.ink,
  blue: tandem.navy2,
  blueDark: tandem.navy,
  muted: tandem.ink2,
  subtle: "#6f7fa3",
  line: tandem.line,
  fieldLine: tandem.line2,
  bg: "#ffffff",
  surface: "#ffffff",
  readerBg: tandem.card,
  notice: tandem.card,
  noticeText: tandem.ink2,
  sectionTitle: tandem.ink,
  body: tandem.ink2,
  allergyBg: tandem.redSoft,
  allergyLine: "#f3c2c0",
  allergyTitle: tandem.red,
  errorBg: tandem.redSoft,
  errorLine: "#f3c2c0",
  errorText: tandem.red,
  okBg: "#e6f4eb",
  okText: tandem.green,
  warnBg: tandem.goldSoft,
  // --t-amber is too light for text on gold-soft; this is the same hue, darker.
  warnText: "#8a5a12",
  focus: tandem.gold,
  selectedBg: tandem.card,
  selectedLine: tandem.line2,
  removedBg: "#f3f4f8",
  removedLine: tandem.line,
} as const;

/** The card face. Tandem's is navy with gold; the other looks are kept for the card studio. */
export const cardThemes = {
  midnight: { fill: ["#07143f", "#0b1d5a", "#18388a"], ink: "#ffffff", edge: "rgba(255,255,255,0.16)" },
  pearl: { fill: ["#efebe1", "#fcfaf4"], ink: "#505c63", edge: "#d8d6cd" },
  cobalt: { fill: ["#325f98", "#4e83be"], ink: "#f1f7ff", edge: "#6596c5" },
  sage: { fill: ["#697e74", "#9baa9b"], ink: "#f6faf4", edge: "#a7b4a4" },
} as const;
export type CardTheme = keyof typeof cardThemes;

export type Weight = "400" | "500" | "600" | "700" | "800";

/** Poppins, one file per weight (React Native can't synthesise weights from one file). */
export const poppins: Record<Weight, string> = {
  "400": "Poppins_400Regular",
  "500": "Poppins_500Medium",
  "600": "Poppins_600SemiBold",
  "700": "Poppins_700Bold",
  "800": "Poppins_800ExtraBold",
};

export const font = {
  /** Tandem has no serif: the old serif headings are Poppins SemiBold (tandem.css sets --serif to Poppins). */
  serif: poppins["600"],
  sans: poppins["400"],
  ja: "NotoSansJP_400Regular",
  // Only Regular and Bold are bundled (each weight is ~5.6 MB); medium falls back to Regular.
  jaMedium: "NotoSansJP_400Regular",
  jaBold: "NotoSansJP_700Bold",
  /** iOS's own face, for the odd place that needs it. */
  system: Platform.select({ ios: "System", default: undefined }),
};

export const radius = { card: 22, section: 14, tile: 15, button: 22, field: 14, pill: 99 };
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 22, xxl: 32 };
/** Minimum touch target (spec: 48pt+). */
export const TOUCH = 48;

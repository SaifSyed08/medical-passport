import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { hasJapanese } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { Icon, type IconName } from "./icons";
import { TandemWordmark } from "./mark";
import { color, font, poppins, radius, space, tandem, TOUCH, type Weight } from "@/lib/theme";

// The app's building blocks in Saif's Tandem look (interpreter/src/tandem/tandem.css): Poppins, navy ink on white,
// lavender-grey cards, gold buttons and pills.

const WEIGHTS: Weight[] = ["400", "500", "600", "700", "800"];
const asWeight = (w: unknown): Weight | undefined => {
  if (w === "bold") return "700";
  if (w === "normal") return "400";
  const s = typeof w === "number" ? String(w) : typeof w === "string" ? w : "";
  return WEIGHTS.includes(s as Weight) ? (s as Weight) : undefined;
};

/**
 * Text in Poppins (the weight picks the font file, from `weight` or a fontWeight in the style), switching to Noto Sans
 * JP when it contains Japanese. `serif` is the old serif heading voice, which Tandem sets in Poppins SemiBold.
 */
export function T({ style, children, serif, weight, ...rest }: TextProps & { serif?: boolean; weight?: Weight }) {
  const str = typeof children === "string" ? children : Array.isArray(children) ? children.join("") : "";
  const ja = hasJapanese(str);
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const w = weight ?? asWeight(flat.fontWeight) ?? (serif ? "600" : "400");
  const family = ja ? (Number(w) >= 600 ? font.jaBold : font.ja) : poppins[w];
  return (
    <Text maxFontSizeMultiplier={1.8} {...rest} style={[styles.text, style, { fontFamily: family, fontWeight: "normal" }]}>
      {children}
    </Text>
  );
}

export function Heading({ children, size = 30 }: { children: ReactNode; size?: number }) {
  return (
    <T weight="700" accessibilityRole="header" style={{ fontSize: size, lineHeight: size * 1.15, letterSpacing: -0.3, color: color.ink }}>
      {children}
    </T>
  );
}

export function Screen({
  children,
  onRefresh,
  refreshing = false,
  stale = false,
  scroll = true,
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  stale?: boolean;
  scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useSession();
  const pad = { paddingTop: insets.top + space.m, paddingHorizontal: space.xl, paddingBottom: space.xxl };
  const content = (
    <>
      <DemoBanner />
      {stale && <Notice tone="warn">{t.offline}</Notice>}
      {children}
    </>
  );
  if (!scroll) return <View style={[styles.screen, pad]}>{content}</View>;
  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[pad, { gap: space.l }]}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={tandem.navy} /> : undefined}
    >
      {content}
    </ScrollView>
  );
}

export function DemoBanner({ onNavy }: { onNavy?: boolean }) {
  const { t } = useSession();
  return (
    <View accessibilityRole="text" style={[styles.demo, onNavy && { backgroundColor: "rgba(255,255,255,0.12)" }]}>
      <T style={[styles.demoText, onNavy && { color: "rgba(255,255,255,0.85)" }]}>{t.demoBanner}</T>
    </View>
  );
}

/** The Tandem wordmark. Long-press opens presenter tools. */
export function Logo({ presenter = true, size = 26, color: c }: { presenter?: boolean; size?: number; color?: string }) {
  const { me } = useSession();
  return (
    <Pressable
      onLongPress={presenter && me?.presenterEnabled ? () => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.push("/presenter"); } : undefined}
      delayLongPress={600}
      accessibilityRole="image"
      accessibilityLabel="Tandem"
      style={styles.logo}
    >
      <TandemWordmark size={size} color={c} />
    </Pressable>
  );
}

/** Saif's gold gradient (--t-gold-grad), as a fill behind anything. */
export function Gold({ style, children }: { style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <LinearGradient colors={tandem.goldGrad} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={style}>
      {children}
    </LinearGradient>
  );
}

type ButtonProps = {
  children: ReactNode;
  onPress?: () => void;
  secondary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  busy?: boolean;
  label?: string;
  hint?: string;
  haptic?: boolean;
  style?: ViewStyle;
};
/** Primary: the gold pill (.t-gold). Secondary: white with a navy-grey outline. Danger: red. */
export function Button({ children, onPress, secondary, danger, disabled, busy, label, hint, haptic, style }: ButtonProps) {
  const off = disabled || busy;
  const gold = !secondary && !danger;
  const ink = secondary ? (danger ? tandem.red : tandem.ink) : danger ? "white" : tandem.ink;
  const body = (
    <>
      {busy ? <ActivityIndicator color={ink} /> : null}
      {typeof children === "string" ? (
        <T weight="600" style={{ fontSize: 15.5, color: ink, textAlign: "center" }}>{children}</T>
      ) : (
        children
      )}
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? (typeof children === "string" ? children : undefined)}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={() => {
        if (haptic) void Haptics.selectionAsync();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.buttonOuter,
        gold && styles.goldShadow,
        pressed && !off && { transform: [{ scale: 0.97 }] },
        off && { opacity: 0.5 },
        style,
      ]}
    >
      {gold ? (
        <Gold style={styles.button}>{body}</Gold>
      ) : (
        <View style={[styles.button, secondary ? styles.secondary : { backgroundColor: tandem.red }, secondary && danger && { borderColor: "#f3c2c0" }]}>{body}</View>
      )}
    </Pressable>
  );
}

/** A soft lavender-grey card (.t-card). */
export function Section({ title, children, tone, action }: { title?: string; children: ReactNode; tone?: "allergy" | "selected" | "removed"; action?: ReactNode }) {
  return (
    <View
      style={[
        styles.section,
        tone === "allergy" && { backgroundColor: color.allergyBg, borderColor: color.allergyLine },
        tone === "selected" && { backgroundColor: "#ffffff", borderColor: tandem.gold },
        tone === "removed" && { backgroundColor: color.removedBg, borderColor: color.removedLine },
      ]}
    >
      {(title || action) && (
        <View style={styles.sectionHead}>
          {title ? (
            <T weight="600" accessibilityRole="header" style={{ fontSize: 18, color: tone === "allergy" ? tandem.red : tandem.ink, flexShrink: 1 }}>
              {title}
            </T>
          ) : <View />}
          {action}
        </View>
      )}
      {children}
    </View>
  );
}

export function Row({ title, detail, right, onPress, label, last }: { title: string; detail?: string; right?: ReactNode; onPress?: () => void; label?: string; last?: boolean }) {
  const inner = (
    <>
      <View style={{ flex: 1, gap: 3 }}>
        <T weight="500" style={{ fontSize: 15, color: tandem.ink, lineHeight: 21 }}>{title}</T>
        {detail ? <T style={{ fontSize: 13, color: tandem.ink2, lineHeight: 19 }}>{detail}</T> : null}
      </View>
      {right}
    </>
  );
  const style = [styles.row, !last && styles.rowLine];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? `${title}${detail ? `, ${detail}` : ""}`} onPress={onPress} style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>
      {inner}
      <Icon name="chevron" color={tandem.ink} size={18} />
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label} style={style}>{inner}</View>
  );
}

/** Severity labels (.t-sev): an outlined pill, red for severe, amber for moderate, quiet for mild. */
export function Badge({ children, tone = "error" }: { children: string; tone?: "error" | "warn" | "muted" }) {
  const c = {
    error: [tandem.red, tandem.redLine, tandem.redSoft],
    warn: [color.warnText, "#eac27a", tandem.goldSoft],
    muted: [tandem.ink2, "#c9d0e2", "#ffffff"],
  }[tone];
  return (
    <View style={[styles.badge, { borderColor: c[1], backgroundColor: c[2] }]}>
      <T weight="600" style={{ color: c[0], fontSize: 11.5 }}>{children}</T>
    </View>
  );
}

const LIST_TONE = { allergy: tandem.red, blue: tandem.ink, green: tandem.ink, plain: tandem.ink } as const;
export type ListTone = keyof typeof LIST_TONE;

/**
 * A titled list: icon, title and count above, then the rows inside one Tandem card.
 * `boxed`: the children are their own cards (stacked with a gap) instead of rows in one card.
 */
export function ListSection({ icon, title, count, tone = "plain", action, boxed, children }: { icon?: IconName; title: string; count?: number; tone?: ListTone; action?: ReactNode; boxed?: boolean; children: ReactNode }) {
  const c = LIST_TONE[tone];
  return (
    <View style={{ gap: 10, marginTop: 4 }}>
      <View style={styles.listHead}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 1 }}>
          {icon && <Icon name={icon} color={tone === "allergy" ? tandem.red : tandem.navy3} size={18} />}
          <T weight="600" accessibilityRole="header" accessibilityLabel={count == null ? title : `${title}, ${count}`} style={{ fontSize: 18, color: c, flexShrink: 1 }}>
            {title}
          </T>
          {count != null && <T importantForAccessibility="no" style={{ fontSize: 12, color: tandem.ink3, marginTop: -8 }}>{String(count)}</T>}
        </View>
        {action}
      </View>
      <View style={boxed ? { gap: 10 } : styles.list}>{children}</View>
    </View>
  );
}

/** One row of a ListSection. Children are the row's text lines; `right` holds a badge or status mark. */
export function ListRow({ children, right, onPress, label, last }: { children: ReactNode; right?: ReactNode; onPress?: () => void; label?: string; last?: boolean }) {
  const inner = (
    <>
      <View style={{ flex: 1, gap: 3 }}>{children}</View>
      {right}
    </>
  );
  const style = [styles.listRow, !last && styles.rowLine];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [style, pressed && { backgroundColor: tandem.card2 }]}>
      {inner}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={label} style={style}>{inner}</View>
  );
}

/** The quiet line a list shows when it has nothing in it. */
export function ListEmpty({ children }: { children: string }) {
  return <T style={{ color: tandem.ink2, fontSize: 13.5, paddingHorizontal: 16, paddingVertical: 16 }}>{children}</T>;
}

/** The small "+ Add" / "Edit" pill beside a list title: gold for adding, outlined for editing. */
export function SmallButton({ children, onPress, label, icon = "plus" }: { children: string; onPress: () => void; label?: string; tone?: ListTone; icon?: IconName }) {
  const add = icon === "plus";
  const inner = (
    <>
      <Icon name={icon === "pencil" ? "edit" : icon} color={tandem.ink} size={15} stroke={2} />
      <T weight="600" style={{ color: tandem.ink, fontSize: 13 }}>{children}</T>
    </>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? children}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [add && styles.goldShadow, { borderRadius: radius.pill }, pressed && { transform: [{ scale: 0.94 }] }]}
    >
      {add ? <Gold style={styles.small}>{inner}</Gold> : <View style={[styles.small, styles.smallOutline]}>{inner}</View>}
    </Pressable>
  );
}

/** Small print under a screen (what was translated, what is shared). */
export function Footnote({ children }: { children: string }) {
  return <T style={{ fontSize: 12, lineHeight: 18, color: tandem.ink2 }}>{children}</T>;
}

/** Status tags (.t-tag): gold for the default, tinted for the others. */
export function Pill({ children, tone = "ok" }: { children: string; tone?: "ok" | "warn" | "muted" | "error" | "gold" }) {
  const c = {
    ok: [color.okBg, color.okText],
    warn: [tandem.goldSoft, color.warnText],
    muted: [tandem.card, tandem.ink2],
    error: [tandem.redSoft, tandem.red],
    gold: [tandem.gold2, tandem.ink],
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c[0] }]}>
      <T weight="600" style={{ color: c[1], fontSize: 11.5 }}>{children}</T>
    </View>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" | "error" | "ok" }) {
  const c = {
    info: [tandem.card, tandem.ink2, tandem.line],
    warn: [tandem.goldSoft, color.warnText, "#f3dc9c"],
    error: [tandem.redSoft, tandem.red, "#f3c2c0"],
    ok: [color.okBg, color.okText, "#cfe6d7"],
  }[tone];
  return (
    <View accessibilityRole={tone === "error" ? "alert" : "text"} style={[styles.notice, { backgroundColor: c[0], borderColor: c[2] }]}>
      {typeof children === "string" ? <T style={{ color: c[1], fontSize: 13.5, lineHeight: 20 }}>{children}</T> : children}
    </View>
  );
}

export function Field({ label, hint, error, ...input }: TextInputProps & { label: string; hint?: string; error?: string }) {
  return (
    <View style={{ gap: 7 }}>
      <T weight="500" style={{ fontSize: 13.5, color: tandem.ink2 }}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={tandem.ink3}
        selectionColor={tandem.navy3}
        cursorColor={tandem.navy}
        maxFontSizeMultiplier={1.6}
        {...input}
        style={[styles.input, input.multiline && { minHeight: 96, textAlignVertical: "top" }, input.style, !!error && { borderColor: tandem.red }]}
      />
      {error ? <T style={{ fontSize: 12.5, color: tandem.red }}>{error}</T> : hint ? <T style={{ fontSize: 12.5, color: tandem.ink2 }}>{hint}</T> : null}
    </View>
  );
}

/** Two-way switch (.t-seg): a lavender track with the chosen option on a gold pill. */
export function Segmented<V extends string>({ value, options, onChange, label, compact }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; label: string; compact?: boolean }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, compact && { padding: 3 }]}>
      {options.map(o => {
        const on = o.value === value;
        const text = <T weight={on ? "600" : "500"} numberOfLines={1} style={{ fontSize: compact ? 12 : 13.5, color: on ? tandem.ink : tandem.ink2 }}>{o.label}</T>;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${label}: ${o.label}`}
            onPress={() => {
              if (!on) {
                void Haptics.selectionAsync();
                onChange(o.value);
              }
            }}
            style={[{ flex: 1, borderRadius: compact ? 14 : 20 }, on && styles.goldShadow]}
          >
            {on ? (
              <Gold style={[styles.segment, compact && styles.segmentCompact]}>{text}</Gold>
            ) : (
              <View style={[styles.segment, compact && styles.segmentCompact]}>{text}</View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Wrapping single-choice chips (.t-chip): lavender, navy when chosen. */
export function Chips<V extends string>({ value, options, onChange, label }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s }}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${label}: ${o.label}`}
            onPress={() => {
              if (!on) {
                void Haptics.selectionAsync();
                onChange(o.value);
              }
            }}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { transform: [{ scale: 0.95 }] }]}
          >
            <T weight={on ? "600" : "500"} style={{ fontSize: 13.5, color: on ? "white" : tandem.ink }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Loading() {
  const { t } = useSession();
  return (
    <View style={{ padding: space.xxl, alignItems: "center", gap: space.m }} accessibilityLabel={t.loading}>
      <ActivityIndicator color={tandem.navy} />
    </View>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useSession();
  return (
    <View style={{ gap: space.m }}>
      <Notice tone="error">{t.errorGeneric}</Notice>
      <Button secondary onPress={onRetry}>{t.retry}</Button>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  text: { color: tandem.ink, fontSize: 15 },
  demo: { alignSelf: "center", backgroundColor: tandem.card, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 },
  demoText: { fontSize: 11, color: tandem.ink2 },
  logo: { flexDirection: "row", alignItems: "center", minHeight: TOUCH, alignSelf: "flex-start" },
  buttonOuter: { borderRadius: radius.button },
  goldShadow: { shadowColor: tandem.gold, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  button: { minHeight: 50, borderRadius: 25, paddingHorizontal: 22, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  secondary: { backgroundColor: "#ffffff", borderWidth: 1.5, borderColor: tandem.line2 },
  section: { backgroundColor: tandem.card, borderColor: tandem.line, borderWidth: 1, borderRadius: radius.section, padding: 18, gap: 4 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.m, marginBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: TOUCH, paddingVertical: 10 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: tandem.line },
  badge: { borderRadius: 11, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 2.5, alignSelf: "flex-start" },
  listHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.m, minHeight: 36 },
  list: { backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line, borderRadius: radius.section, overflow: "hidden" },
  listRow: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: TOUCH, paddingHorizontal: 16, paddingVertical: 13 },
  small: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 34, paddingHorizontal: 13, borderRadius: radius.pill },
  smallOutline: { backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line },
  pill: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, alignSelf: "flex-start" },
  notice: { borderRadius: radius.section, paddingHorizontal: 15, paddingVertical: 13, borderWidth: 1 },
  input: { minHeight: TOUCH + 2, borderWidth: 1.5, borderColor: tandem.line2, borderRadius: radius.field, backgroundColor: "white", paddingHorizontal: 15, paddingVertical: 11, fontSize: 16, color: tandem.ink, fontFamily: poppins["400"] },
  segmented: { flexDirection: "row", borderRadius: 24, borderWidth: 1, borderColor: tandem.line, backgroundColor: tandem.card, padding: 4, gap: 2 },
  segment: { minHeight: 38, borderRadius: 20, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  segmentCompact: { minHeight: 28, borderRadius: 14, paddingHorizontal: 8 },
  chip: { minHeight: 38, minWidth: 64, paddingHorizontal: 15, borderRadius: 19, borderWidth: 1, borderColor: tandem.line, backgroundColor: tandem.card, alignItems: "center", justifyContent: "center" },
  chipOn: { backgroundColor: tandem.navy, borderColor: tandem.navy },
});

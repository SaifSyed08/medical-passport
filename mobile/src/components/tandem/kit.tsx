// Tandem's shared pieces (interpreter/src/tandem/tandem.css): the navy header with gold light under its edge, the
// gear, the white search pill, the arch (navy below a wide curve edged in gold), and a scrolling body that clears it.
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { useActivity } from "@/lib/activity";
import { useSession } from "@/lib/session";
import { poppins, space, tandem } from "@/lib/theme";
import { Icon, type IconName } from "../icons";
import { DemoBanner, Notice, T } from "../ui";

/** Pending full-record requests plus unread access-log entries: the dot on the gear. */
export function useAlerts() {
  const { unread, pending } = useActivity();
  return { pending, unread, total: pending + unread };
}

/** The gear that opens Settings, with a gold dot when something there needs the patient. */
export function GearButton({ tint = "#ffffff" }: { tint?: string }) {
  const { t } = useSession();
  const { total, pending, unread } = useAlerts();
  const label = total ? `${t.settings}, ${pending ? `${pending} ${t.pending}` : ""}${pending && unread ? ", " : ""}${unread ? `${unread} ${t.accessLogNew}` : ""}` : t.settings;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={8} onPress={() => router.push("/settings")} style={({ pressed }) => [styles.iconBtn, pressed && { transform: [{ scale: 0.88 }, { rotate: "40deg" }] }]}>
      <Icon name="gear" color={tint} size={24} stroke={1.7} />
      {total > 0 && (
        <View style={styles.dot}>
          <T weight="700" style={{ fontSize: 10, color: tandem.ink }}>{String(total)}</T>
        </View>
      )}
    </Pressable>
  );
}

/**
 * The navy header (.t-head): rounded bottom with gold light under its edge. `title` is in the local language when
 * there is one; `sub` repeats it in the patient's language underneath.
 */
export function NavyHeader({
  title,
  sub,
  right,
  back,
  children,
  radius = 30,
  titleSize = 30,
  padBottom = 26,
}: {
  title: string;
  sub?: string | null;
  right?: ReactNode;
  back?: { label: string; onPress?: () => void };
  children?: ReactNode;
  radius?: number;
  titleSize?: number;
  /** Room under the content: more when a button hangs over the header's lower edge (Interpret's Start). */
  padBottom?: number;
}) {
  const insets = useSafeAreaInsets();
  const round = { borderBottomLeftRadius: radius, borderBottomRightRadius: radius };
  return (
    <View style={[styles.headGlow, round]}>
      <StatusBar style="light" />
      <LinearGradient colors={tandem.headGrad} locations={[0, 0.55, 1]} style={[styles.head, round, { paddingTop: insets.top + 14, paddingBottom: padBottom }]}>
        {back && (
          <Pressable accessibilityRole="button" accessibilityLabel={back.label} hitSlop={8} onPress={back.onPress ?? (() => router.back())} style={styles.back}>
            <Icon name="back" color="rgba(255,255,255,0.85)" size={16} />
            <T style={{ color: "rgba(255,255,255,0.85)", fontSize: 14 }}>{back.label}</T>
          </Pressable>
        )}
        <View style={styles.headRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <T weight="700" accessibilityRole="header" style={{ color: "#ffffff", fontSize: titleSize, lineHeight: titleSize * 1.12, letterSpacing: -0.3 }}>{title}</T>
            {sub && sub !== title ? <T style={{ color: "rgba(255,255,255,0.82)", fontSize: 14 }}>{sub}</T> : null}
          </View>
          {right}
        </View>
        {children}
      </LinearGradient>
    </View>
  );
}

/** The white pill search field (.t-search). */
export function SearchPill({ left = "search", right, onLeft, style, ...input }: TextInputProps & { left?: IconName; right?: ReactNode; onLeft?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.search, style]}>
      <Pressable accessibilityRole="button" accessibilityLabel={input.accessibilityLabel} disabled={!onLeft} onPress={onLeft} hitSlop={6}>
        <Icon name={left} color={tandem.ink} size={21} />
      </Pressable>
      <TextInput
        placeholderTextColor={tandem.ink3}
        selectionColor={tandem.navy3}
        cursorColor={tandem.navy}
        maxFontSizeMultiplier={1.5}
        returnKeyType="search"
        {...input}
        style={styles.searchInput}
      />
      {right}
    </View>
  );
}

/** A screen's scrolling body under its header, with room at the bottom so the last card clears the arch. */
export function TandemBody({ children, onRefresh, refreshing = false, stale = false, style, gap = 14 }: { children: ReactNode; onRefresh?: () => void; refreshing?: boolean; stale?: boolean; style?: StyleProp<ViewStyle>; gap?: number }) {
  const { t } = useSession();
  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{ paddingHorizontal: space.xl, paddingTop: 20, paddingBottom: 200, gap }, style]}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={tandem.navy} /> : undefined}
    >
      {stale && <Notice tone="warn">{t.offline}</Notice>}
      {children}
      <View style={{ marginTop: 8 }}>
        <DemoBanner />
      </View>
    </ScrollView>
  );
}

/**
 * The arch (.t-arch): navy below a wide elliptical curve, edged in gold light. Drawn in a box `height` tall: the curve's
 * lowest point is `dip` above the bottom and it rises to `height - edge` at the sides. Content behind the white part
 * shows through; the navy covers what scrolls under it.
 */
export function Arch({ width, height, dip, rise, style }: { width: number; height: number; dip: number; rise: number; style?: StyleProp<ViewStyle> }) {
  const low = height - dip; // the curve's lowest point
  const edge = low - rise; // where it meets the sides
  // An ellipse 112% of the width wide (Saif's ::before), through both side points and the low point.
  const rx = width * 0.56;
  const k = Math.sqrt(1 - (width / 2 / rx) ** 2);
  const ry = rise / (1 - k);
  const curve = `M0 ${edge} A${rx} ${ry} 0 0 0 ${width} ${edge}`;
  return (
    <View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, bottom: 0, height }, style]}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="archNavy" cx="50%" cy="100%" rx="70%" ry="100%" fx="50%" fy="100%">
            <Stop offset="0" stopColor={tandem.navy2} />
            <Stop offset="0.55" stopColor={tandem.navy} />
            <Stop offset="1" stopColor={tandem.navyDeep} />
          </RadialGradient>
        </Defs>
        <Path d={`${curve} L${width} ${height} L0 ${height} Z`} fill="url(#archNavy)" />
        {/* gold light under the white edge: a soft glow, then the bright line */}
        <Path d={curve} transform="translate(0 6)" stroke={tandem.gold} strokeOpacity={0.1} strokeWidth={8} fill="none" />
        <Path d={curve} transform="translate(0 2.5)" stroke={tandem.gold} strokeOpacity={0.32} strokeWidth={4} fill="none" />
        <Path d={curve} transform="translate(0 1)" stroke="#f7d68a" strokeWidth={2.2} fill="none" />
      </Svg>
    </View>
  );
}

/** A Tandem card you can press (.t-card). */
export function TCard({ children, onPress, label, style }: { children: ReactNode; onPress?: () => void; label?: string; style?: StyleProp<ViewStyle> }) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.card, style, pressed && { transform: [{ scale: 0.975 }], backgroundColor: tandem.card2 }]}>
      {children}
    </Pressable>
  );
}

export const kit = StyleSheet.create({
  title: { fontFamily: poppins["600"], fontSize: 17, color: tandem.ink },
});

const styles = StyleSheet.create({
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 2, right: 1, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: tandem.gold, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: tandem.navy },
  headGlow: { backgroundColor: "#f7d68a", paddingBottom: 2, zIndex: 3, shadowColor: tandem.gold, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  head: { paddingHorizontal: 24, paddingBottom: 26, gap: 14 },
  headRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  back: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", minHeight: 32, marginBottom: -4 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 50, paddingHorizontal: 17, borderRadius: 25, backgroundColor: "#ffffff", shadowColor: tandem.navyDeep, shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, color: tandem.ink, fontFamily: poppins["400"], paddingVertical: 0 },
  card: { backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line, borderRadius: 14 },
});

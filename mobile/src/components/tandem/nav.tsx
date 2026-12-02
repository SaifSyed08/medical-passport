// Tandem's nav (interpreter/src/tandem/TandemApp.tsx, tandem.css .t-nav): three buttons sitting on the arch,
// Interpret (mic) on the left, Home (the T) in the middle, Documents on the right. Home draws its own navy and its
// own small nav in the Medical ID's corner, so the bar steps away there. On the busier lists (the medicine converter
// and All Documents) the arch would cover the last cards, so there it flattens: no navy, the same three buttons in a
// straight line along the bottom over a soft white fade.
import type { BottomTabBarProps } from "expo-router/build/layouts/Tabs";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "@/lib/session";
import { tandem } from "@/lib/theme";
import { Icon } from "../icons";
import { TandemMark } from "../mark";
import { Arch } from "./kit";

/** How tall the arch's box is, and where its curve sits (Saif: lowest point 46px up, sides about 160px up). */
export const ARCH = { height: 190, dip: 46, rise: 112 };
/** Screens where the nav lies flat instead of sitting on the arch. */
const FLAT = new Set(["medicines", "documents-all"]);

export function TandemTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useSession();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const route = state.routes[state.index]?.name;
  const onHome = route === "index";
  // Off Home it rises into place; on Home it drops away (Saif: translateY(70px), fade).
  const [shown] = useState(() => new Animated.Value(onHome ? 0 : 1));
  useEffect(() => {
    Animated.timing(shown, { toValue: onHome ? 0 : 1, duration: onHome ? 250 : 600, easing: Easing.bezier(0.22, 0.9, 0.24, 1), useNativeDriver: true }).start();
  }, [onHome, shown]);

  const go = (name: string) => {
    const r = state.routes.find(x => x.name === name);
    if (!r) return;
    void Haptics.selectionAsync();
    if (route !== name) navigateToTab(r.key);
  };
  const lift = insets.bottom * 0.5;

  // 0 on the arch, 1 flat: the arch fades out and the buttons settle into one line.
  const flatNow = FLAT.has(route ?? "");
  const [flat] = useState(() => new Animated.Value(flatNow ? 1 : 0));
  useEffect(() => {
    Animated.timing(flat, { toValue: flatNow ? 1 : 0, duration: 450, easing: Easing.bezier(0.22, 0.9, 0.24, 1), useNativeDriver: true }).start();
  }, [flatNow, flat]);
  // Flat, every button's centre sits on one line `base` px above the bottom edge (plus the home indicator).
  const base = 50 + insets.bottom * 0.6;
  const sideDrop = flat.interpolate({ inputRange: [0, 1], outputRange: [0, 82 + lift + 26 - base] });
  const midDrop = flat.interpolate({ inputRange: [0, 1], outputRange: [0, 52 + lift + 31 - base] });

  return (
    <Animated.View
      pointerEvents={onHome ? "none" : "box-none"}
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: ARCH.height + lift, opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [90, 0] }) }] }}
    >
      {/* flat: a soft white fade, so cards scrolling underneath don't fight the buttons */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: flat }]}>
        <LinearGradient colors={["rgba(255,255,255,0)", "rgba(255,255,255,0.92)", "#ffffff"]} locations={[0, 0.45, 1]} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: base + 70 }} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: flat.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
        <Arch width={width} height={ARCH.height + lift} dip={ARCH.dip + lift} rise={ARCH.rise} />
      </Animated.View>
      <Side side="left" on={route === "interpreter"} icon="mic" label={t.tabInterpreter} bottom={82 + lift} left={width * 0.25 - 26} drop={sideDrop} onPress={() => go("interpreter")} />
      <Animated.View style={[styles.mid, { bottom: 52 + lift, left: width / 2 - 31, transform: [{ translateY: midDrop }] }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.medicalId}
          accessibilityState={{ selected: onHome || route === "medicines" }}
          onPress={() => go("index")}
          style={({ pressed }) => [{ flex: 1 }, pressed && { transform: [{ scale: 0.9 }] }]}
        >
          <LinearGradient colors={[tandem.navy3, tandem.navy]} start={{ x: 0.5, y: 0.2 }} end={{ x: 0.5, y: 1 }} style={styles.midFace}>
            <TandemMark size={30} color="#ffffff" />
          </LinearGradient>
        </Pressable>
      </Animated.View>
      <Side side="right" on={route === "documents" || route === "documents-all"} icon="doc" label={t.documents} bottom={82 + lift} left={width * 0.75 - 26} drop={sideDrop} onPress={() => go("documents")} />
    </Animated.View>
  );
}

function Side({ on, icon, label, bottom, left, drop, onPress }: { side: "left" | "right"; on: boolean; icon: "mic" | "doc"; label: string; bottom: number; left: number; drop: Animated.AnimatedInterpolation<number>; onPress: () => void }) {
  const [lift] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.spring(lift, { toValue: on ? 1 : 0, useNativeDriver: true, speed: 14, bounciness: 9 }).start();
  }, [on, lift]);
  return (
    <Animated.View style={[styles.side, { bottom, left }, on && styles.sideOn, { transform: [{ translateY: Animated.add(drop, lift.interpolate({ inputRange: [0, 1], outputRange: [0, -3] })) }] }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => [styles.sideHit, pressed && { transform: [{ scale: 0.9 }] }]}>
        {on ? (
          <LinearGradient colors={tandem.goldGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.sideFace}>
            <Icon name={icon} color={tandem.ink} size={22} />
          </LinearGradient>
        ) : (
          <View style={[styles.sideFace, { backgroundColor: "#ffffff" }]}>
            <Icon name={icon} color={tandem.ink} size={22} />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  side: { position: "absolute", width: 52, height: 52, borderRadius: 26, shadowColor: tandem.navy, shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  sideOn: { shadowColor: tandem.gold, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
  sideHit: { width: 52, height: 52, borderRadius: 26 },
  sideFace: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: tandem.line },
  // The T: navy, ringed in white then gold (box-shadow: 0 0 0 2px #fff, 0 0 0 3.5px gold).
  mid: { position: "absolute", width: 62, height: 62, borderRadius: 31, padding: 2, backgroundColor: "#ffffff", borderWidth: 2, borderColor: tandem.gold2, shadowColor: tandem.navyDeep, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  midFace: { flex: 1, borderRadius: 29, alignItems: "center", justifyContent: "center" },
});

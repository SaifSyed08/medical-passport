// Tandem's Home (Saif's HomeScreen.tsx / home.css): three shortcuts on white above the arch, and the patient's Medical
// ID waiting in the navy below. Swiping up pulls the ID up: it follows the finger, springs to open or shut, and the
// arch rides along. Everything that moves reads one value, p (0 shut, 1 open).
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { destinationName, LANGUAGE_NAMES, type Language, type Profile, type RecordItem } from "@shared/tessera";
import { useResource } from "@/lib/cache";
import { useSession } from "@/lib/session";
import { tandem } from "@/lib/theme";
import { Icon } from "@/components/icons";
import { TandemMark, TandemWordmark } from "@/components/mark";
import { Gold, Loading, LoadError, T } from "@/components/ui";
import { Arch, GearButton, useAlerts } from "@/components/tandem/kit";
import { IdRow, MedicalIdBody } from "@/components/tandem/medical-id";

/** The home arch is rounder than the shell's (Saif: --arch-b 222px, --arch-sag 132px). */
const RISE = 122;

// Coming back lands where you left it.
let lastOpen = false;
const remember = (open: boolean) => {
  lastOpen = open;
};

export default function Home() {
  const { t, tl, me, uiLang, flipped, setFlipped } = useSession();
  const { pending } = useAlerts();
  const profile = useResource<Profile>("/profile");
  const records = useResource<RecordItem[]>("/records");
  const insets = useSafeAreaInsets();
  const { width, height: H } = useWindowDimensions();
  // Documents' Edit tile lands here with ?open=1: pull the Medical ID up.
  const { open: openParam } = useLocalSearchParams<{ open?: string }>();
  const top = Math.max(insets.top, 14);

  // State, not a ref: the animated value is read while rendering (its interpolations).
  const [p] = useState(() => new Animated.Value(lastOpen ? 1 : 0));
  const pNow = useRef(lastOpen ? 1 : 0);
  const [open, setOpen] = useState(lastOpen);
  useEffect(() => {
    const id = p.addListener(({ value }) => (pNow.current = value));
    return () => p.removeListener(id);
  }, [p]);

  // Where the white half ends decides where the arch sits when shut (Saif: max(64.5% of the phone, shortcuts + 104)).
  const [topEnd, setTopEnd] = useState(0);
  const g = useMemo(() => {
    const archC = Math.round(Math.max(H * 0.645, topEnd + 104));
    const sheetTop = top + 17;
    const cardTopE = sheetTop + 137;
    // Shut, the greeting (two lines) sits just under the grip and the ID card a clear gap below it; the card shows its
    // whole first row (face, name, date of birth). Our type is larger than Saif's, so these sit a little lower.
    const cardTopC = archC + 116;
    const cardBotC = Math.min(archC + 262, H - 18);
    const cardBotE = H - 14;
    return {
      archC,
      sheetTop,
      cardTopE,
      dyCard: cardTopC - cardTopE,
      hShut: cardBotC - cardTopC,
      hOpen: cardBotE - cardTopE,
      dyGrip: archC + 12 - (sheetTop + 9),
      dyGreet: archC + 32 - (sheetTop + 55),
      dySheet: H - sheetTop + 40,
      travel: Math.max(160, cardTopC - cardTopE),
    };
  }, [H, top, topEnd]);

  const settle = (target: 0 | 1) => {
    remember(target === 1);
    setOpen(target === 1);
    void Haptics.selectionAsync();
    Animated.spring(p, { toValue: target, useNativeDriver: false, tension: 70, friction: 11 }).start();
  };

  // The drag: anywhere on the screen when shut; when open, only once the card is scrolled to its top and the finger
  // goes down (otherwise the card scrolls).
  const scrollY = useRef(0);
  const start = useRef(0);
  const responder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs -- the refs are read in the gesture callbacks, never while rendering
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, s) => {
          if (Math.abs(s.dy) < 6 || Math.abs(s.dy) < Math.abs(s.dx)) return false;
          if (pNow.current > 0.5) return s.dy > 0 && scrollY.current <= 0;
          return true;
        },
        onPanResponderGrant: () => {
          p.stopAnimation();
          start.current = pNow.current;
        },
        onPanResponderMove: (_, s) => {
          let v = start.current - s.dy / g.travel;
          // past either end it gives, but only a little
          if (v > 1) v = 1 + (v - 1) * 0.22;
          if (v < 0) v *= 0.22;
          p.setValue(v);
        },
        onPanResponderRelease: (_, s) => settle(Math.abs(s.vy) > 0.35 ? (s.vy < 0 ? 1 : 0) : pNow.current > 0.5 ? 1 : 0),
        onPanResponderTerminate: () => settle(pNow.current > 0.5 ? 1 : 0),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [g.travel],
  );

  useEffect(() => {
    if (openParam !== "1") return;
    router.setParams({ open: undefined });
    // A beat after arriving, so the screen lands before the card comes up.
    const id = setTimeout(() => settle(1), 120);
    return () => clearTimeout(id);
    // settle is stable enough for this one-shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openParam]);

  const at = (outputRange: number[], inputRange = [0, 1]) => p.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
  const s = p.interpolate({ inputRange: [0.36, 1], outputRange: [0, 1], extrapolate: "clamp" });
  const q = at([0, 1], [0.76, 0.96]);

  const name = me?.traveler.name ?? "";
  const first = name.split(/\s+/)[0] ?? "";
  const docLang: Language = me?.language ?? "en";
  const twoLangs = docLang !== uiLang;
  const place = profile.data?.basics.studyLocation?.trim() || destinationName(me?.destinationCountry) || t.chooseCountry;
  const archBoxTop = g.archC - RISE - 10;
  const archBoxH = H - archBoxTop + 420;

  return (
    <View style={styles.root} {...responder.panHandlers}>
      <StatusBar style={open ? "light" : "dark"} />

      {/* shut: the white half */}
      <Animated.View
        pointerEvents={open ? "none" : "auto"}
        importantForAccessibility={open ? "no-hide-descendants" : "auto"}
        onLayout={(e: LayoutChangeEvent) => setTopEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}
        style={[styles.top, { paddingTop: top + 56, opacity: at([1, 0], [0, 0.3]), transform: [{ translateY: at([0, -96]) }, { scale: at([1, 0.95]) }] }]}
      >
        <View style={styles.brand}>
          <TandemWordmark size={36} />
          <GearButton tint={tandem.navy2} />
        </View>
        <HomeLink label={t.findMedicine} onPress={() => router.navigate("/medicines")} />
        <HomeLink label={t.interpretVisit} onPress={() => router.navigate("/interpreter")} />
        <HomeLink label={t.viewDocuments} onPress={() => router.navigate("/documents")} />
        {pending > 0 && (
          <Pressable accessibilityRole="button" onPress={() => router.push("/settings")} style={({ pressed }) => [styles.requests, pressed && { transform: [{ scale: 0.97 }] }]}>
            <Gold style={styles.requestsFace}>
              <Icon name="alert" color={tandem.ink} size={18} />
              <T weight="600" style={{ flex: 1, color: tandem.ink, fontSize: 14.5 }}>{t.requestsWaiting.replace("{n}", String(pending))}</T>
              <Icon name="chevron" color={tandem.ink} size={18} />
            </Gold>
          </Pressable>
        )}
      </Animated.View>

      <Animated.View pointerEvents={open ? "none" : "auto"} style={[styles.hint, { top: g.archC - 94, opacity: at([1, 0], [0, 0.11]) }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.swipeUp} onPress={() => settle(1)} style={{ alignItems: "center", gap: 4, padding: 6 }}>
          <Icon name="chevronUp" color={tandem.navy2} size={16} />
          <T style={{ color: "#5d6a8f", fontSize: 12 }}>{t.swipeUp}</T>
        </Pressable>
      </Animated.View>

      {/* the navy, which rides up with the card until it fills the phone */}
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: archBoxTop, height: archBoxH, transform: [{ translateY: at([0, -(g.archC + 60)]) }] }}>
        <Arch width={width} height={archBoxH} dip={archBoxH - (RISE + 10)} rise={RISE} />
      </Animated.View>

      {/* open: the white sheet the ID sits on, edged in gold light */}
      <Animated.View pointerEvents="none" style={[styles.sheet, { top: g.sheetTop, transform: [{ translateY: s.interpolate({ inputRange: [0, 1], outputRange: [g.dySheet, 0] }) }] }]} />

      <Animated.View style={[styles.grip, { top: g.sheetTop + 9, transform: [{ translateY: at([g.dyGrip, 0]) }] }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={open ? t.swipeDown : t.swipeUp} onPress={() => settle(open ? 0 : 1)} hitSlop={10} style={{ paddingVertical: 10, paddingHorizontal: 20 }}>
          <Animated.View style={[styles.gripBar, { backgroundColor: q.interpolate({ inputRange: [0, 1], outputRange: ["rgba(255,255,255,0.92)", "#c3c9de"] }) }]} />
        </Pressable>
      </Animated.View>

      {/* "Hola Jordan," and where they are: white on the navy, navy on the sheet */}
      <Animated.View style={[styles.greet, { top: g.sheetTop + 55, transform: [{ translateY: at([g.dyGreet, 0]) }] }]}>
        <View style={styles.greetRow}>
          {/* full width when shut; it makes room for the language switch as the card opens (Saif shrinks it too) */}
          <Animated.View style={{ width: at([width - 56, twoLangs ? width - 56 - 156 : width - 56]) }}>
            <Animated.Text
              numberOfLines={1}
              adjustsFontSizeToFit
              allowFontScaling={false}
              style={[styles.hello, { color: q.interpolate({ inputRange: [0, 1], outputRange: ["#ffffff", tandem.ink] }), fontSize: at([32, 23]) }]}
            >
              {tl.hello.replace("{name}", first)}
            </Animated.Text>
          </Animated.View>
          {twoLangs && (
            <Animated.View pointerEvents={open ? "auto" : "none"} style={[styles.lang, { opacity: at([0, 1], [0.72, 1]) }]}>
              {[false, true].map(local => {
                const on = flipped === local;
                const label = LANGUAGE_NAMES[local ? docLang : uiLang];
                return (
                  <Pressable key={label} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={() => setFlipped(local)} style={{ flex: 1 }}>
                    {on ? <Gold style={styles.langBtn}><T weight="600" style={styles.langTxt}>{label}</T></Gold> : <View style={styles.langBtn}><T weight="500" style={[styles.langTxt, { color: tandem.ink2 }]}>{label}</T></View>}
                  </Pressable>
                );
              })}
            </Animated.View>
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t.yourTrip}: ${place}`} onPress={() => router.push("/trip")} style={styles.place} hitSlop={6}>
          <Icon name="pin" color={tandem.gold} size={12} />
          <Animated.Text numberOfLines={1} style={[styles.placeTxt, { color: q.interpolate({ inputRange: [0, 1], outputRange: ["rgba(255,255,255,0.82)", tandem.ink3] }) }]}>{place}</Animated.Text>
        </Pressable>
      </Animated.View>

      {/* the Medical ID: one card that grows from a peek into the whole record */}
      <Animated.View
        style={[
          styles.card,
          { top: g.cardTopE, height: at([g.hShut, g.hOpen]), transform: [{ translateY: at([g.dyCard, 0]) }] },
        ]}
      >
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: at([0, 1], [0, 0.38]) }]}>
          <LinearGradient colors={tandem.idGrad} locations={[0, 0.3, 0.78, 1]} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <ScrollView
          scrollEnabled={open}
          onScroll={e => (scrollY.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 90 }}
        >
          <IdRow profile={profile.data} onPress={open ? () => router.push("/details") : () => settle(1)} />
          <Animated.View importantForAccessibility={open ? "auto" : "no-hide-descendants"} style={{ paddingHorizontal: 15, paddingTop: 8, opacity: at([0, 1], [0.42, 0.75]), transform: [{ translateY: at([18, 0], [0.42, 0.75]) }] }}>
            {profile.data ? (
              <MedicalIdBody profile={profile.data} records={records.data} lang={flipped ? docLang : "en"} />
            ) : profile.error ? (
              <LoadError onRetry={profile.refresh} />
            ) : (
              <Loading />
            )}
          </Animated.View>
        </ScrollView>
        {/* the small nav in the card's corner: the T (open or shut the ID), interpret, documents, on a soft fade */}
        <Animated.View pointerEvents="none" style={[styles.miniFade, { opacity: at([0, 1], [0.4, 0.8]) }]}>
          <LinearGradient colors={["rgba(26,60,147,0)", "rgba(26,60,147,0.92)", "#1a3c93"]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <View style={styles.mini}>
          <MiniBtn label={open ? t.swipeDown : t.swipeUp} gold={open} onPress={() => settle(open ? 0 : 1)}>
            <TandemMark size={15} color={tandem.navy} />
          </MiniBtn>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <MiniBtn label={t.interpretVisit} onPress={() => router.navigate("/interpreter")}>
              <Icon name="mic" color={tandem.navy} size={14} stroke={2} />
            </MiniBtn>
            <MiniBtn label={t.viewDocuments} onPress={() => router.navigate("/documents")}>
              <Icon name="doc" color={tandem.navy} size={14} stroke={2} />
            </MiniBtn>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

function HomeLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.linkShadow, pressed && { transform: [{ scale: 0.97 }] }]}>
      {({ pressed }) => (
        <LinearGradient colors={pressed ? ["#ebeefa", "#e4e8f6"] : ["#f3f5fc", "#edf0fa"]} style={styles.link}>
          <T weight="500" numberOfLines={1} style={{ flex: 1, color: tandem.ink, fontSize: 16.5, letterSpacing: -0.1 }}>{label}</T>
          <Icon name="chevron" color={tandem.ink} size={19} />
        </LinearGradient>
      )}
    </Pressable>
  );
}

function MiniBtn({ children, label, onPress, gold }: { children: ReactNode; label: string; onPress: () => void; gold?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.miniShadow, pressed && { transform: [{ scale: 0.85 }] }]}>
      {gold ? <Gold style={styles.miniBtn}>{children}</Gold> : <View style={[styles.miniBtn, { backgroundColor: "#cdd1e0" }]}>{children}</View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#ffffff", overflow: "hidden" },
  top: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 1, paddingHorizontal: 28, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20, marginHorizontal: 2, marginRight: -6 },
  linkShadow: { borderRadius: 15, shadowColor: tandem.navy, shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  link: { flexDirection: "row", alignItems: "center", gap: 12, height: 56, paddingLeft: 18, paddingRight: 15, borderRadius: 15, borderWidth: 1, borderColor: "#e3e8f5" },
  requests: { marginTop: 4, borderRadius: 15, shadowColor: tandem.gold, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  requestsFace: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, paddingHorizontal: 16, borderRadius: 15 },
  hint: { position: "absolute", left: 0, right: 0, zIndex: 1, alignItems: "center" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: -60, zIndex: 2, backgroundColor: "#ffffff", borderTopLeftRadius: 44, borderTopRightRadius: 44, borderTopWidth: 1.5, borderColor: "#f7d68a", shadowColor: tandem.gold, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: -6 }, elevation: 12 },
  grip: { position: "absolute", left: 0, right: 0, zIndex: 4, alignItems: "center" },
  gripBar: { width: 38, height: 4, borderRadius: 2 },
  greet: { position: "absolute", left: 30, right: 26, zIndex: 4 },
  greetRow: { flexDirection: "row", alignItems: "center", minHeight: 40 },
  hello: { fontFamily: "Poppins_600SemiBold", fontSize: 32, lineHeight: 40, letterSpacing: -0.4 },
  lang: { position: "absolute", right: 0, flexDirection: "row", width: 150, padding: 3, borderRadius: 17, backgroundColor: "#f1f3fb", borderWidth: 1, borderColor: "#e2e7f4" },
  langBtn: { height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  langTxt: { fontSize: 11.5, color: tandem.ink },
  place: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2, alignSelf: "flex-start", minHeight: 26 },
  placeTxt: { fontFamily: "Poppins_400Regular", fontSize: 12.5 },
  card: { position: "absolute", left: 22, right: 22, zIndex: 5, borderRadius: 22, overflow: "hidden", backgroundColor: "rgba(46,56,110,0.62)", borderWidth: 1, borderColor: "rgba(255,255,255,0.13)" },
  mini: { position: "absolute", right: 18, bottom: 16, gap: 8, alignItems: "flex-end" },
  miniFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 96 },
  miniShadow: { borderRadius: 15, shadowColor: "#000", shadowOpacity: 0.22, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
  miniBtn: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
});

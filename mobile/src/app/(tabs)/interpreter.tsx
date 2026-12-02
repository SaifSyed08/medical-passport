// Tandem's Interpret screen (Saif's InterpretScreen.tsx / interpret.css): "Is everything alright?" in the local
// language with the patient's underneath, the gold Start interpreting, and past conversations: the recorded demo when
// there is one, then the ones from this session (sent back by the conversation, kept in memory only).
import { router } from "expo-router";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Profile } from "@shared/tessera";
import { useResource } from "@/lib/cache";
import { setStarred, titleIn, useConversations, type PastConversation } from "@/lib/conversations";
import { hasDemo, homeCode } from "@/lib/interpreter";
import { useSession } from "@/lib/session";
import { tandem } from "@/lib/theme";
import { Icon } from "@/components/icons";
import { Gold, Pill, T } from "@/components/ui";
import { GearButton, NavyHeader, TandemBody } from "@/components/tandem/kit";

const when = (at: number) => {
  const d = new Date(at);
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")} · ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function Interpret() {
  const { t, tl, me, lang, localLang, flipped } = useSession();
  const profile = useResource<Profile>("/profile");
  const list = useConversations();
  const [starredOnly, setStarredOnly] = useState(false);
  const [open, setOpen] = useState<PastConversation | null>(null);
  const { width } = useWindowDimensions();
  const cell = (width - 44 - 14) / 2;

  const first = (me?.traveler.name ?? "").split(/\s+/)[0] ?? "";
  const home = homeCode(profile.data?.basics.homeCountry?.trim() || "United States");
  const demo = hasDemo(me?.traveler.name, home, me?.destinationCountry);
  const shown = starredOnly ? list.filter(c => c.starred) : list;
  const title = tl.allOk.replace("{name}", first);
  // The patient's own words under the local ones (and nothing extra when they're the same).
  const sub = localLang && !flipped ? t.allOk.replace("{name}", first) : null;

  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <NavyHeader title={title} sub={sub} right={<GearButton />} titleSize={32} padBottom={54} />
      <View style={styles.cta}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.startInterpreting} onPress={() => router.push({ pathname: "/talk", params: { mode: "talk" } })} style={({ pressed }) => [styles.ctaShadow, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Gold style={styles.start}>
            <T weight="600" style={{ flex: 1, fontSize: 18, color: tandem.ink }}>{t.startInterpreting}</T>
            <Icon name="chevron" color={tandem.ink} size={22} />
          </Gold>
        </Pressable>
      </View>
      <TandemBody style={{ paddingTop: 26 }}>
        <View style={styles.sec}>
          <T weight="600" accessibilityRole="header" style={{ flex: 1, fontSize: 21, color: tandem.ink }}>{t.pastConversations}</T>
          {list.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityState={{ selected: starredOnly }} accessibilityLabel="★" hitSlop={8} onPress={() => setStarredOnly(v => !v)} style={[styles.filter, starredOnly && { backgroundColor: tandem.goldSoft }]}>
              <Icon name="star" color={tandem.ink} fill={starredOnly ? tandem.gold : undefined} size={20} />
            </Pressable>
          )}
        </View>

        <View style={styles.grid}>
          {demo && !starredOnly && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t.demoTag}: ${t.demoTitle}`}
              onPress={() => router.push({ pathname: "/talk", params: { mode: "demo" } })}
              style={({ pressed }) => [styles.card, styles.demo, { width: cell }, pressed && { transform: [{ scale: 0.97 }] }]}
            >
              <Pill tone="gold">{t.demoTag}</Pill>
              <T weight="500" style={{ fontSize: 18, lineHeight: 23, color: tandem.ink, textAlign: "center" }}>{t.demoTitle}</T>
              <View style={styles.play}>
                <Icon name="play" color="#ffffff" size={14} fill="#ffffff" />
              </View>
            </Pressable>
          )}
          {shown.map(c => (
            <View key={c.id} style={{ width: cell }}>
              <Pressable accessibilityRole="button" accessibilityLabel={titleIn(c, lang)} onPress={() => setOpen(c)} style={({ pressed }) => [styles.card, { width: cell }, pressed && { transform: [{ scale: 0.97 }] }]}>
                <T weight="500" numberOfLines={3} style={{ fontSize: 17, lineHeight: 22, color: tandem.ink, textAlign: "center" }}>{titleIn(c, lang) || t.interpreterTitle}</T>
                <T style={{ fontSize: 12, color: tandem.ink2 }}>{when(c.at)}</T>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: c.starred }} accessibilityLabel={`★ ${titleIn(c, lang)}`} hitSlop={8} onPress={() => setStarred(c.id, !c.starred)} style={styles.star}>
                <Icon name="star" color={c.starred ? "#c8961c" : tandem.ink3} fill={c.starred ? tandem.gold : undefined} size={19} />
              </Pressable>
            </View>
          ))}
        </View>

        {list.length === 0 && (
          <View style={styles.empty}>
            <View style={styles.emptyIco}>
              <Icon name="chat" color={tandem.ink} size={22} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontSize: 14.5, lineHeight: 20, color: tandem.ink2 }}>{t.noConversations}</T>
              <T style={{ fontSize: 12, lineHeight: 17, color: tandem.ink3 }}>{t.conversationsNote}</T>
            </View>
          </View>
        )}
      </TandemBody>
      <PastSheet c={open} onClose={() => setOpen(null)} />
    </View>
  );
}

/** One past conversation, read-only: who said what, and what the other person heard. */
function PastSheet({ c, onClose }: { c: PastConversation | null; onClose: () => void }) {
  const { t, lang, me } = useSession();
  const insets = useSafeAreaInsets();
  const first = (me?.traveler.name ?? "").split(/\s+/)[0] ?? "";
  return (
    <Modal visible={!!c} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetBack} onPress={onClose} accessibilityLabel={t.close} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.sheetHead}>
          <T weight="700" accessibilityRole="header" style={{ flex: 1, fontSize: 21, color: tandem.ink }}>{c ? titleIn(c, lang) : ""}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={t.close} hitSlop={10} onPress={onClose} style={styles.x}>
            <Icon name="close" color={tandem.ink} size={18} />
          </Pressable>
        </View>
        {c && <T style={{ fontSize: 12.5, color: tandem.ink3, paddingHorizontal: 22 }}>{when(c.at)}</T>}
        <ScrollView contentContainerStyle={{ padding: 22, gap: 14 }}>
          {c?.lines.map((l, i) => (
            <View key={i} style={[styles.line, l.speaker === "clinician" && { backgroundColor: "#eaf0fb" }]}>
              <T weight="600" style={{ fontSize: 12, color: l.speaker === "clinician" ? "#2f5fb3" : tandem.navy3 }}>{l.speaker === "clinician" ? t.doctor : l.speaker === "patient" ? first : ""}</T>
              <T style={{ fontSize: 14, lineHeight: 20, color: tandem.ink2 }}>{l.original}</T>
              <T weight="600" style={{ fontSize: 16, lineHeight: 22, color: tandem.ink }}>{l.translation}</T>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cta: { paddingHorizontal: 22, marginTop: -26, zIndex: 4 },
  ctaShadow: { borderRadius: 28, shadowColor: tandem.gold, shadowOpacity: 0.5, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  start: { flexDirection: "row", alignItems: "center", minHeight: 56, paddingLeft: 24, paddingRight: 18, borderRadius: 28 },
  sec: { flexDirection: "row", alignItems: "center", gap: 10 },
  filter: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  card: { minHeight: 150, padding: 16, gap: 10, borderRadius: 22, backgroundColor: tandem.card, borderWidth: 1, borderColor: "#e3e8f5", alignItems: "center", justifyContent: "center" },
  demo: { borderStyle: "dashed", borderWidth: 1.5, borderColor: tandem.line2 },
  play: { width: 40, height: 40, borderRadius: 20, backgroundColor: tandem.navy, alignItems: "center", justifyContent: "center", paddingLeft: 3, shadowColor: tandem.navy, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  star: { position: "absolute", top: 8, right: 8, width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  empty: { flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: 18, borderWidth: 1.5, borderStyle: "dashed", borderColor: tandem.line2 },
  emptyIco: { width: 50, height: 50, borderRadius: 14, backgroundColor: tandem.card, alignItems: "center", justifyContent: "center" },
  sheetBack: { flex: 1, backgroundColor: "rgba(11,29,90,0.25)" },
  sheet: { maxHeight: "78%", backgroundColor: "#ffffff", borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 18, shadowColor: tandem.navyDeep, shadowOpacity: 0.22, shadowRadius: 30, shadowOffset: { width: 0, height: -10 }, elevation: 16 },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 22, paddingBottom: 4 },
  x: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: tandem.card },
  line: { gap: 4, padding: 14, borderRadius: 16, backgroundColor: "#f3f5fb" },
});

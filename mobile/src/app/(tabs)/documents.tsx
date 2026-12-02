// Tandem's Documents (Saif's DocsScreen.tsx / docs.css): the title in the local language with the patient's under it,
// a search that opens All Documents, and four tiles (scan, attach a photo, PDF or typed copy, edit the record, view all). Doctor View lives on the
// Medical ID (Home), with the record it shows.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import type { RecordItem } from "@shared/tessera";
import { useAddDocument } from "@/lib/add-document";
import { useResource } from "@/lib/cache";
import { opensReview } from "@/lib/documents";
import { useScans } from "@/lib/scans";
import { useSession } from "@/lib/session";
import { tandem } from "@/lib/theme";
import { Icon, type IconName } from "@/components/icons";
import { Footnote, Gold, Notice, T } from "@/components/ui";
import { GearButton, NavyHeader, SearchPill, TandemBody } from "@/components/tandem/kit";

export default function Documents() {
  const { t, tl } = useSession();
  const add = useAddDocument();
  const { scans } = useScans();
  const records = useResource<RecordItem[]>("/records");
  const [q, setQ] = useState("");
  const [choosing, setChoosing] = useState(false);
  const { width } = useWindowDimensions();
  const tile = (width - 44 - 14) / 2;

  const search = () => router.navigate({ pathname: "/documents-all", params: q.trim() ? { q: q.trim() } : {} });
  // A document whose suggestions are ready to check opens the review straight from here.
  const ready = (records.data ?? []).find(r => opensReview(scans[r.id]) && scans[r.id]?.status === "ready");

  const tiles: { id: string; icon: IconName; title: string; sub: string; run: () => void }[] = [
    { id: "scan", icon: "scan", title: t.scan, sub: t.scanSub, run: () => void add.scan() },
    { id: "attach", icon: "clip", title: t.attach, sub: t.attachSub, run: () => setChoosing(c => !c) },
    // Edit opens the record itself: the Medical ID on Home, pulled up.
    { id: "edit", icon: "edit", title: t.edit, sub: t.editSub, run: () => router.navigate({ pathname: "/", params: { open: "1" } }) },
    { id: "all", icon: "layers", title: t.viewAll, sub: t.viewAllSub, run: () => router.navigate("/documents-all") },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <NavyHeader title={tl.documents} sub={t.documents} right={<GearButton />}>
        <SearchPill
          accessibilityLabel={t.searchDocuments}
          placeholder={t.searchDocuments}
          value={q}
          onChangeText={setQ}
          onSubmitEditing={search}
          onLeft={search}
          right={
            <Pressable accessibilityRole="button" accessibilityLabel={t.allDocuments} hitSlop={8} onPress={search}>
              <Icon name="sliders" color={tandem.ink} size={21} />
            </Pressable>
          }
        />
      </NavyHeader>
      <TandemBody gap={14}>
        {add.busy && <Notice>{t.uploading}</Notice>}
        {add.message && <Notice tone={add.message.tone}>{add.message.text}</Notice>}
        {ready && (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/review", params: { recordId: ready.id } })} style={({ pressed }) => pressed && { transform: [{ scale: 0.98 }] }}>
            <Gold style={styles.ready}>
              <T weight="600" style={{ flex: 1, color: tandem.ink, fontSize: 14.5 }}>{`${t.scanReady}: ${ready.title}`}</T>
              <Icon name="chevron" color={tandem.ink} size={18} />
            </Gold>
          </Pressable>
        )}
        <View style={styles.grid}>
          {tiles.map(x => (
            <Pressable
              key={x.id}
              accessibilityRole="button"
              accessibilityLabel={`${x.title}. ${x.sub}`}
              accessibilityState={x.id === "attach" ? { expanded: choosing } : undefined}
              disabled={add.busy && (x.id === "scan" || x.id === "attach")}
              onPress={x.run}
              style={({ pressed }) => [styles.tileShadow, { width: tile }, pressed && { transform: [{ scale: 0.96 }] }]}
            >
              <View style={[styles.tile, choosing && x.id === "attach" && { borderColor: tandem.gold, backgroundColor: "#ffffff" }]}>
                <Icon name={x.icon} color={tandem.ink} size={20} />
                <T weight="700" style={{ fontSize: 19, color: tandem.ink, marginTop: 14 }}>{x.title}</T>
                <T style={{ fontSize: 12.5, lineHeight: 17, color: tandem.ink2 }}>{x.sub}</T>
              </View>
            </Pressable>
          ))}
        </View>
        {choosing && (
          <View style={styles.choices}>
            <Choice icon="image" label={t.uploadPhoto} onPress={() => { setChoosing(false); void add.pickPhoto(); }} />
            <Choice icon="doc" label={t.uploadPdf} onPress={() => { setChoosing(false); void add.pickPdf(); }} />
            <Choice icon="edit" label={t.recType} onPress={() => { setChoosing(false); router.push("/type-record"); }} last />
          </View>
        )}
        <Footnote>{t.restrictedNote}</Footnote>
      </TandemBody>
    </View>
  );
}

function Choice({ icon, label, onPress, last }: { icon: IconName; label: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.choice, !last && styles.choiceLine, pressed && { backgroundColor: tandem.card2 }]}>
      <Icon name={icon} color={tandem.ink} size={20} />
      <T weight="500" style={{ flex: 1, fontSize: 15, color: tandem.ink }}>{label}</T>
      <Icon name="chevron" color={tandem.ink} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  tileShadow: { borderRadius: 22, shadowColor: tandem.navy, shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  tile: { flex: 1, minHeight: 124, padding: 16, paddingTop: 20, borderRadius: 22, backgroundColor: tandem.card, borderWidth: 1, borderColor: "#e3e8f5", justifyContent: "flex-end", gap: 2 },
  choices: { borderRadius: 16, borderWidth: 1, borderColor: tandem.line, backgroundColor: "#ffffff", overflow: "hidden", marginTop: -4 },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 16 },
  choiceLine: { borderBottomWidth: 1, borderBottomColor: tandem.line },
  ready: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, paddingHorizontal: 16, borderRadius: 15 },
});

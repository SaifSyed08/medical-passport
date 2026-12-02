// Tandem's All Documents (Saif's DocsAllScreen.tsx / docs.css): search, category chips, a menu ("All ⌄": all
// documents, favourites, recently added, shared with a doctor), newest or oldest first, and a list or grid of the
// patient's documents (the photo, or a drawn page, with a gold tag and the date), each with a ⋯ menu. Titles and
// summaries follow the language switch on Home (as a doctor there reads them, translated by AI).
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Language, Profile, RecordItem } from "@shared/tessera";
import { api } from "@/lib/api";
import { refreshResource, useResource } from "@/lib/cache";
import { ask } from "@/lib/confirm";
import { toggleMark, useMarks } from "@/lib/doc-marks";
import { byDate, catLabel, CATS, isCat, opensReview, scanStatus, shortDate, sortDoc, type Cat } from "@/lib/documents";
import { useScans } from "@/lib/scans";
import { useSession } from "@/lib/session";
import { tandem } from "@/lib/theme";
import { aiField, recordText, useTranslation } from "@/lib/translate";
import { DocThumb } from "@/components/doc-thumb";
import { Icon, type IconName } from "@/components/icons";
import { Footnote, Gold, LoadError, Loading, Notice, Pill, T } from "@/components/ui";
import { NavyHeader, SearchPill, TandemBody } from "@/components/tandem/kit";

type Filter = "all" | "favorites" | "recent" | "shared";

export default function DocumentsAll() {
  const { t, tl, me, flipped } = useSession();
  const params = useLocalSearchParams<{ q?: string; filter?: string }>();
  const records = useResource<RecordItem[]>("/records");
  const profile = useResource<Profile>("/profile");
  const { scans } = useScans();
  const marks = useMarks();
  const [q, setQ] = useState(params.q ?? "");
  const [cat, setCat] = useState<Cat | null>(isCat(params.filter) ? params.filter : null);
  const [filter, setFilter] = useState<Filter>("all");
  const [menu, setMenu] = useState(false);
  const [asc, setAsc] = useState(false);
  const [grid, setGrid] = useState(true);
  const [more, setMore] = useState<RecordItem | null>(null);
  const [error, setError] = useState("");
  const { width } = useWindowDimensions();
  const cell = (width - 44 - 14) / 2;

  const docLang: Language = me?.language ?? "en";
  const lang: Language = flipped ? docLang : "en";
  const tr = useTranslation(recordText(profile.data, records.data), docLang, lang !== "en" && !!profile.data);
  const shown = (r: RecordItem, field: "title" | "summary" | "body", original: string) => (lang !== "en" && aiField(tr.data, "documents", r.id, field)) || original;

  const FILTERS: { id: Filter; label: string }[] = [
    { id: "all", label: t.allDocumentsFilter },
    { id: "favorites", label: t.favorites },
    { id: "recent", label: t.recentlyAdded },
    { id: "shared", label: t.sharedWithDoctor },
  ];
  const needle = q.trim().toLowerCase();
  // Worked out on every render (cheap): the favourite and shared marks change in place.
  const list = (() => {
    let xs = (records.data ?? []).map(r => ({ r, ...sortDoc(r) }));
    xs = xs.filter(d => (!cat || d.cat === cat) && (!needle || `${d.r.title} ${d.r.facility ?? ""} ${d.r.summary ?? ""}`.toLowerCase().includes(needle)));
    if (filter === "favorites") xs = xs.filter(d => marks.fav.has(d.r.id));
    if (filter === "shared") xs = xs.filter(d => marks.shared.has(d.r.id));
    // Recently added: the ones the patient added themselves (uploads, typed copies), newest first.
    if (filter === "recent") xs = xs.filter(d => d.r.kind === "upload");
    xs.sort((a, b) => byDate(a.r, b.r));
    if (asc) xs.reverse();
    return xs;
  })();

  const open = (r: RecordItem) => router.push(opensReview(scans[r.id]) ? { pathname: "/review", params: { recordId: r.id } } : { pathname: "/record/[id]", params: { id: r.id } });
  const del = async (r: RecordItem) => {
    setMore(null);
    if (!(await ask(t.deleteDocument, t.deleteDocumentConfirm, t.delete, t.cancel, true))) return;
    try {
      await api(`/records/${r.id}`, { method: "DELETE" });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshResource("/records");
    } catch {
      setError(t.errorGeneric);
    }
  };
  const label = filter === "all" ? (cat ? catLabel(t, cat) : t.all) : FILTERS.find(f => f.id === filter)!.label;
  const emptyText = needle ? t.docsNoMatch.replace("{q}", q.trim()) : filter === "favorites" ? t.docsNoFavorites : filter === "shared" ? t.docsNoShared : t.docsEmptyHint;

  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <NavyHeader title={tl.allDocuments} sub={t.allDocuments} back={{ label: t.documents, onPress: () => router.navigate("/documents") }} radius={40}>
        <SearchPill accessibilityLabel={t.searchDocuments} placeholder={t.searchDocuments} value={q} onChangeText={setQ} />
      </NavyHeader>
      <TandemBody onRefresh={records.refresh} refreshing={records.loading} stale={records.stale} style={{ paddingBottom: 140 }}>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t.allDocuments}>
          {CATS.map(c => {
            const on = cat === c;
            return (
              <Pressable
                key={c}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setCat(on ? null : c)}
                style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { transform: [{ scale: 0.94 }] }]}
              >
                <T weight={on ? "600" : "500"} style={{ fontSize: 13, color: on ? "#ffffff" : tandem.ink }}>{catLabel(t, c)}</T>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.bar, { zIndex: 10 }]}>
          {/* "All (n) ⌄": which documents (Saif's menu) */}
          <View style={{ flex: 1 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: menu }} accessibilityLabel={`${label}, ${list.length}`} onPress={() => setMenu(m => !m)} style={styles.trigger} hitSlop={6}>
              <T weight="700" numberOfLines={1} style={{ flexShrink: 1, fontSize: 22, color: tandem.ink }}>{label}</T>
              <T style={{ fontSize: 15, color: tandem.ink2 }}>{`(${list.length})`}</T>
              <View style={{ transform: [{ rotate: menu ? "180deg" : "0deg" }] }}>
                <Icon name="chevronDown" color={tandem.ink} size={18} />
              </View>
            </Pressable>
            {menu && (
              <View style={styles.menu} accessibilityRole="menu">
                {FILTERS.map(f => {
                  const on = filter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        setFilter(f.id);
                        setMenu(false);
                      }}
                      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: tandem.card }]}
                    >
                      <T weight={on ? "600" : "400"} style={{ flex: 1, fontSize: 14, color: tandem.ink }}>{f.label}</T>
                      {on && <Icon name="check" color={tandem.ink} size={16} />}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
          <View style={styles.toggle} accessibilityRole="radiogroup">
            {([false, true] as const).map(g => {
              const on = grid === g;
              const face = <Icon name={g ? "grid" : "list"} color={tandem.ink} size={18} fill={g ? tandem.ink : undefined} />;
              return (
                <Pressable key={String(g)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={g ? t.gridView : t.listView} onPress={() => setGrid(g)}>
                  {on ? <Gold style={styles.toggleBtn}>{face}</Gold> : <View style={styles.toggleBtn}>{face}</View>}
                </Pressable>
              );
            })}
          </View>
          {/* newest or oldest first: the sliders turn over */}
          <Pressable accessibilityRole="button" accessibilityLabel={asc ? t.oldestFirst : t.newestFirst} hitSlop={6} onPress={() => setAsc(a => !a)} style={[styles.sort, { transform: [{ scaleX: asc ? -1 : 1 }] }]}>
            <Icon name="sliders" color={tandem.ink} size={22} />
          </Pressable>
        </View>
        <T style={{ fontSize: 12, color: tandem.ink3, marginTop: -6 }}>{asc ? t.oldestFirst : t.newestFirst}</T>
        {lang !== "en" && (tr.loading || tr.error) && <T style={{ fontSize: 12.5, color: tr.error ? tandem.red : tandem.ink2 }}>{tr.loading ? t.trLoading : t.trFailed}</T>}
        {!!error && <Notice tone="error">{error}</Notice>}

        {!records.data && records.loading && <Loading />}
        {!records.data && records.error && <LoadError onRetry={records.refresh} />}
        {records.data && list.length === 0 && (
          <View style={styles.empty}>
            <T weight="600" style={{ fontSize: 15, color: tandem.ink }}>{t.noDocuments}</T>
            <T style={{ fontSize: 13, color: tandem.ink2, textAlign: "center" }}>{emptyText}</T>
          </View>
        )}

        <View style={grid ? styles.grid : { gap: 10 }}>
          {list.map(({ r, tag }) => {
            const scan = scans[r.id];
            const status = scan && scanStatus(t, scan);
            const title = shown(r, "title", r.title);
            const fav = marks.fav.has(r.id);
            const label = [title, r.facility, r.date, status?.text, fav && t.favorites].filter(Boolean).join(", ");
            const dots = (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t.moreActions}: ${title}`}
                hitSlop={10}
                onPress={() => {
                  setMenu(false);
                  setMore(r);
                }}
                style={[styles.dots, grid ? styles.dotsGrid : styles.dotsList]}
              >
                <Icon name="more" color={tandem.ink} size={20} fill={tandem.ink} stroke={0} />
              </Pressable>
            );
            const tags = (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                {status ? <Pill tone={status.tone}>{status.text}</Pill> : r.simulated ? <Pill tone="warn">{t.simulated}</Pill> : <Pill tone="gold">{t[tag] as string}</Pill>}
                <T style={{ fontSize: 12, color: tandem.ink2, fontVariant: ["tabular-nums"] }}>{shortDate(r.date)}</T>
                {fav && <Icon name="star" color="#c8961c" fill={tandem.gold} size={14} />}
              </View>
            );
            return grid ? (
              <View key={r.id} style={{ width: cell }}>
                <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => open(r)} style={({ pressed }) => [styles.cell, pressed && { transform: [{ scale: 0.97 }] }]}>
                  <View style={styles.paper}>
                    <DocThumb record={r} width={cell - 26} wide />
                  </View>
                  <T weight="600" numberOfLines={1} style={{ fontSize: 14.5, color: tandem.ink, marginRight: 34 }}>{title}</T>
                  {tags}
                </Pressable>
                {dots}
              </View>
            ) : (
              <View key={r.id}>
              <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => open(r)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: tandem.card2 }]}>
                <DocThumb record={r} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T weight="600" numberOfLines={2} style={{ fontSize: 15, lineHeight: 20, color: tandem.ink }}>{title}</T>
                  {!!r.facility && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Icon name="pin" color={tandem.ink3} size={12} />
                      <T numberOfLines={1} style={{ flex: 1, fontSize: 12.5, color: tandem.ink2 }}>{r.facility}</T>
                    </View>
                  )}
                  {!!(r.summary || (!r.hasFile && r.body)) && <T numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, color: tandem.ink2 }}>{r.summary ? shown(r, "summary", r.summary) : shown(r, "body", r.body ?? "")}</T>}
                  {tags}
                </View>
                <View style={{ width: 30 }} />
              </Pressable>
              {dots}
              </View>
            );
          })}
        </View>
        <Footnote>{t.restrictedNote}</Footnote>
      </TandemBody>
      <MoreSheet
        r={more}
        fav={!!more && marks.fav.has(more.id)}
        shared={!!more && marks.shared.has(more.id)}
        onClose={() => setMore(null)}
        onOpen={r => {
          setMore(null);
          open(r);
        }}
        onDelete={r => void del(r)}
      />
    </View>
  );
}

/** The ⋯ menu for one document: open it, favourite it, mark it shared with a doctor, delete it (ones the patient added). */
function MoreSheet({ r, fav, shared, onClose, onOpen, onDelete }: { r: RecordItem | null; fav: boolean; shared: boolean; onClose: () => void; onOpen: (r: RecordItem) => void; onDelete: (r: RecordItem) => void }) {
  const { t } = useSession();
  const insets = useSafeAreaInsets();
  const item = (icon: IconName, label: string, run: () => void, danger = false) => (
    <Pressable key={label} accessibilityRole="menuitem" onPress={run} style={({ pressed }) => [styles.sheetItem, pressed && { backgroundColor: tandem.card }]}>
      <Icon name={icon} color={danger ? tandem.red : tandem.ink} size={20} fill={icon === "star" && fav ? tandem.gold : undefined} />
      <T weight="500" style={{ fontSize: 16, color: danger ? tandem.red : tandem.ink }}>{label}</T>
    </Pressable>
  );
  return (
    <Modal visible={!!r} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetBack} onPress={onClose} accessibilityLabel={t.close} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]} accessibilityRole="menu">
        <View style={styles.grip} />
        {r && (
          <>
            <T weight="700" numberOfLines={2} style={{ fontSize: 18, color: tandem.ink, paddingHorizontal: 22, paddingBottom: 6 }}>{r.title}</T>
            {item("expand", t.open, () => onOpen(r))}
            {item("star", fav ? t.unfavorite : t.favorite, () => {
              toggleMark("fav", r.id);
              void Haptics.selectionAsync();
              onClose();
            })}
            {item("link", shared ? t.unshare : t.shareDoctor, () => {
              toggleMark("shared", r.id);
              void Haptics.selectionAsync();
              onClose();
            })}
            {r.kind === "upload" && item("close", t.delete, () => onDelete(r), true)}
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 36, paddingHorizontal: 15, borderRadius: 18, borderWidth: 1, borderColor: tandem.line, backgroundColor: tandem.card, alignItems: "center", justifyContent: "center" },
  chipOn: { backgroundColor: tandem.navy, borderColor: tandem.navy },
  bar: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  trigger: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", maxWidth: "100%", minHeight: 40 },
  menu: { position: "absolute", top: 44, left: 0, width: 230, paddingVertical: 6, borderRadius: 16, backgroundColor: "#ffffff", borderWidth: 1, borderColor: tandem.line, shadowColor: tandem.navyDeep, shadowOpacity: 0.2, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: 16 },
  toggle: { flexDirection: "row", padding: 3, borderRadius: 20, backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line },
  toggleBtn: { width: 38, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  sort: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  cell: { padding: 12, gap: 8, borderRadius: 22, backgroundColor: tandem.card, borderWidth: 1, borderColor: "#e3e8f5" },
  paper: { alignItems: "center", borderRadius: 14, backgroundColor: "#ffffff", padding: 1, shadowColor: tandem.navy, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  row: { flexDirection: "row", gap: 14, padding: 14, borderRadius: 16, backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line },
  dots: { position: "absolute", minWidth: 36, minHeight: 32, alignItems: "center", justifyContent: "center" },
  // over the card's title line (grid) or its top right corner (list)
  dotsGrid: { right: 8, bottom: 40 },
  dotsList: { right: 8, top: 10 },
  empty: { alignItems: "center", gap: 4, paddingVertical: 28, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: tandem.line2 },
  sheetBack: { flex: 1, backgroundColor: "rgba(11,29,90,0.25)" },
  sheet: { backgroundColor: "#ffffff", borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, shadowColor: tandem.navyDeep, shadowOpacity: 0.22, shadowRadius: 30, shadowOffset: { width: 0, height: -10 }, elevation: 16 },
  grip: { alignSelf: "center", width: 38, height: 4, borderRadius: 2, backgroundColor: "#c3c9de", marginBottom: 12 },
  sheetItem: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 54, paddingHorizontal: 22 },
});

// Doctor View (Saif's DoctorView.tsx): the card's QR in a card in the middle of the phone. The doctor scans it and,
// after the date-of-birth check, reads the emergency profile in the language picked here (the patient's or the local
// one: it's the profile's language for doctors, the same setting as Your trip). Copy the link, save the QR, or show
// it full screen with the brightness up.
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { router } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { captureRef } from "react-native-view-shot";
import { LANGUAGE_NAMES, type Card, type Language } from "@shared/tessera";
import { api } from "@/lib/api";
import { useResource } from "@/lib/cache";
import { CARD_KEY, useSession } from "@/lib/session";
import { storage } from "@/lib/storage";
import { tandem } from "@/lib/theme";
import { Icon } from "../icons";
import { Button, Gold, Notice, Segmented, T } from "../ui";

export function DoctorView({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t, me, setMe, uiLang } = useSession();
  const card = useResource<Card>(visible ? "/card" : null);
  const [offline, setOffline] = useState<Card | null>(null);
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const qrRef = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (visible) storage.get(CARD_KEY).then(v => v && setOffline(JSON.parse(v) as Card)).catch(() => {});
  }, [visible]);
  // Closing clears the last message, so the next opening starts clean.
  const close = () => {
    setNote(null);
    onClose();
  };
  useEffect(() => {
    if (!copied) return;
    const h = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(h);
  }, [copied]);

  const c = card.data ?? offline;
  const url = c?.status === "active" ? c.cardUrl : null;
  const docLang: Language = me?.language ?? "en";
  const own = uiLang as Language;
  const langs = docLang === own ? [docLang] : [own, docLang];

  const pickLang = async (language: Language) => {
    if (language === docLang) return;
    try {
      await api("/prefs", { method: "PUT", body: { language } });
      if (me) setMe({ ...me, language });
    } catch {
      setNote({ tone: "error", text: t.errorGeneric });
    }
  };
  const copy = async () => {
    if (!url) return;
    await Clipboard.setStringAsync(url);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
  };
  const save = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { granted } = await requestPermissionsAsync(true);
      if (!granted) throw new Error("permission");
      const uri = await captureRef(qrRef, { format: "png", quality: 1, result: "tmpfile" });
      await Asset.create(uri);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setNote({ tone: "ok", text: t.saved });
    } catch {
      setNote({ tone: "error", text: t.errorGeneric });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable accessibilityLabel={t.close} style={styles.back} onPress={close}>
        <Pressable accessible={false} style={styles.modal} onPress={() => {}}>
          <View style={styles.head}>
            <T weight="700" accessibilityRole="header" style={{ fontSize: 21, color: tandem.ink }}>{t.doctorView}</T>
            <Pressable accessibilityRole="button" accessibilityLabel={t.close} hitSlop={10} onPress={close} style={styles.x}>
              <Icon name="close" color={tandem.ink} size={18} />
            </Pressable>
          </View>
          <View ref={qrRef} collapsable={false} style={styles.qr} accessible accessibilityRole="image" accessibilityLabel={t.doctorViewLead}>
            {url ? <QRCode value={url} size={196} ecl="M" color={tandem.ink} /> : <View style={{ width: 196, height: 196 }} />}
          </View>
          {c?.status === "frozen" && <Notice tone="warn">{t.frozenNote}</Notice>}
          <T style={{ fontSize: 12.5, lineHeight: 18, color: tandem.ink2, textAlign: "center" }}>{t.doctorViewLead}</T>
          {langs.length > 1 && (
            <Segmented label={t.doctorLanguage} value={docLang} onChange={v => void pickLang(v)} options={langs.map(l => ({ value: l, label: LANGUAGE_NAMES[l] }))} />
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={copied ? t.copied : t.copyLink} disabled={!url} onPress={copy} style={({ pressed }) => [styles.copy, copied && styles.copied, pressed && { transform: [{ scale: 0.97 }] }, !url && { opacity: 0.5 }]}>
            <Icon name={copied ? "check" : "link"} color={copied ? tandem.green : tandem.ink} size={18} />
            <T weight="600" style={{ fontSize: 15, color: copied ? tandem.green : tandem.ink }}>{copied ? t.copied : t.copyLink}</T>
          </Pressable>
          <Button busy={busy} disabled={!url} onPress={save} label={t.saveToPhotos}>
            <Icon name="download" color={tandem.ink} size={18} />
            <T weight="600" style={{ fontSize: 15, color: tandem.ink }}>{t.saveToPhotos}</T>
          </Button>
          <Pressable
            accessibilityRole="button"
            disabled={!url}
            onPress={() => {
              close();
              router.push("/show");
            }}
            style={({ pressed }) => [styles.full, pressed && { opacity: 0.6 }]}
          >
            <Icon name="expand" color={tandem.navy3} size={16} />
            <T weight="500" style={{ fontSize: 14, color: tandem.navy3 }}>{t.showFullScreen}</T>
          </Pressable>
          {note && <Notice tone={note.tone}>{note.text}</Notice>}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** The gold "Doctor View" button with its modal, for Documents (and anywhere else that wants it). */
export function DoctorViewButton() {
  const { t } = useSession();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={t.doctorView} onPress={() => setOpen(true)} style={({ pressed }) => [styles.goldShadow, pressed && { transform: [{ scale: 0.97 }] }]}>
        <Gold style={styles.goldBtn}>
          <T weight="600" style={{ fontSize: 16, color: tandem.ink }}>{t.doctorView}</T>
        </Gold>
      </Pressable>
      <DoctorView visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "rgba(11,29,90,0.32)" },
  modal: { width: "100%", maxWidth: 360, backgroundColor: "#ffffff", borderRadius: 22, padding: 18, paddingTop: 16, gap: 12, shadowColor: tandem.navyDeep, shadowOpacity: 0.35, shadowRadius: 30, shadowOffset: { width: 0, height: 24 }, elevation: 16 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  x: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: tandem.card },
  qr: { alignSelf: "center", padding: 14, backgroundColor: "#ffffff", borderRadius: 18, borderWidth: 1, borderColor: tandem.line },
  copy: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 50, borderRadius: 25, backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line },
  copied: { backgroundColor: "#e6f4eb", borderColor: "#bfe0cb" },
  full: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 40 },
  goldShadow: { borderRadius: 26, shadowColor: tandem.gold, shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  goldBtn: { minHeight: 54, borderRadius: 27, alignItems: "center", justifyContent: "center" },
});

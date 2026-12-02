// Settings (the gear on every Tandem screen): what used to be the Privacy and Card tabs. Full-record requests, the
// access log, what the emergency profile shows, the trip, document reading, the card itself, language and account.
import * as Haptics from "expo-haptics";
import { Asset, requestPermissionsAsync } from "expo-media-library";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { destinationName, LANGUAGE_NAMES, type AccessRequest, type Card, type Privacy } from "@shared/tessera";
import { pollActivity, useActivity } from "@/lib/activity";
import { api } from "@/lib/api";
import { EXTRACTOR_URL, getAutofillPref, setAutofillPref } from "@/lib/autofill";
import { primeCache, useResource } from "@/lib/cache";
import { ask, confirmWithBiometrics } from "@/lib/confirm";
import type { AppLanguage } from "@/lib/i18n";
import { CARD_KEY, useSession } from "@/lib/session";
import { storage } from "@/lib/storage";
import { color, space, tandem } from "@/lib/theme";
import { CardFace } from "@/components/card-face";
import { Button, DemoBanner, Notice, Pill, Row, Section, Segmented, T } from "@/components/ui";
import { NavyHeader } from "@/components/tandem/kit";

// Categories a clinician can see in emergency scope. Insurance, visits and documents are
// always restricted to an approved full-record request.
const EMERGENCY_CATEGORIES = ["allergies", "medications", "conditions", "bloodType", "contacts"] as const;

export default function SettingsScreen() {
  const { t, me, uiLang, setUiLang, signOut } = useSession();
  const privacy = useResource<Privacy>("/privacy");
  const requests = useResource<AccessRequest[]>("/requests");
  const card = useResource<Card>("/card");
  const { unread } = useActivity();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [autofill, setAutofill] = useState(false);
  const [cardNote, setCardNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const faceRef = useRef<ComponentRef<typeof View>>(null);
  // Keep the last card (a random link, no PII) on the device so the QR can be shown offline.
  useEffect(() => {
    if (card.data) void storage.set(CARD_KEY, JSON.stringify(card.data));
  }, [card.data]);
  // Re-read on focus: the Records tab can set it from the first-upload prompt.
  useFocusEffect(
    useCallback(() => {
      void getAutofillPref().then(v => setAutofill(v === "on"));
    }, []),
  );
  const toggleAutofill = () =>
    run("autofill", async () => {
      await setAutofillPref(autofill ? "off" : "on");
      setAutofill(!autofill);
    });

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError("");
    try {
      await fn();
    } catch {
      setError(t.errorGeneric);
    } finally {
      setBusy("");
    }
  };

  const setCategory = (c: keyof Privacy, v: Privacy[keyof Privacy]) =>
    run("privacy", async () => {
      if (!privacy.data) return;
      primeCache("/privacy", await api<Privacy>("/privacy", { method: "PUT", body: { ...privacy.data, [c]: v } }));
    });

  const decide = (r: AccessRequest, decision: "approved" | "denied") =>
    run(r.id, async () => {
      const label = `${decision === "approved" ? t.approve : t.deny}: ${r.clinician}`;
      if (!(await confirmWithBiometrics(label, t.cancel))) return;
      await api(`/requests/${r.id}`, { body: { decision } });
      await requests.refresh();
      await pollActivity(false, "").catch(() => {});
    });

  const toggleFreeze = () =>
    run("freeze", async () => {
      const frozen = card.data?.status === "active";
      primeCache("/card", await api<Card>("/card/freeze", { body: { frozen } }));
      void Haptics.notificationAsync(frozen ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success);
    });

  const saveToPhotos = () =>
    run("save", async () => {
      setCardNote(null);
      try {
        const { granted } = await requestPermissionsAsync(true);
        if (!granted) throw new Error("permission");
        const uri = await captureRef(faceRef, { format: "png", quality: 1, result: "tmpfile" });
        await Asset.create(uri);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setCardNote({ tone: "ok", text: t.saved });
      } catch {
        setCardNote({ tone: "error", text: t.errorGeneric });
      }
    });

  const replace = async () => {
    if (!(await ask(t.replaceCard, t.replaceConfirm, t.replaceCard, t.cancel, true))) return;
    if (!(await confirmWithBiometrics(t.replaceCard, t.cancel))) return;
    await run("replace", async () => {
      primeCache("/card", await api<Card>("/card/replace", { body: {} }));
      setCardNote({ tone: "ok", text: t.replaced });
    });
  };

  const pending = (requests.data ?? []).filter(r => r.status === "pending");
  const past = (requests.data ?? []).filter(r => r.status !== "pending").slice(0, 5);
  const labels: Record<(typeof EMERGENCY_CATEGORIES)[number], string> = {
    allergies: t.allergies, medications: t.medications, conditions: t.conditions, bloodType: t.bloodType, contacts: t.contacts,
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <NavyHeader title={t.settings} back={{ label: t.back }} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: space.xl, paddingBottom: 60, gap: space.l }}
        refreshControl={<RefreshControl refreshing={privacy.loading || requests.loading} onRefresh={() => void Promise.all([privacy.refresh(), requests.refresh(), card.refresh()])} tintColor={tandem.navy} />}
      >
      {(privacy.stale || requests.stale) && <Notice tone="warn">{t.offline}</Notice>}
      {!!error && <Notice tone="error">{error}</Notice>}

      <Section title={t.requests}>
        {pending.length === 0 && <T style={{ color: color.body }}>{t.noRequests}</T>}
        {pending.map(r => (
          <View key={r.id} style={{ gap: space.m, paddingVertical: space.s }} accessibilityLabel={`${r.clinician}, ${r.facility}: ${r.reason}`}>
            <Pill tone="warn">{t.pending}</Pill>
            <T weight="500" style={{ fontSize: 16 }}>{`${r.clinician} · ${r.facility}`}</T>
            <T style={{ color: color.body, lineHeight: 21 }}>{r.reason}</T>
            <View style={{ flexDirection: "row", gap: space.m }}>
              <Button style={{ flex: 1 }} busy={busy === r.id} onPress={() => decide(r, "approved")} label={`${t.approve} ${r.clinician}`}>{t.approve}</Button>
              <Button secondary danger style={{ flex: 1 }} disabled={busy === r.id} onPress={() => decide(r, "denied")} label={`${t.deny} ${r.clinician}`}>{t.deny}</Button>
            </View>
          </View>
        ))}
        {past.map(r => (
          <View key={r.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: space.s, gap: space.m }}>
            <T style={{ flex: 1, color: color.body }}>{r.clinician}</T>
            <Pill tone={r.status === "approved" ? "ok" : "muted"}>{r.status === "approved" ? t.approved : t.denied}</Pill>
          </View>
        ))}
      </Section>

      <Section>
        <Row
          title={t.accessLog}
          detail={t.accessLogLead}
          right={unread ? <Pill tone="warn">{`${unread} ${t.accessLogNew}`}</Pill> : undefined}
          onPress={() => router.push("/activity")}
          label={`${t.accessLog}${unread ? `, ${unread} ${t.accessLogNew}` : ""}. ${t.accessLogLead}`}
          last
        />
      </Section>

      <Section title={t.emergencyShows}>
        <T style={{ color: color.body, lineHeight: 21, marginBottom: space.s }}>{t.emergencyLead}</T>
        {privacy.data &&
          EMERGENCY_CATEGORIES.map(c => (
            <View key={c} style={{ gap: 6, paddingVertical: 8 }}>
              <T weight="500">{labels[c]}</T>
              <Segmented
                label={labels[c]}
                value={privacy.data![c]}
                onChange={v => setCategory(c, v)}
                options={[{ value: "emergency", label: t.emergency }, { value: "restricted", label: t.restricted }]}
              />
            </View>
          ))}
        <T style={{ color: color.subtle, fontSize: 13, marginTop: space.s }}>{`${t.insurance} · ${t.records}: ${t.restricted}`}</T>
        <Button secondary style={{ marginTop: space.m }} onPress={() => router.push("/emergency-preview")}>{t.previewProfile}</Button>
      </Section>

      <Section title={t.yourTrip}>
        <Row
          title={destinationName(me?.destinationCountry) ?? t.chooseCountry}
          detail={`${t.profileLanguage}: ${LANGUAGE_NAMES[me?.language ?? "en"]}`}
          onPress={() => router.push("/trip")}
          label={`${t.yourTrip}: ${destinationName(me?.destinationCountry) ?? t.chooseCountry}. ${t.profileLanguage}: ${LANGUAGE_NAMES[me?.language ?? "en"]}`}
          last
        />
      </Section>

      {!!EXTRACTOR_URL && (
        <Section title={t.documentReading}>
          <Row
            title={t.documentReading}
            detail={t.documentReadingLead}
            right={<Pill tone={autofill ? "ok" : "muted"}>{autofill ? t.on : t.off}</Pill>}
            onPress={toggleAutofill}
            label={`${t.documentReading}: ${autofill ? t.on : t.off}`}
            last
          />
        </Section>
      )}

      <Section title={t.yourCard}>
        <T style={{ color: color.body, lineHeight: 20, marginBottom: space.s, fontSize: 13.5 }}>{t.cardUrlNote}</T>
        {card.data && (
          <View ref={faceRef} collapsable={false} style={{ paddingVertical: space.s }}>
            <CardFace name={me?.traveler.name ?? ""} serial={card.data.serialNumber} status={card.data.status} qrValue={card.data.cardUrl} />
          </View>
        )}
        {card.data?.status === "frozen" && <Notice tone="warn">{t.frozenNote}</Notice>}
        {cardNote && <Notice tone={cardNote.tone}>{cardNote.text}</Notice>}
        <View style={{ gap: space.s, marginTop: space.s }}>
          <Button haptic disabled={card.data?.status !== "active"} onPress={() => router.push("/show")} hint={t.showHint}>{t.showToDoctor}</Button>
          <Button secondary busy={busy === "save"} disabled={!card.data} onPress={saveToPhotos}>{t.saveToPhotos}</Button>
          <T style={{ color: color.body, fontSize: 13, marginTop: space.s }}>{t.freezeLead}</T>
          <Button secondary danger={card.data?.status === "active"} busy={busy === "freeze"} disabled={!card.data} onPress={toggleFreeze}>
            {card.data?.status === "frozen" ? t.unfreezeCard : t.freezeCard}
          </Button>
          <Button secondary danger busy={busy === "replace"} disabled={!card.data} onPress={() => void replace()}>{t.replaceCard}</Button>
        </View>
      </Section>

      <Section title={t.account}>
        <T weight="500" style={{ marginBottom: 6 }}>{t.appLanguage}</T>
        <Segmented<AppLanguage>
          label={t.appLanguage}
          value={uiLang}
          onChange={setUiLang}
          options={[{ value: "en", label: "English" }, { value: "es", label: "Español" }, { value: "ja", label: "日本語" }]}
        />
        {me?.presenterEnabled && <Button secondary style={{ marginTop: space.l }} onPress={() => router.push("/presenter")}>{t.presenter}</Button>}
        <Button secondary style={{ marginTop: space.m }} onPress={() => void signOut()}>{t.signOut}</Button>
      </Section>
      <DemoBanner />
      </ScrollView>
    </View>
  );
}


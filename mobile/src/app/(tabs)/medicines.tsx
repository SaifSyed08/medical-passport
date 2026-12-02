// Tandem's Medicine Converter (Saif's MedsScreen.tsx / MedsCards.tsx / meds.css): a navy header with the two
// countries and a white search pill, then the patient's own medicines as they're called where they are now, and the
// lookups they've saved. Any medicine between any two countries; the tune button picks them.
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Keyboard, Pressable, StyleSheet, View } from "react-native";
import { OTHER_DESTINATION, type Profile } from "@shared/tessera";
import { useResource } from "@/lib/cache";
import { countryName } from "@/lib/countries";
import { flag } from "@/lib/flag";
import { homeCode } from "@/lib/interpreter";
import { checkedIngredients, categoryOf } from "@/lib/med-ingredients";
import { findEquivalents, MEDICINES_AVAILABLE, type DrugStatus, type Equivalent } from "@/lib/medicines";
import { useSession } from "@/lib/session";
import { color, space, tandem } from "@/lib/theme";
import { CountryPicker } from "@/components/country-picker";
import { Icon, type IconName } from "@/components/icons";
import { Button, Footnote, Loading, Notice, Segmented, T } from "@/components/ui";
import { GearButton, NavyHeader, SearchPill, TandemBody, TCard } from "@/components/tandem/kit";

/** The mark on each medicine card: same name, different name, check the strength, not sold, not sure. */
const MARK: Record<DrugStatus, [IconName, string]> = {
  same_name: ["check", tandem.ink],
  different_name: ["swap", tandem.ink],
  different_strength: ["alert", color.warnText],
  not_available_locally: ["ban", tandem.red],
  uncertain: ["question", tandem.ink2],
};

type Lookup = { name: string; from: string; to: string };
type Saved = { q: Lookup; eq: Equivalent | null };
// Saved lookups, for this session only (like the rest of the app's data, never written to the phone).
let saved: Saved[] = [];
const same = (a: Lookup, b: Lookup) => a.name.toLowerCase() === b.name.toLowerCase() && a.from === b.from && a.to === b.to;

function useStatusText() {
  const { t } = useSession();
  return {
    same_name: t.medSame, different_name: t.medDifferent, different_strength: t.medStrength, not_available_locally: t.medNotSold, uncertain: t.medUncertain,
  } as Record<DrugStatus, string>;
}

/** How to say the local name and brands, when any of them is in a script the traveler can't read; "" otherwise. */
function soundsLike(eq: Equivalent, brands: number) {
  const parts = [eq.local_name, ...eq.local_brands.slice(0, brands)];
  const reads = [eq.local_reading ?? "", ...(eq.local_brands_reading ?? []).slice(0, brands)];
  if (eq.status === "not_available_locally" || !reads.some(Boolean)) return "";
  return parts.map((p, i) => reads[i] || p).filter(Boolean).join(" · ");
}

/** "Sounds like karonāru · …": the reading under a name written in another script. */
function Sounds({ text, size = 14.5 }: { text: string; size?: number }) {
  const { t } = useSession();
  if (!text) return null;
  return (
    <T style={{ fontSize: size, lineHeight: size + 5, color: tandem.ink }}>
      <T weight="600" style={{ fontSize: size - 2, color: tandem.navy3 }}>{`${t.medSounds}  `}</T>
      {text}
    </T>
  );
}

/** A medicine as Saif's cards show it: its name at home big, the generic, then the flag and what to ask for there. */
function MedCard({ eq, to, name, big }: { eq: Equivalent; to: string; name: string; big?: boolean }) {
  const { t } = useSession();
  const status = useStatusText();
  const gone = eq.status === "not_available_locally";
  const brands = eq.local_brands.slice(0, big ? 4 : 3).join(" · ");
  const local = gone ? t.medNotSold : [eq.local_name || "—", brands].filter(Boolean).join(" · ");
  const [mark, tint] = MARK[eq.status];
  const sounds = soundsLike(eq, big ? 4 : 3);
  return (
    <TCard style={[styles.med, gone && { borderColor: tandem.redLine, borderWidth: 1.5, backgroundColor: tandem.redSoft }, big && { backgroundColor: "#ffffff", borderColor: tandem.gold2, borderWidth: 1.5 }]}>
      <View
        accessible
        accessibilityLabel={`${name}. ${countryName(to)}: ${local}.${sounds ? ` ${t.medSounds}: ${sounds}.` : ""} ${status[eq.status]}${eq.note ? `. ${eq.note}` : ""}`}
        style={{ flexDirection: "row", gap: 12 }}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <T weight="700" style={{ fontSize: big ? 24 : 21, lineHeight: big ? 30 : 27, color: tandem.ink, letterSpacing: -0.2 }}>{name}</T>
          {!!eq.generic && eq.generic.toLowerCase() !== name.toLowerCase() && <T style={styles.sub}>{eq.generic}</T>}
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 5 }}>
            {!gone && <T style={{ fontSize: 16, lineHeight: 22 }}>{flag(to)}</T>}
            <T weight="600" style={{ flex: 1, fontSize: big ? 18 : 16, lineHeight: big ? 24 : 22, color: gone ? tandem.red : tandem.ink }}>{local}</T>
          </View>
          <Sounds text={sounds} />
        </View>
        <View style={{ alignItems: "center", gap: 4, maxWidth: 96 }}>
          <Icon name={mark} color={tint} size={22} />
          {eq.status !== "same_name" && <T style={{ fontSize: 12, lineHeight: 15, color: tint, textAlign: "center" }}>{status[eq.status]}</T>}
        </View>
      </View>
      {!!eq.local_strength && <T style={styles.note}>{eq.local_strength}</T>}
      {!!eq.note && <T style={styles.note}>{eq.note}</T>}
      <T style={{ fontSize: 11.5, color: tandem.ink3 }}>{eq.source === "curated" ? t.medChecked : t.medAi}</T>
    </TCard>
  );
}

/**
 * A saved lookup (Saif's saved card): the name to ask for there, what it compares to at home, its category and the
 * country; on the right its ingredients, red when one is something the patient is allergic to; an ✕ to remove it.
 */
function SavedCard({ item, allergies, onOpen, onRemove }: { item: Saved; allergies: { substance: string }[]; onOpen: () => void; onRemove: () => void }) {
  const { t } = useSession();
  const eq = item.eq!;
  const gone = eq.status === "not_available_locally";
  const brand = gone ? item.q.name : eq.local_brands[0] || eq.local_name || item.q.name;
  const cat = categoryOf(eq, t);
  const ings = checkedIngredients(eq, allergies);
  const warn = ings.find(i => i.allergy);
  return (
    <View>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${brand}. ${gone ? t.medNotSold : t.comparesTo.replace("{name}", item.q.name)}. ${t.ingredients}: ${ings.map(i => i.name).join(", ")}${warn ? `. ${t.medsAllergyWarn.replace("{name}", warn.allergy!.substance)}` : ""}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.saved, gone && { borderColor: tandem.redLine, borderWidth: 1.5, backgroundColor: tandem.redSoft }, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <View style={{ flex: 1.1, gap: 4 }}>
        <T weight="700" numberOfLines={2} style={{ fontSize: 19, lineHeight: 24, color: gone ? tandem.red : tandem.ink }}>{brand}</T>
        <T style={{ fontSize: 12.5, lineHeight: 17, color: gone ? tandem.red : tandem.ink2 }}>{gone ? t.medNotSold : t.comparesTo.replace("{name}", item.q.name)}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
          {!!cat && (
            <View style={styles.cat}>
              <T weight="500" style={{ fontSize: 11.5, color: tandem.ink }}>{cat}</T>
            </View>
          )}
          <T style={{ fontSize: 14 }}>{flag(item.q.to)}</T>
        </View>
      </View>
      <View style={{ flex: 1, gap: 5, alignItems: "flex-start", paddingRight: 26 }}>
        <T style={{ fontSize: 11, color: tandem.ink3 }}>{t.ingredients}</T>
        {ings.map((i, n) => (
          <View key={i.name} style={[styles.ing, n === 0 && !i.allergy && styles.ingMain, !!i.allergy && styles.ingBad]}>
            {!!i.allergy && <Icon name="alert" color={tandem.red} size={12} />}
            <T weight={n === 0 || i.allergy ? "600" : "500"} style={{ fontSize: 12, color: i.allergy ? tandem.red : tandem.ink }}>{i.name}</T>
          </View>
        ))}
        {!!warn && <T style={{ fontSize: 11, lineHeight: 15, color: tandem.red }}>{t.medsAllergyWarn.replace("{name}", warn.allergy!.substance)}</T>}
      </View>
    </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.medsRemove} ${brand}`} hitSlop={10} onPress={onRemove} style={styles.x}>
        <Icon name="close" color={tandem.ink} size={18} />
      </Pressable>
    </View>
  );
}

export default function Medicines() {
  const { t, me } = useSession();
  const profile = useResource<Profile>("/profile");
  const homeName = profile.data?.basics.homeCountry?.trim() || "United States";
  const home = homeCode(homeName);
  const trip = me?.destinationCountry && me.destinationCountry !== OTHER_DESTINATION ? me.destinationCountry : null;

  // From defaults to home and To to the trip; either can be changed here without changing the profile.
  const [fromPick, setFrom] = useState<string | null>(null);
  const [toPick, setTo] = useState<string | null>(null);
  const from = fromPick ?? home;
  const to = toPick ?? (trip && trip !== from ? trip : null);
  const [tune, setTune] = useState(false);
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  const [tab, setTab] = useState<"mine" | "saved">("mine");

  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Saved | null>(null);
  const [error, setError] = useState(false);
  const [, bump] = useState(0);

  const meds = profile.data?.medications;
  const mine = useMemo(() => (meds ?? []).map(m => ({ id: m.id, name: m.brand || m.generic, generic: m.generic })).filter(m => m.name), [meds]);
  const mineKey = to && to !== home ? `${home}>${to}:${mine.map(m => m.name).join("|")}` : "";
  const [own, setOwn] = useState<{ key: string; items: Equivalent[] | null; failed?: boolean }>({ key: "", items: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!MEDICINES_AVAILABLE || !to || !mineKey || !mine.length) return;
    let live = true;
    findEquivalents(home, to, mine)
      .then(items => live && setOwn({ key: mineKey, items }))
      .catch(() => live && setOwn({ key: mineKey, items: null, failed: true }));
    return () => {
      live = false;
    };
    // `mine` is covered by mineKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mineKey, home, to, attempt]);

  async function run(q: Lookup) {
    if (!q.name.trim() || q.from === q.to) return;
    Keyboard.dismiss();
    setTune(false);
    setPicking(null);
    setBusy(true);
    setError(false);
    try {
      const [eq] = await findEquivalents(q.from, q.to, [{ id: "lookup", name: q.name.trim(), generic: "" }]);
      const hit = { q, eq: eq ?? null };
      setFound(hit);
      saved = [hit, ...saved.filter(r => !same(r.q, q))].slice(0, 12);
      bump(n => n + 1);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const current: Lookup | null = to ? { name: query.trim(), from, to } : null;
  // A result only shows while the box and countries still say what it was looked up for.
  const result = found && current && same(found.q, current) ? found : null;
  const ownNow = own.key === mineKey ? own : null;
  const retry = () => {
    setOwn({ key: "", items: null });
    setAttempt(n => n + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <NavyHeader title={t.medicineConverter} back={{ label: t.medicalId, onPress: () => router.navigate("/") }} right={<GearButton />}>
        <View style={styles.pair} accessible accessibilityLabel={`${countryName(from)} → ${to ? countryName(to) : t.chooseCountry}`}>
          <T style={styles.pairTxt}>{`${flag(from)} ${countryName(from)}`}</T>
          <Icon name="swap" color="rgba(255,255,255,0.75)" size={14} />
          <T style={styles.pairTxt}>{to ? `${flag(to)} ${countryName(to)}` : t.chooseCountry}</T>
        </View>
        <SearchPill
          accessibilityLabel={t.searchMedicine}
          value={query}
          onChangeText={setQuery}
          placeholder={t.searchMedicine}
          autoCorrect={false}
          autoCapitalize="none"
          maxLength={120}
          onSubmitEditing={() => current && void run(current)}
          onLeft={() => current && void run(current)}
          right={
            <Pressable accessibilityRole="button" accessibilityLabel={t.medCountries} accessibilityState={{ expanded: tune }} hitSlop={8} onPress={() => setTune(v => !v)} style={[styles.tune, tune && { backgroundColor: tandem.card }]}>
              <Icon name="sliders" color={tandem.ink} size={21} />
            </Pressable>
          }
        />
      </NavyHeader>

      <TandemBody style={{ paddingBottom: 140 }}>
        {!MEDICINES_AVAILABLE && <Notice tone="warn">{t.medUnavailable}</Notice>}

        {tune && (
          <TCard style={{ padding: 16, gap: 12, backgroundColor: "#ffffff" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.s }}>
              <CountryButton label={t.medFrom} code={from} on={picking === "from"} onPress={() => setPicking(p => (p === "from" ? null : "from"))} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.medSwap}
                disabled={!to}
                hitSlop={4}
                onPress={() => {
                  if (!to) return;
                  setFrom(to);
                  setTo(from);
                }}
                style={({ pressed }) => [styles.swap, pressed && { transform: [{ rotate: "180deg" }] }, !to && { opacity: 0.4 }]}
              >
                <Icon name="swap" color={tandem.ink} size={18} />
              </Pressable>
              <CountryButton label={t.medTo} code={to} on={picking === "to"} empty={t.chooseCountry} onPress={() => setPicking(p => (p === "to" ? null : "to"))} />
            </View>
            {picking && (
              <CountryPicker
                label={picking === "from" ? t.medFromCountry : t.medToCountry}
                value={picking === "from" ? from : to}
                onChange={code => {
                  if (picking === "from") setFrom(code);
                  else setTo(code);
                  setPicking(null);
                }}
              />
            )}
            {to === from && <Notice tone="warn">{t.medSameCountry}</Notice>}
          </TCard>
        )}
        {!to && <Notice>{t.medPickCountry}</Notice>}
        {!!query.trim() && !result && (
          <Button busy={busy} disabled={!to || to === from} onPress={() => current && void run(current)} label={t.medConvert}>
            {t.medConvert}
          </Button>
        )}
        {error && <Notice tone="error">{t.medFailed}</Notice>}
        {result && (result.eq ? <MedCard big eq={result.eq} to={result.q.to} name={result.q.name} /> : <Notice>{t.medNothing}</Notice>)}

        <Segmented
          label={t.medicineConverter}
          value={tab}
          onChange={setTab}
          options={[
            { value: "mine", label: t.yourMedicinesTab },
            { value: "saved", label: t.savedMedicinesTab },
          ]}
        />

        {tab === "mine" ? (
          <>
            {to && to !== home && mine.length > 0 && <T weight="600" style={{ fontSize: 17, color: tandem.ink, marginTop: 2 }}>{t.medYoursIn.replace("{country}", countryName(to))}</T>}
            {((!profile.data && profile.loading) || (to && to !== home && mine.length > 0 && !ownNow)) && <Loading />}
            {profile.data && mine.length === 0 && <T style={styles.calm}>{t.medNoneYours}</T>}
            {ownNow?.failed && (
              <View style={{ gap: space.m }}>
                <Notice tone="error">{t.medFailed}</Notice>
                <Button secondary onPress={retry}>{t.retry}</Button>
              </View>
            )}
            {to && ownNow?.items?.map((eq, i) => <MedCard key={eq.id ?? i} eq={eq} to={to} name={eq.input || eq.home_name} />)}
            {ownNow?.items && (
              <Pressable accessibilityRole="button" accessibilityLabel={t.medRefresh} onPress={retry} hitSlop={8} style={{ alignSelf: "center", padding: 8 }}>
                <T weight="500" style={{ color: tandem.navy3, fontSize: 14 }}>{t.medRefresh}</T>
              </Pressable>
            )}
          </>
        ) : saved.some(s => s.eq) ? (
          saved.map(s =>
            s.eq ? (
              <SavedCard
                key={`${s.q.name}|${s.q.from}|${s.q.to}`}
                item={s}
                allergies={profile.data?.allergies ?? []}
                onOpen={() => {
                  setQuery(s.q.name);
                  setFrom(s.q.from);
                  setTo(s.q.to);
                  setFound(s);
                }}
                onRemove={() => {
                  saved = saved.filter(x => !same(x.q, s.q));
                  bump(n => n + 1);
                }}
              />
            ) : null,
          )
        ) : (
          <T style={styles.calm}>{t.noSaved}</T>
        )}
        <Footnote>{t.medDisclaimer}</Footnote>
      </TandemBody>
    </View>
  );
}

function CountryButton({ label, code, on, empty, onPress }: { label: string; code: string | null; on: boolean; empty?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${code ? countryName(code) : empty}`}
      accessibilityState={{ expanded: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.country, on && { borderColor: tandem.navy3 }, pressed && { backgroundColor: tandem.card2 }]}
    >
      <T style={{ fontSize: 11, color: tandem.ink3 }}>{label}</T>
      <T weight="500" numberOfLines={1} style={{ fontSize: 14.5, color: tandem.ink }}>{code ? `${flag(code)} ${countryName(code)}` : empty}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: -6 },
  pairTxt: { color: "rgba(255,255,255,0.88)", fontSize: 13.5 },
  tune: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", marginRight: -6 },
  swap: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line },
  country: { flex: 1, gap: 1, minHeight: 52, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1.5, borderColor: tandem.line2, backgroundColor: "#ffffff", justifyContent: "center" },
  med: { padding: 18, gap: 6 },
  sub: { fontSize: 14, lineHeight: 19, color: tandem.ink2 },
  note: { fontSize: 14, lineHeight: 20, color: tandem.ink },
  calm: { fontSize: 14, lineHeight: 20, color: tandem.ink2, textAlign: "center", paddingVertical: 10 },
  saved: { flexDirection: "row", gap: 12, padding: 16, paddingRight: 14, borderRadius: 16, backgroundColor: tandem.card, borderWidth: 1, borderColor: tandem.line },
  cat: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: "#ffffff", borderWidth: 1, borderColor: tandem.line },
  ing: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 11, backgroundColor: "#ffffff", borderWidth: 1, borderColor: tandem.line },
  ingMain: { backgroundColor: tandem.gold2, borderColor: tandem.gold2 },
  ingBad: { backgroundColor: tandem.redSoft, borderColor: tandem.redLine },
  x: { position: "absolute", top: 10, right: 10, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});

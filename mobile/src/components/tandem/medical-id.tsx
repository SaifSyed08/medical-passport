// The Medical ID on Home (Saif's HomeCard.tsx / home.css, on navy): the face, name, date of birth and blood type that
// peek above the arch, then the whole health record once it's pulled up. Everything the old Health tab did lives here:
// each section adds and edits through the same screens, and the record can show as a doctor reads it (stored
// translation, else the AI translation, else English marked EN).
import { router, type Href } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LANGUAGE_NAMES, SEVERITY_LABELS, destinationName, type Language, type Profile, type RecordItem } from "@shared/tessera";
import type { ItemKind } from "@/lib/profile";
import { aiField, recordText, useTranslation, type RecordText } from "@/lib/translate";
import { useSession } from "@/lib/session";
import { tandem } from "@/lib/theme";
import { Icon, type IconName } from "../icons";
import { Gold, T } from "../ui";
import { DoctorViewButton } from "./doctor-view";
import { Portrait } from "./portrait";

type Translatable = { tr?: Partial<Record<string, Partial<Record<string, string>>>> };
type Shown = { text: string; en: boolean };

/** A field as a doctor reading `lang` sees it: the stored translation, else the AI one, else the English marked EN. */
function inLang(lang: Language, item: Translatable & { id: string }, field: string, original: string, ai?: { data: RecordText | null; list: keyof RecordText }): Shown {
  if (lang === "en" || !original) return { text: original, en: false };
  const stored = item.tr?.[lang]?.[field];
  if (stored) return { text: stored, en: false };
  const machine = ai && aiField(ai.data, ai.list, item.id, field);
  return machine ? { text: machine, en: false } : { text: original, en: true };
}

/** Text with a small "EN" tag when it hasn't been translated into the language being shown. */
function Tx({ v, style, weight }: { v: Shown; style?: object; weight?: "500" | "600" }) {
  return (
    <T weight={weight} style={style}>
      {v.text}
      {v.en ? <T style={styles.enTag}>{"  EN"}</T> : null}
    </T>
  );
}

/** 2004-03-12 -> 03/12/04, the way Saif's card shows it. */
const shortDob = (dob?: string | null) => {
  const m = dob ? /^(\d{4})-(\d{2})-(\d{2})/.exec(dob) : null;
  return m ? `${m[2]}/${m[3]}/${m[1].slice(2)}` : "";
};

/** The row that peeks above the arch: picture, name, date of birth, blood type in gold. */
export function IdRow({ profile, onPress, label }: { profile?: Profile; onPress?: () => void; label?: string }) {
  const { me, t } = useSession();
  const name = me?.traveler.name || t.notRecorded;
  const blood = profile && profile.bloodType !== "Unknown" ? profile.bloodType : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? `${name}. ${t.dob} ${me?.traveler.dob ?? t.notRecorded}${blood ? `. ${t.bloodType} ${blood}` : ""}`} onPress={onPress} disabled={!onPress} style={styles.id}>
      {({ pressed }) => (
        <>
          <View style={[styles.face, pressed && { transform: [{ scale: 0.96 }] }]}>
            <Portrait name={name} sample={me?.traveler.sample} size={112} radius={14} />
          </View>
          <View style={styles.who}>
            <T weight="600" style={{ color: "#ffffff", fontSize: 19, lineHeight: 24 }}>{name}</T>
            <T style={{ color: "rgba(255,255,255,0.75)", fontSize: 12, letterSpacing: 0.3 }}>{shortDob(me?.traveler.dob)}</T>
          </View>
          {blood && <T weight="600" style={styles.blood}>{blood}</T>}
        </>
      )}
    </Pressable>
  );
}

/** One section on navy: gold icon, white title (and count), an optional gold + or pencil on the right. */
function Sec({ icon, title, count, action, children }: { icon: IconName; title: string; count?: number; action?: { label: string; onPress: () => void; edit?: boolean }; children: ReactNode }) {
  return (
    <View style={{ gap: 9 }}>
      <View style={styles.secHead}>
        <Icon name={icon} color={tandem.gold2} size={18} />
        {/* the count rides on the title's last word (no-break space), so a wrapped title keeps it beside it */}
        <T weight="600" accessibilityRole="header" accessibilityLabel={count == null ? title : `${title}, ${count}`} style={{ flex: 1, color: "#ffffff", fontSize: 18, lineHeight: 23 }}>
          {title}
          {count ? <T style={styles.sup}>{`\u00a0\u00a0${count}`}</T> : null}
        </T>
        {action && (
          <Pressable accessibilityRole="button" accessibilityLabel={action.label} hitSlop={8} onPress={action.onPress} style={({ pressed }) => [styles.addShadow, pressed && { transform: [{ scale: 0.88 }, { rotate: action.edit ? "0deg" : "90deg" }] }]}>
            <Gold style={styles.add}>
              <Icon name={action.edit ? "edit" : "plus"} color={tandem.ink} size={action.edit ? 14 : 16} stroke={2} />
            </Gold>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

function Box({ children, dashed }: { children: ReactNode; dashed?: boolean }) {
  return <View style={[styles.box, dashed && styles.dashed]}>{children}</View>;
}

function Item({ children, right, onPress, label, first }: { children: ReactNode; right?: ReactNode; onPress?: () => void; label?: string; first?: boolean }) {
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} accessibilityLabel={label} onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.item, !first && styles.itemLine, pressed && { backgroundColor: "rgba(255,255,255,0.06)" }]}>
      <View style={{ flex: 1, gap: 3 }}>{children}</View>
      {right}
    </Pressable>
  );
}

function Empty({ children }: { children: string }) {
  return <T style={styles.empty}>{children}</T>;
}

const SEV = {
  severe: ["#ffc4c4", "#e46a7a", "rgba(200,60,90,0.32)"],
  moderate: ["#ffe2a3", "#d7a948", "rgba(215,169,72,0.22)"],
  mild: ["#ece9e4", "rgba(220,210,190,0.55)", "rgba(150,140,130,0.3)"],
} as const;

/** The record, section by section, shown in `lang` (English, or the doctor's language when the patient flips it). */
export function MedicalIdBody({ profile: p, records, lang }: { profile: Profile; records?: RecordItem[]; lang: Language }) {
  const { t, me } = useSession();
  const docLang: Language = me?.language ?? "en";
  const tr = useTranslation(recordText(p, records), docLang, lang !== "en");
  const ai = (list: keyof RecordText) => ({ data: tr.data, list });
  const add = (kind: ItemKind, label: string) => ({ label: `${t.add} ${label}`, onPress: () => router.push({ pathname: "/item/[kind]", params: { kind } }) });
  const editTo = (href: Href, label: string) => ({ label: `${t.edit} ${label}`, edit: true, onPress: () => router.push(href) });
  const edit = (kind: ItemKind, id: string) => () => router.push({ pathname: "/item/[kind]", params: { kind, id } });
  const hasInsurance = Object.values(p.insurance).some(v => v.trim());
  const trip = destinationName(me?.destinationCountry);

  return (
    <View style={{ gap: 20 }}>
      {/* The QR a doctor scans, next to the record it opens. */}
      <DoctorViewButton />
      {lang !== "en" && (
        <T style={styles.note}>
          {tr.loading ? t.trLoading : tr.error ? t.trFailed : tr.data ? t.trAi.replace("{country}", trip ?? LANGUAGE_NAMES[lang]) : t.viewAsDoctor.replace("{lang}", LANGUAGE_NAMES[lang])}
        </T>
      )}

      <Sec icon="alert" title={t.allergies} count={p.allergies.length} action={add("allergy", t.allergies)}>
        <Box>
          {p.allergies.length === 0 && <Empty>{t.noneYet}</Empty>}
          {p.allergies.map((a, i) => {
            const substance = inLang(lang, a, "substance", a.substance, ai("allergies"));
            const reaction = inLang(lang, a, "reaction", a.reaction, ai("allergies"));
            const severity = SEVERITY_LABELS[lang][a.severity];
            const c = SEV[a.severity];
            return (
              <Item
                key={a.id}
                first={i === 0}
                onPress={edit("allergy", a.id)}
                label={`${substance.text}, ${severity}. ${reaction.text}`}
                right={
                  <View style={[styles.sev, { borderColor: c[1], backgroundColor: c[2] }]}>
                    <T weight="500" style={{ color: c[0], fontSize: 11.5 }}>{severity}</T>
                  </View>
                }
              >
                <Tx weight="600" style={styles.title} v={substance} />
                {!!a.reaction && <Tx style={styles.detail} v={reaction} />}
              </Item>
            );
          })}
        </Box>
      </Sec>

      <Sec icon="pill" title={t.medications} count={p.medications.length} action={add("medication", t.medications)}>
        <Box>
          {p.medications.length === 0 && <Empty>{t.noneYet}</Empty>}
          {p.medications.map((m, i) => {
            const generic = inLang(lang, m, "generic", m.generic, ai("medications"));
            const schedule = inLang(lang, m, "schedule", m.schedule, ai("medications"));
            const purpose = inLang(lang, m, "purpose", m.purpose, ai("medications"));
            const title = m.brand ? `${m.brand}${m.dose ? ` ${m.dose}` : ""}` : null;
            const more = [generic, schedule].filter(x => x.text);
            const line = { text: more.map(x => x.text).join(" · "), en: more.some(x => x.en) };
            return (
              <Item key={m.id} first={i === 0} onPress={edit("medication", m.id)} label={[title, generic.text, schedule.text, purpose.text].filter(Boolean).join(". ")}>
                {title ? <T weight="600" style={styles.title}>{title}</T> : <Tx weight="600" style={styles.title} v={{ ...generic, text: `${generic.text}${m.dose ? ` ${m.dose}` : ""}` }} />}
                {!!title && !!line.text && <Tx style={styles.detail} v={line} />}
                {!!purpose.text && <Tx style={[styles.detail, { color: "rgba(255,255,255,0.55)" }]} v={purpose} />}
              </Item>
            );
          })}
        </Box>
      </Sec>

      <Sec icon="history" title={t.history} count={p.conditions.length} action={add("condition", t.conditions)}>
        <Box dashed>
          {p.conditions.length === 0 && <Empty>{t.noneYet}</Empty>}
          {p.conditions.map((c, i) => {
            const name = inLang(lang, c, "name", c.name, ai("conditions"));
            const note = inLang(lang, c, "note", c.note, ai("conditions"));
            return (
              <Item key={c.id} first={i === 0} onPress={edit("condition", c.id)} label={`${name.text}${note.text ? `. ${note.text}` : ""}`}>
                <Tx weight="600" style={styles.title} v={name} />
                {!!c.note && <Tx style={styles.detail} v={note} />}
              </Item>
            );
          })}
        </Box>
      </Sec>

      <Sec icon="vitals" title={t.basics} action={editTo("/basics", t.basics)}>
        <Box>
          <Item first>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Vital label={t.bloodType} value={p.bloodType === "Unknown" ? "—" : p.bloodType} empty={p.bloodType === "Unknown"} />
              <Vital label={t.heightCm} value={p.basics.heightCm == null ? "—" : `${p.basics.heightCm} cm`} empty={p.basics.heightCm == null} />
              <Vital label={t.weightKg} value={p.basics.weightKg == null ? "—" : `${p.basics.weightKg} kg`} empty={p.basics.weightKg == null} />
            </View>
            {p.basics.sex || p.basics.homeCountry ? <T style={[styles.detail, { marginTop: 6 }]}>{[p.basics.sex, p.basics.homeCountry].filter(Boolean).join(" · ")}</T> : null}
          </Item>
        </Box>
      </Sec>

      <Sec icon="phone" title={t.contacts} count={p.contacts.length} action={add("contact", t.contacts)}>
        <Box>
          {p.contacts.length === 0 && <Empty>{t.noneYet}</Empty>}
          {p.contacts.map((c, i) => {
            const r = inLang(lang, c, "relationship", c.relationship, ai("contacts"));
            return (
              <Item key={c.id} first={i === 0} onPress={edit("contact", c.id)} label={[c.name, r.text, c.phone].filter(Boolean).join(", ")}>
                <T weight="600" style={styles.title}>{c.name}</T>
                <Tx style={styles.detail} v={{ text: [r.text, c.phone].filter(Boolean).join(" · "), en: r.en }} />
              </Item>
            );
          })}
        </Box>
      </Sec>

      <Sec icon="insurance" title={t.insurance} action={editTo("/insurance", t.insurance)}>
        <Box>
          {hasInsurance ? (
            <Item first>
              <T weight="600" style={styles.title}>{p.insurance.plan || t.notRecorded}</T>
              <T style={styles.detail}>{[p.insurance.memberId && `${t.memberId} ${p.insurance.memberId}`, p.insurance.group && `${t.group} ${p.insurance.group}`].filter(Boolean).join(" · ")}</T>
            </Item>
          ) : (
            <Empty>{t.noneYetInsurance}</Empty>
          )}
        </Box>
      </Sec>

      <View style={styles.chips}>
        <Chip label={t.catVaccination} onPress={() => router.navigate({ pathname: "/documents-all", params: { filter: "vaccination" } })} />
        <Chip label={t.catXray} onPress={() => router.navigate({ pathname: "/documents-all", params: { filter: "xray" } })} />
        <Chip label={t.settings} onPress={() => router.push("/settings")} />
      </View>
      <T style={styles.note}>{t.untranslatedNote}</T>
    </View>
  );
}

function Vital({ label, value, empty }: { label: string; value: string; empty: boolean }) {
  return (
    <View style={{ flex: 1, gap: 1 }}>
      <T weight="600" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 20, color: empty ? "rgba(255,255,255,0.45)" : "#ffffff" }}>{value}</T>
      <T numberOfLines={2} style={{ fontSize: 11.5, lineHeight: 15, color: "rgba(255,255,255,0.66)" }}>{label}</T>
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.chip, pressed && { transform: [{ scale: 0.93 }], backgroundColor: "rgba(90,130,220,0.42)" }]}>
      <T weight="500" style={{ color: "#ffffff", fontSize: 12.5 }}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  id: { flexDirection: "row", alignItems: "flex-start", gap: 15, padding: 15, paddingLeft: 14 },
  face: { borderRadius: 14, borderWidth: 1.5, borderColor: "#d8b35c", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  who: { flex: 1, gap: 4, paddingTop: 14, paddingRight: 34 },
  blood: { position: "absolute", top: 31, right: 18, color: tandem.gold, fontSize: 13, letterSpacing: 0.3 },
  secHead: { flexDirection: "row", alignItems: "center", gap: 9, paddingLeft: 2, minHeight: 34 },
  sup: { fontSize: 12, color: "rgba(255,255,255,0.75)" },
  addShadow: { borderRadius: 17, shadowColor: tandem.gold, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  add: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  box: { borderRadius: 13, backgroundColor: "rgba(124,140,210,0.15)", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)", overflow: "hidden" },
  dashed: { backgroundColor: "rgba(60,100,200,0.14)", borderWidth: 1.5, borderStyle: "dashed", borderColor: "rgba(214,196,150,0.55)" },
  item: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 12, paddingHorizontal: 15, minHeight: 48 },
  itemLine: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.10)" },
  title: { color: "#ffffff", fontSize: 14.5, lineHeight: 19 },
  detail: { color: "rgba(255,255,255,0.7)", fontSize: 12.5, lineHeight: 17 },
  empty: { color: "rgba(255,255,255,0.6)", fontSize: 12.5, paddingHorizontal: 15, paddingVertical: 16 },
  enTag: { fontSize: 10, color: tandem.gold2, letterSpacing: 0.5 },
  sev: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 2.5, alignSelf: "flex-start" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, borderColor: "rgba(255,255,255,0.16)", backgroundColor: "rgba(70,110,200,0.3)", alignItems: "center", justifyContent: "center" },
  note: { color: "rgba(255,255,255,0.66)", fontSize: 12, lineHeight: 17 },
});

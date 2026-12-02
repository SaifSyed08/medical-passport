import * as Brightness from "expo-brightness";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Card } from "@shared/tessera";
import { useResource } from "@/lib/cache";
import { clinicianHint } from "@/lib/i18n";
import { CARD_KEY, useSession } from "@/lib/session";
import { LinearGradient } from "expo-linear-gradient";
import { space, tandem } from "@/lib/theme";
import { TandemWordmark } from "@/components/mark";
import { Button, DemoBanner, T } from "@/components/ui";
import { storage } from "@/lib/storage";

/** Full-screen "Show to a doctor" mode: big QR on a white card over Tandem navy, brightness raised, restored on exit. */
export default function Show() {
  const { me, t } = useSession();
  const card = useResource<Card>("/card");
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const size = Math.min(width - 64, height * 0.45, 360);
  const [saved, setSaved] = useState<Card | null>(null);
  useEffect(() => {
    storage.get(CARD_KEY).then(v => v && setSaved(JSON.parse(v) as Card)).catch(() => {});
  }, []);

  useEffect(() => {
    let previous: number | null = null;
    Brightness.getBrightnessAsync()
      .then(b => {
        previous = b;
        return Brightness.setBrightnessAsync(1);
      })
      .catch(() => {});
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    return () => {
      if (Platform.OS === "android") void Brightness.restoreSystemBrightnessAsync().catch(() => {});
      else if (previous !== null) void Brightness.setBrightnessAsync(previous).catch(() => {});
    };
  }, []);

  const c = card.data ?? saved;
  const url = c?.status === "active" ? c.cardUrl : null;
  return (
    <LinearGradient colors={tandem.headGrad} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={[styles.wrap, { paddingTop: insets.top + space.l, paddingBottom: insets.bottom + space.l }]}>
      <DemoBanner onNavy />
      <View style={{ alignItems: "center", gap: space.xl, alignSelf: "stretch" }}>
        <TandemWordmark size={24} color="#ffffff" />
        <View accessible accessibilityRole="image" accessibilityLabel={`QR code for ${me?.traveler.name ?? "your"} Tandem card`} style={styles.qr}>
          {url ? <QRCode value={url} size={size} ecl="M" color={tandem.ink} /> : <View style={{ width: size, height: size }} />}
        </View>
        <T weight="600" style={{ fontSize: 28, color: "#ffffff", textAlign: "center", letterSpacing: -0.2 }}>{me?.traveler.name}</T>
        <T style={{ fontSize: 15, color: "rgba(255,255,255,0.85)", textAlign: "center", lineHeight: 22, paddingHorizontal: space.l }}>{t.showHint}</T>
        {me && me.language !== "en" && <T style={{ fontSize: 14, color: tandem.gold2, textAlign: "center" }}>{clinicianHint[me.language]}</T>}
        <T style={{ fontSize: 14, color: "rgba(255,255,255,0.75)", textAlign: "center" }}>{clinicianHint.en}</T>
      </View>
      <Button onPress={() => router.back()} style={{ minWidth: 200 }}>{t.close}</Button>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: space.xl, justifyContent: "space-between", alignItems: "center" },
  // A quiet zone of white around the code, edged in gold light like Tandem's cards on navy.
  qr: { padding: 18, backgroundColor: "white", borderRadius: 22, borderWidth: 1.5, borderColor: tandem.gold2, shadowColor: tandem.gold, shadowOpacity: 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
});

import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import type { CardStatus } from "@shared/tessera";
import { useSession } from "@/lib/session";
import { cardThemes, poppins, radius, tandem, type CardTheme } from "@/lib/theme";
import { TandemMark, TandemWordmark } from "./mark";
import { Pill, T } from "./ui";

/**
 * Wallet-style card in Tandem's look: a navy face edged in gold light, the T mark, the name in Poppins.
 * The QR is rendered only from the backend-provided `qrValue`, never built on the device.
 */
export function CardFace({
  name,
  serial,
  status,
  qrValue,
  theme = "midnight",
  qrSize = 84,
}: {
  name: string;
  serial: string;
  status: CardStatus;
  qrValue?: string;
  theme?: CardTheme;
  qrSize?: number;
}) {
  const { t } = useSession();
  const th = cardThemes[theme];
  const statusLabel = status === "active" ? t.cardActive : status === "frozen" ? t.cardFrozen : t.cardVoided;
  return (
    <View
      accessible
      accessibilityLabel={`${t.cardTitle}. ${name}. ${statusLabel}. ${serial}`}
      style={styles.shadow}
    >
      <LinearGradient colors={th.fill} start={{ x: 0, y: 0.1 }} end={{ x: 1, y: 0.9 }} style={[styles.card, { borderColor: th.edge }]}>
        <View style={styles.watermark} importantForAccessibility="no-hide-descendants">
          <TandemMark size={250} color={th.ink} opacity={0.06} />
        </View>
        <View style={styles.top}>
          <TandemWordmark size={15} color={th.ink} />
          <Pill tone={status === "active" ? "ok" : status === "frozen" ? "warn" : "muted"}>{statusLabel}</Pill>
        </View>
        <View style={styles.bottom}>
          <View style={{ flex: 1, gap: 6 }}>
            <T weight="500" style={{ color: tandem.gold2, fontSize: 9.5, letterSpacing: 1.6 }}>MEDICAL ID · DEMO</T>
            <T numberOfLines={2} adjustsFontSizeToFit style={{ color: th.ink, fontFamily: poppins["600"], fontSize: 26, letterSpacing: -0.3, lineHeight: 31 }}>{name}</T>
            <T style={{ color: th.ink, fontSize: 10, letterSpacing: 1.4, opacity: 0.7 }}>{serial}</T>
          </View>
          {qrValue ? (
            <View style={[styles.qr, status !== "active" && { opacity: 0.35 }]} importantForAccessibility="no-hide-descendants">
              <QRCode value={qrValue} size={qrSize} ecl="M" />
            </View>
          ) : null}
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { borderRadius: radius.card, shadowColor: tandem.navyDeep, shadowOpacity: 0.35, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  card: { aspectRatio: 1.586, borderRadius: radius.card, borderWidth: 1, padding: 20, justifyContent: "space-between", overflow: "hidden" },
  watermark: { position: "absolute", right: -60, top: -40, transform: [{ rotate: "12deg" }] },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  bottom: { flexDirection: "row", alignItems: "flex-end", gap: 14 },
  qr: { backgroundColor: "white", padding: 7, borderRadius: 10, borderWidth: 1.5, borderColor: tandem.gold2 },
});

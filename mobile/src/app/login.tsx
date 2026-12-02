import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API_URL, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { space, tandem } from "@/lib/theme";
import { Button, DemoBanner, Logo, Notice, Segmented, T } from "@/components/ui";

// Sign in, in Tandem's look: the wordmark and promise on navy (edged in gold light), the two demo doors below.
export default function Login() {
  const { signedIn, signIn, t, uiLang, setUiLang } = useSession();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<"" | "jordan-rivera" | "blank">("");
  const [error, setError] = useState("");
  if (signedIn) return <Redirect href="/" />;

  async function go(code: "jordan-rivera" | "blank") {
    setBusy(code);
    setError("");
    try {
      await signIn(code);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(e instanceof ApiError && e.offline ? t.offline.split(".")[0] + "." : t.errorGeneric);
    } finally {
      setBusy("");
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#ffffff" }} contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <StatusBar style="light" />
      <View style={styles.glow}>
        <LinearGradient colors={tandem.headGrad} locations={[0, 0.55, 1]} style={[styles.head, { paddingTop: insets.top + 28 }]}>
          <Logo presenter={false} size={30} color="#ffffff" />
          <T weight="700" accessibilityRole="header" style={{ color: "#ffffff", fontSize: 38, lineHeight: 44, letterSpacing: -0.4, marginTop: 28 }}>{t.loginTitle}</T>
          <T style={{ color: "rgba(255,255,255,0.85)", fontSize: 16, lineHeight: 24 }}>{t.loginLead}</T>
        </LinearGradient>
      </View>
      <View style={{ gap: space.m, padding: space.xl, paddingTop: 28 }}>
        {!API_URL && <Notice tone="error">{t.apiMissing}</Notice>}
        {!!error && <Notice tone="error">{error}</Notice>}
        <Button onPress={() => go("jordan-rivera")} busy={busy === "jordan-rivera"} disabled={!API_URL || !!busy}>{t.loginSample}</Button>
        <Button secondary onPress={() => go("blank")} busy={busy === "blank"} disabled={!API_URL || !!busy}>{t.loginBlank}</Button>
        <T style={{ fontSize: 13, color: tandem.ink2, lineHeight: 19 }}>{t.loginBlankNote}</T>
        <Notice>{t.loginNote}</Notice>
        <View style={{ gap: space.s, marginTop: space.m }}>
          <T weight="500" style={{ fontSize: 13.5, color: tandem.ink2 }}>{t.appLanguage}</T>
          <Segmented label={t.appLanguage} value={uiLang} onChange={setUiLang} options={[{ value: "en", label: "English" }, { value: "es", label: "Español" }, { value: "ja", label: "日本語" }]} />
        </View>
        <DemoBanner />
        {!!API_URL && <T style={{ fontSize: 11.5, color: tandem.ink3, textAlign: "center" }}>API: {API_URL}</T>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  glow: { backgroundColor: "#f7d68a", paddingBottom: 2, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, shadowColor: tandem.gold, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  head: { paddingHorizontal: space.xl, paddingBottom: 34, gap: 10, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
});

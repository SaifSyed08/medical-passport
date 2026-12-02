import { NotoSansJP_400Regular } from "@expo-google-fonts/noto-sans-jp/400Regular";
import { NotoSansJP_700Bold } from "@expo-google-fonts/noto-sans-jp/700Bold";
import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Poppins_800ExtraBold } from "@expo-google-fonts/poppins/800ExtraBold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActivityWatcher } from "@/lib/activity";
import { ScanProvider } from "@/lib/scans";
import { SessionProvider, useSession } from "@/lib/session";
import { poppins, tandem } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

function Root() {
  const { ready, t } = useSession();
  const [fontsLoaded, fontError] = useFonts({
    NotoSansJP_400Regular,
    NotoSansJP_700Bold,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });
  const done = ready && (fontsLoaded || !!fontError);
  useEffect(() => {
    if (done) void SplashScreen.hideAsync();
  }, [done]);
  if (!done) return null;
  return (
    <>
      <StatusBar style="dark" />
      <ActivityWatcher />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#ffffff" },
          headerTintColor: tandem.navy2,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: "#ffffff" },
          headerTitleStyle: { fontFamily: poppins["600"], color: tandem.ink },
          headerBackTitleStyle: { fontFamily: poppins["400"] },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="talk" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
        <Stack.Screen name="login" options={{ gestureEnabled: false }} />
        <Stack.Screen name="show" options={{ presentation: "fullScreenModal", animation: "fade" }} />
        <Stack.Screen name="presenter" options={{ presentation: "modal" }} />
        <Stack.Screen name="emergency-preview" options={{ presentation: "modal" }} />
        <Stack.Screen name="item/[kind]" options={{ presentation: "modal" }} />
        <Stack.Screen name="basics" options={{ presentation: "modal" }} />
        <Stack.Screen name="setup" options={{ gestureEnabled: false }} />
        <Stack.Screen name="details" options={{ presentation: "modal" }} />
        <Stack.Screen name="insurance" options={{ presentation: "modal" }} />
        <Stack.Screen name="trip" options={{ presentation: "modal" }} />
        <Stack.Screen name="review" options={{ presentation: "modal" }} />
        <Stack.Screen name="type-record" options={{ presentation: "modal" }} />
        <Stack.Screen name="activity" options={{ headerShown: true, title: t.accessLog, headerBackTitle: t.settings }} />
        <Stack.Screen name="record/[id]" options={{ headerShown: true, title: t.records, headerBackTitle: t.records }} />
      </Stack>
    </>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <ScanProvider>
          <Root />
        </ScanProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

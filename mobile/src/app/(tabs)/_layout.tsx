import { Redirect, Tabs } from "expo-router";
import { useSession } from "@/lib/session";
import { TandemTabBar } from "@/components/tandem/nav";

// Tandem's three places (Saif's design): Interpret on the left, Home (the Medical ID) in the middle, Documents on the
// right. The medicine converter opens from Home and Settings (with privacy and the access log) from the gear.
// Home opens first even though Interpret sits to its left in the nav.
export const unstable_settings = { anchor: "index" };

export default function TabsLayout() {
  const { signedIn, me, t } = useSession();
  if (!signedIn) return <Redirect href="/login" />;
  // A blank profile picks a name, date of birth and destination before seeing the card.
  if (me?.traveler.needsSetup) return <Redirect href="/setup" />;
  return (
    <Tabs
      backBehavior="initialRoute"
      tabBar={props => <TandemTabBar {...props} />}
      screenOptions={{ headerShown: false, animation: "shift", sceneStyle: { backgroundColor: "#ffffff" } }}
    >
      <Tabs.Screen name="interpreter" options={{ title: t.tabInterpreter }} />
      <Tabs.Screen name="index" options={{ title: t.medicalId }} />
      <Tabs.Screen name="documents" options={{ title: t.documents }} />
      {/* Reached from Home and from Documents. The nav draws only three buttons, so these stay out of it on their own; it
          lights the button they belong to. (href: null would drop them from the navigator in this Expo Router.) */}
      <Tabs.Screen name="medicines" options={{ title: t.medicineConverter }} />
      <Tabs.Screen name="documents-all" options={{ title: t.allDocuments }} />
    </Tabs>
  );
}

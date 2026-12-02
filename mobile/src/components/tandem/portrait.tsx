import { Text, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { poppins, tandem } from "@/lib/theme";

// The patient's picture. The sample traveler (Jordan Rivera) has Saif's illustration (interpreter/public/portraits,
// made up like the patient); everyone else gets their initials on a navy tile. Decorative: the name sits beside it.
const JORDAN = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 120 120\"><defs><linearGradient id=\"bg\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#cfe0f5\"/><stop offset=\"1\" stop-color=\"#9fbbe3\"/></linearGradient></defs><rect width=\"120\" height=\"120\" fill=\"url(#bg)\"/><path d=\"M16 120c2-20 18-30 44-30s42 10 44 30z\" fill=\"#33415e\"/><path d=\"M50 84h20v10c-3 4-7 6-10 6s-7-2-10-6z\" fill=\"#9c6544\"/><path d=\"M46 92c4 6 9 9 14 9s10-3 14-9l6 3c-5 8-12 12-20 12s-15-4-20-12z\" fill=\"#7f8ca6\"/><ellipse cx=\"34\" cy=\"63\" rx=\"4.5\" ry=\"6.5\" fill=\"#b67c55\"/><ellipse cx=\"86\" cy=\"63\" rx=\"4.5\" ry=\"6.5\" fill=\"#b67c55\"/><path d=\"M35 56c0-17 11-29 25-29s25 12 25 29c0 18-11 31-25 31S35 74 35 56z\" fill=\"#b67c55\"/><g fill=\"#1d1714\"><circle cx=\"40\" cy=\"40\" r=\"9\"/><circle cx=\"48\" cy=\"32\" r=\"9\"/><circle cx=\"58\" cy=\"28\" r=\"10\"/><circle cx=\"68\" cy=\"29\" r=\"10\"/><circle cx=\"77\" cy=\"34\" r=\"9\"/><circle cx=\"82\" cy=\"43\" r=\"8\"/><circle cx=\"37\" cy=\"48\" r=\"7\"/><circle cx=\"60\" cy=\"35\" r=\"9\"/><circle cx=\"70\" cy=\"38\" r=\"8\"/><circle cx=\"50\" cy=\"38\" r=\"8\"/></g><path d=\"M44 57c3-2 7-2 10-1M66 56c3-1 7-1 10 1\" stroke=\"#1d1714\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"/><ellipse cx=\"49.5\" cy=\"64\" rx=\"2.4\" ry=\"2.8\" fill=\"#1d1715\"/><ellipse cx=\"70.5\" cy=\"64\" rx=\"2.4\" ry=\"2.8\" fill=\"#1d1715\"/><circle cx=\"50.4\" cy=\"63\" r=\".8\" fill=\"#fff\"/><circle cx=\"71.4\" cy=\"63\" r=\".8\" fill=\"#fff\"/><path d=\"M60 66c-1 4-2 6-3 7 1 1 4 1 6 0\" stroke=\"#9c6544\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"44\" cy=\"72\" rx=\"4\" ry=\"2.4\" fill=\"#e0767a\" opacity=\".22\"/><ellipse cx=\"76\" cy=\"72\" rx=\"4\" ry=\"2.4\" fill=\"#e0767a\" opacity=\".22\"/><path d=\"M53 79c4 3 10 3 14 0\" stroke=\"#8e5240\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"/></svg>";

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]!.toUpperCase())
    .join("") || "?";

export function Portrait({ name, sample, size, radius = 14 }: { name: string; sample?: boolean; size: number; radius?: number }) {
  const jordan = sample && name === "Jordan Rivera";
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{ width: size, height: size, borderRadius: radius, overflow: "hidden", backgroundColor: tandem.navy, alignItems: "center", justifyContent: "center" }}
    >
      {jordan ? (
        <SvgXml xml={JORDAN} width={size} height={size} />
      ) : (
        <Text allowFontScaling={false} style={{ fontFamily: poppins["600"], fontSize: size * 0.32, color: "#ffffff", letterSpacing: 0.5 }}>{initialsOf(name)}</Text>
      )}
    </View>
  );
}

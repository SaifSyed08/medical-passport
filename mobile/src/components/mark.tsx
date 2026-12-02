import { useId } from "react";
import { Text, View } from "react-native";
import Svg, { Defs, G, Mask, Path, Rect } from "react-native-svg";
import { poppins, tandem } from "@/lib/theme";

// Tandem's mark: a heavy T with a plane flying through its crossbar, cut out of the letter so it works on any
// colour. The same drawing as the web app's (interpreter/src/components/TandemLogo.tsx).
const PLANE = "M22 12c0 .7-.8 1-1.6 1H15l-4.6 7H8.6l2.6-7H6.4l-1.8 2.2H3.2l1-3.2-1-3.2h1.4L6.4 11h4.8L8.6 4h1.8L15 11h5.4c.8 0 1.6.3 1.6 1z";
const PLANE_AT = "translate(17 13) rotate(-30) scale(1.25)";

export function TandemMark({ size = 30, color = tandem.ink, opacity = 1 }: { size?: number; color?: string; opacity?: number }) {
  // Each mark needs its own mask id: two marks on one screen must not share one.
  const id = `tmk${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    // Decorative: the word "Tandem" or an accessibility label always sits next to it.
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, opacity }}>
      <Svg width={size} height={size} viewBox="0 0 48 48">
        <Defs>
          <Mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
            <Rect width="48" height="48" fill="#fff" />
            {/* the plane, with a hairline of clearance so it reads as flying through */}
            <G transform={PLANE_AT}>
              <Path d={PLANE} fill="#000" stroke="#000" strokeWidth={2.2} strokeLinejoin="round" />
            </G>
          </Mask>
        </Defs>
        <G mask={`url(#${id})`} fill={color}>
          <Path d="M5 7.5h38v11H30.5V43h-13V18.5H5z" />
        </G>
        <G transform={PLANE_AT}>
          <Path d={PLANE} fill={color} />
        </G>
      </Svg>
    </View>
  );
}

/** "Tandem", with the mark standing in for the T (Poppins ExtraBold, tight). */
export function TandemWordmark({ size = 38, color = "#0a0d18" }: { size?: number; color?: string }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Tandem" style={{ flexDirection: "row", alignItems: "flex-end" }}>
      <View style={{ marginBottom: -size * 0.07 }}>
        <TandemMark size={size * 1.16} color={color} />
      </View>
      <Text
        allowFontScaling={false}
        style={{ fontFamily: poppins["800"], fontSize: size * 1.08, lineHeight: size * 1.08, letterSpacing: -size * 0.05, marginLeft: -size * 0.1, color, includeFontPadding: false }}
      >
        andem
      </Text>
    </View>
  );
}

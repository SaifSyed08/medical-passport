import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import type { RecordItem } from "@shared/tessera";
import { API_URL, authHeader } from "@/lib/api";
import { tandem } from "@/lib/theme";

// Like the web app's DocThumb (interpreter/src/components/DocPreview.tsx): the photo when the document is one,
// otherwise a small drawn page with a coloured heading bar for its kind (Tandem's gold, blue and navy).
const BAR: Record<RecordItem["kind"], string> = {
  encounter: tandem.gold2,
  document: "#9fb2e6",
  upload: tandem.navy2,
};

export const isPhoto = (r: RecordItem) =>
  r.hasFile && !!r.contentType?.startsWith("image/");
export const fileSource = (r: RecordItem) => ({
  uri: `${API_URL}/api/v1/records/${r.id}/file`,
  headers: authHeader(),
});

export function DocThumb({
  record,
  width = 46,
  wide,
}: {
  record: RecordItem;
  width?: number;
  /** A landscape page, as All Documents' grid shows it (Saif's cards). */
  wide?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const height = Math.round(wide ? width * 0.5 : width * 1.3);
  const big = wide || width > 80;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.shadow, { width, height }]}
    >
      <View style={styles.clip}>
        {isPhoto(record) && !failed ? (
          <Image
            source={fileSource(record)}
            onError={() => setFailed(true)}
            resizeMode="cover"
            style={{ width, height }}
          />
        ) : (
          <View style={[styles.paper, big && styles.paperBig]}>
            <View style={[styles.bar, big && styles.barBig, { backgroundColor: BAR[record.kind] }]} />
            {(big ? [100, 100, 60, 100, 60] : [100, 100, 60, 100, 60]).map((w, i) => (
              <View key={i} style={[styles.line, big && styles.lineBig, { width: `${w}%` }]} />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The shadow sits on the outer view: iOS drops shadows on a view that clips its children.
  shadow: {
    borderRadius: 5,
    backgroundColor: "white",
    marginTop: 2,
    shadowColor: tandem.ink,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  clip: {
    flex: 1,
    borderRadius: 5,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tandem.line,
  },
  paper: { flex: 1, padding: 6, gap: 4 },
  bar: { height: 6, width: "70%", borderRadius: 1, marginBottom: 3 },
  line: {
    height: 2.5,
    borderRadius: 1,
    backgroundColor: "rgba(11,29,77,0.14)",
  },
  paperBig: { padding: 14, gap: 7 },
  barBig: { height: 7, width: "56%", borderRadius: 4, marginBottom: 4 },
  lineBig: { height: 3, borderRadius: 2 },
});

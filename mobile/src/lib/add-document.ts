// Adding a document (moved out of the old Records tab so Documents and All Documents share it): scan with the camera,
// pick a photo or a PDF, upload it, then (if the patient opted in) read it for suggested updates in the background.
import * as DocumentPicker from "expo-document-picker";
import { File as FsFile } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import type { RecordItem } from "@shared/tessera";
import { api, ApiError } from "./api";
import { ensureAutofillOptIn } from "./autofill";
import { refreshResource } from "./cache";
import { useScans } from "./scans";
import { useSession } from "./session";

type Pick = { uri: string; name: string; type: string };

/** Re-encodes an image as JPEG (iPhone photos are HEIC, which the document reader can't open). */
async function toJpeg(uri: string) {
  const rendered = await ImageManipulator.manipulate(uri).renderAsync();
  return (await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
}

export function useAddDocument() {
  const { t } = useSession();
  const { start } = useScans();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function upload(file: Pick): Promise<RecordItem | undefined> {
    setBusy(true);
    setMessage(null);
    try {
      const form = new FormData();
      // Expo's fetch (SDK 58) rejects the old { uri, name, type } descriptor; it accepts any part with name, type and bytes().
      const source = new FsFile(file.uri);
      form.append("file", { name: file.name, type: file.type, bytes: () => source.bytes() } as unknown as Blob);
      form.append("title", file.name.replace(/\.[a-z0-9]+$/i, ""));
      const record = await api<RecordItem>("/records", { form, timeoutMs: 60000 });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refreshResource("/records");
      return record;
    } catch (e) {
      setMessage({ tone: "error", text: e instanceof ApiError && e.status === 400 ? e.message : t.errorGeneric });
    } finally {
      setBusy(false);
    }
  }

  /** After an upload: ask once whether to read documents, then scan it in the background if opted in. */
  async function addFile(file: Pick) {
    const record = await upload(file);
    if (record && (await ensureAutofillOptIn(t))) start(record.id);
  }

  async function pickPdf() {
    const r = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    await addFile({ uri: a.uri, name: a.name || "Document.pdf", type: a.mimeType || "application/pdf" });
  }

  async function addImage(r: ImagePicker.ImagePickerResult) {
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    const name = a.fileName || "Photo.jpg";
    const isHeic = /hei[cf]/i.test(a.mimeType ?? "") || /\.hei[cf]$/i.test(name);
    if (isHeic) {
      try {
        await addFile({ uri: await toJpeg(a.uri), name: name.replace(/\.hei[cf]$/i, "") + ".jpg", type: "image/jpeg" });
        return;
      } catch {
        // Conversion failed: upload the original; the reader will say it can't open it.
      }
    }
    const type = a.mimeType === "image/png" || a.mimeType === "image/heic" ? a.mimeType : "image/jpeg";
    await addFile({ uri: a.uri, name, type });
  }

  // Compatible makes iOS hand over a JPEG instead of the original HEIC, which the extractor can't read.
  const pickPhoto = async () =>
    addImage(
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      }),
    );

  async function scan() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setMessage({ tone: "error", text: t.cameraDenied });
    await addImage(await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 }));
  }

  return { scan, pickPhoto, pickPdf, busy, message, setMessage };
}

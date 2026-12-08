import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export const isNative = () => Capacitor.isNativePlatform();

const toB64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] || "");
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

// WebView ignores <a download>: write to cache, then open the share sheet (Save to Files/Drive, Gallery apps, WhatsApp…)
export async function saveNative(blob, name) {
  const { uri } = await Filesystem.writeFile({ path: name, data: await toB64(blob), directory: Directory.Cache, recursive: true });
  try { await Share.share({ title: name, url: uri, dialogTitle: name }); }
  catch (e) { if (!/cancel/i.test(String(e?.message || e))) throw e; }
}

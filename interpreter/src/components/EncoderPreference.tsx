import type { Settings } from "../lib/store";
import { encoderInstalled } from "../lib/fullEncoder";

export default function EncoderPreference({ settings, setSettings }: {
  settings: Settings;
  setSettings: (update: (s: Settings) => Settings) => void;
}) {
  if (!encoderInstalled) return null;
  return <div className="group">
    <div className="group-title">Private record matching</div>
    <div className="seg">
      <button aria-pressed={!settings.extendedEncoder} className={!settings.extendedEncoder ? "on" : ""}
        onClick={() => setSettings(s => ({ ...s, extendedEncoder: false }))}>Compact</button>
      <button aria-pressed={Boolean(settings.extendedEncoder)} className={settings.extendedEncoder ? "on" : ""}
        onClick={() => setSettings(s => ({ ...s, extendedEncoder: true }))}>Extended · 150 MB</button>
    </div>
  </div>;
}

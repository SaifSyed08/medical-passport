// The patient's picture (an illustration: the patients are made up). Falls back to their initials when there's none.
import { useState } from "react";
import type { Persona } from "../lib/types";

const HAS = new Set(["sofia", "jordan", "sita", "ramesh"]);

export default function Portrait({ persona }: { persona: Pick<Persona, "id" | "initials"> }) {
  const [broken, setBroken] = useState(false);
  if (!HAS.has(persona.id) || broken) return <>{persona.initials}</>;
  return <img className="t-face-img" src={`${import.meta.env.BASE_URL}portraits/${persona.id}.svg`} alt="" draggable={false} onError={() => setBroken(true)} />;
}

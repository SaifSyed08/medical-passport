// Draws the patients' illustrated portraits into public/portraits/<id>.svg (they're fictional, so no photos).
//   node scripts/portraits.mjs
import fs from "node:fs";

const P = {
  sofia: { bg: ["#f6dcc6", "#e9b89a"], skin: "#c98d66", shade: "#b07651", hair: "#2b211d", grey: "#8d8580", top: "#8c2f45", collar: "#f3e6d8", hairStyle: "wavyBob", earring: "#f2c14e", lips: "#a4544f", age: 1 },
  jordan: { bg: ["#cfe0f5", "#9fbbe3"], skin: "#b67c55", shade: "#9c6544", hair: "#1d1714", top: "#33415e", collar: "#7f8ca6", hairStyle: "curlyShort", lips: "#8e5240", age: 0 },
  sita: { bg: ["#f4d9de", "#e7aab6"], skin: "#bd855c", shade: "#a26c47", hair: "#141012", top: "#b8263f", collar: "#f2c14e", hairStyle: "bun", earring: "#f2c14e", lips: "#9d4a48", bindi: true, age: 0 },
  ramesh: { bg: ["#d6e9e0", "#a5cdb9"], skin: "#a86f48", shade: "#8f5b39", hair: "#16110f", top: "#f1f3f7", collar: "#d4dae6", hairStyle: "sidePart", mustache: true, lips: "#7c4634", age: 0 },
};

const hair = {
  // behind the head (drawn first) and on top of it
  wavyBob: (c) => ({
    back: `<path d="M30 58c-4-22 10-38 30-38s35 15 31 38c-1 9 3 16 1 24-3 9-11 10-15 6l-34 0c-4 4-12 3-15-6-2-8 3-15 2-24z" fill="${c.hair}"/>`,
    front: `<path d="M33 54c2-18 14-27 28-27 13 0 24 8 27 23-9-3-17-10-21-17-6 10-19 18-34 21z" fill="${c.hair}"/><path d="M50 29c-6 5-10 12-12 20" stroke="${c.grey}" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".8"/><path d="M72 30c5 4 9 10 11 17" stroke="${c.grey}" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".6"/>`,
  }),
  curlyShort: (c) => ({
    back: "",
    front: `<g fill="${c.hair}">${[[40,40,9],[48,32,9],[58,28,10],[68,29,10],[77,34,9],[82,43,8],[37,48,7],[60,35,9],[70,38,8],[50,38,8]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`,
  }),
  bun: (c) => ({
    back: `<circle cx="60" cy="20" r="11" fill="${c.hair}"/>`,
    front: `<path d="M34 56c-1-19 11-31 26-31s27 12 26 31c-3-9-8-15-14-19-4 3-8 5-12 6-4-1-8-3-12-6-6 4-11 10-14 19z" fill="${c.hair}"/>`,
  }),
  sidePart: (c) => ({
    back: "",
    front: `<path d="M34 55c-2-18 9-31 27-31 16 0 27 11 26 29-5-8-11-13-19-15-10-1-20 3-28 10-2 2-4 4-6 7z" fill="${c.hair}"/><path d="M46 31c6-3 14-4 21-3" stroke="#3b302b" stroke-width="1.2" fill="none" opacity=".6"/>`,
  }),
};

function svg(id, c) {
  const h = hair[c.hairStyle](c);
  const earring = c.earring ? `<circle cx="34.5" cy="70" r="2.2" fill="${c.earring}"/><circle cx="85.5" cy="70" r="2.2" fill="${c.earring}"/>` : "";
  const lines = c.age ? `<path d="M45 70c2 1 4 1 6 0M69 70c2 1 4 1 6 0" stroke="${c.shade}" stroke-width="1" fill="none" stroke-linecap="round" opacity=".7"/>` : "";
  const mustache = c.mustache ? `<path d="M50.5 77.5c2.5-2.6 6-3.2 9.5-2.2 3.5-1 7-.4 9.5 2.2-3 .9-6.5 1.1-9.5.6-3 .5-6.5.3-9.5-.6z" fill="${c.hair}"/>` : "";
  const bindi = c.bindi ? `<circle cx="60" cy="52" r="1.6" fill="#c0263d"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient></defs>
<rect width="120" height="120" fill="url(#bg)"/>
${h.back}
<path d="M16 120c2-20 18-30 44-30s42 10 44 30z" fill="${c.top}"/>
<path d="M50 84h20v10c-3 4-7 6-10 6s-7-2-10-6z" fill="${c.shade}"/>
<path d="M46 92c4 6 9 9 14 9s10-3 14-9l6 3c-5 8-12 12-20 12s-15-4-20-12z" fill="${c.collar}"/>
<ellipse cx="34" cy="63" rx="4.5" ry="6.5" fill="${c.skin}"/><ellipse cx="86" cy="63" rx="4.5" ry="6.5" fill="${c.skin}"/>
<path d="M35 56c0-17 11-29 25-29s25 12 25 29c0 18-11 31-25 31S35 74 35 56z" fill="${c.skin}"/>
${h.front}
${bindi}
<path d="M44 57c3-2 7-2 10-1M66 56c3-1 7-1 10 1" stroke="${c.hair}" stroke-width="2" fill="none" stroke-linecap="round"/>
<ellipse cx="49.5" cy="64" rx="2.4" ry="2.8" fill="#1d1715"/><ellipse cx="70.5" cy="64" rx="2.4" ry="2.8" fill="#1d1715"/>
<circle cx="50.4" cy="63" r=".8" fill="#fff"/><circle cx="71.4" cy="63" r=".8" fill="#fff"/>
${lines}
<path d="M60 66c-1 4-2 6-3 7 1 1 4 1 6 0" stroke="${c.shade}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<ellipse cx="44" cy="72" rx="4" ry="2.4" fill="#e0767a" opacity=".22"/><ellipse cx="76" cy="72" rx="4" ry="2.4" fill="#e0767a" opacity=".22"/>
${mustache}
<path d="M53 79c4 3 10 3 14 0" stroke="${c.lips}" stroke-width="2" fill="none" stroke-linecap="round"/>
${earring}
</svg>
`;
}

for (const [id, c] of Object.entries(P)) fs.writeFileSync(`public/portraits/${id}.svg`, svg(id, c));
console.log("wrote", Object.keys(P).join(", "));

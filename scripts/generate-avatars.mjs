// Tegner avatarer i tegneseriestil som SVG-filer i public/avatars.
// Kjør med: node scripts/generate-avatars.mjs
// Alle personene er fiktive. Endre listen nederst for å justere utseendet.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "avatars");
const INK = "#2a2420";

const path = (d, fill, extra = "") =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
const line = (d, width = 2.4, color = INK, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)))
  );
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// Bakgrunn: lyst, uskarpt kontor, slik som på et vanlig profilbilde.
function background(id) {
  return `
  <defs>
    <linearGradient id="bg-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e9eef1"/>
      <stop offset="1" stop-color="#c6d3dc"/>
    </linearGradient>
    <filter id="blur-${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>
  <rect width="200" height="200" fill="url(#bg-${id})"/>
  <g filter="url(#blur-${id})" opacity="0.9">
    <rect x="-10" y="-10" width="46" height="220" fill="#f7f9fa"/>
    <rect x="150" y="-10" width="28" height="220" fill="#f3f6f7"/>
    <rect x="34" y="20" width="14" height="190" fill="#a9bac6"/>
    <rect x="178" y="0" width="30" height="210" fill="#9fb1be"/>
    <rect x="60" y="150" width="90" height="60" fill="#b3c2cc"/>
  </g>`;
}

// ---------- Hår ----------
const BACK_HAIR = {
  long: "M62 84 C56 46 80 32 100 32 C122 32 146 46 138 84 C142 120 146 150 152 170 C128 180 72 180 48 170 C54 150 58 120 62 84 Z",
  bob: "M60 88 C55 48 80 34 100 34 C122 34 147 48 140 88 L143 128 C132 136 120 132 116 126 L84 126 C80 132 68 136 57 128 Z",
  ponytail: "M126 58 C152 66 158 108 146 146 C142 150 138 148 138 142 C140 116 136 94 124 78 Z",
  bun: "M100 34 m-16 0 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0",
};

function curlyBack(color) {
  const pts = [
    [62, 60], [58, 82], [56, 104], [54, 126], [56, 148], [66, 164], [84, 170], [116, 170], [134, 164], [144, 148],
    [146, 126], [144, 104], [142, 82], [138, 60], [122, 40], [100, 34], [78, 40],
  ];
  const circles = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" fill="${color}" stroke="${INK}" stroke-width="2.6"/>`).join("");
  return `${circles}<path d="M60 60 L140 60 L146 150 L54 150 Z" fill="${color}"/>`;
}

function frontHair(style, color) {
  const hi = shade(color, 0.28);
  switch (style) {
    case "short":
      return path("M64 90 C60 58 76 40 100 40 C126 40 142 58 136 90 C134 78 130 70 124 64 C110 70 86 70 74 62 C68 70 66 80 64 90 Z", color) +
        line("M84 50 C94 46 108 46 118 50", 2.2, hi);
    case "sidepart":
      return path("M64 92 C58 56 78 38 104 38 C128 38 144 58 136 90 C134 78 132 70 128 64 C116 62 100 58 92 52 C88 62 78 68 68 72 C66 78 64 86 64 92 Z", color) +
        line("M92 52 C96 46 104 42 112 42", 2, shade(color, -0.35)) + line("M108 48 C118 48 126 52 130 58", 2.2, hi);
    case "quiff":
      return path("M64 90 C60 60 68 46 82 40 C88 28 116 24 126 36 C140 44 142 66 136 90 C134 78 130 70 124 64 C110 68 88 68 74 62 C68 70 66 80 64 90 Z", color) +
        line("M88 38 C98 32 112 32 120 38", 2.2, hi) + line("M92 46 C100 42 110 42 116 46", 1.8, shade(color, -0.35));
    case "buzz":
      return path("M66 86 C64 58 80 45 100 45 C120 45 136 58 134 86 C130 74 124 66 116 62 C106 64 94 64 84 62 C76 66 70 74 66 86 Z", color, 'opacity="0.95"');
    case "receding":
      return path("M64 94 C62 72 66 60 74 54 C80 62 80 70 76 76 C72 80 68 86 64 94 Z", color) +
        path("M136 94 C138 72 134 60 126 54 C120 62 120 70 124 76 C128 80 132 86 136 94 Z", color) +
        line("M84 52 C94 48 106 48 116 52", 2.2, color);
    case "curly": {
      const pts = [[70, 74], [68, 60], [76, 48], [88, 42], [100, 40], [112, 42], [124, 48], [132, 60], [130, 74]];
      return pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="${color}" stroke="${INK}" stroke-width="2.4"/>`).join("") +
        `<path d="M70 72 C76 56 124 56 130 72 L130 62 L70 62 Z" fill="${color}"/>`;
    }
    case "long":
      return path("M62 98 C56 54 80 36 102 36 C126 36 146 56 138 100 C136 80 128 66 116 58 C104 66 84 70 70 68 C66 78 64 88 62 98 Z", color) +
        path("M62 96 C60 112 62 126 66 136 L72 134 C68 120 68 104 70 88 Z", color) +
        path("M138 98 C140 112 138 126 134 136 L128 134 C132 120 132 104 130 88 Z", color) +
        line("M86 46 C96 42 110 42 120 48", 2.2, hi);
    case "bangs":
      return path("M64 94 C58 54 80 36 100 36 C122 36 144 54 136 94 C134 84 132 76 130 72 C116 76 86 76 70 72 C68 78 66 86 64 94 Z", color) +
        line("M84 46 C94 42 108 42 118 46", 2.2, hi) + line("M88 74 L90 62 M104 75 L104 62 M118 74 L116 62", 1.6, shade(color, -0.3));
    case "bob":
      return path("M62 96 C56 54 80 36 100 36 C122 36 144 54 138 96 C136 82 132 72 126 66 C112 70 96 64 88 56 C82 66 72 70 66 74 C64 80 63 88 62 96 Z", color) +
        line("M110 44 C120 46 128 52 132 60", 2.2, hi);
    case "tied":
      return path("M64 92 C60 56 78 40 100 40 C124 40 142 56 136 92 C134 78 128 68 120 62 C108 58 92 58 80 62 C72 68 66 78 64 92 Z", color) +
        line("M84 48 C94 44 108 44 118 48", 2.2, hi) + line("M88 60 C92 54 100 50 108 50", 1.6, shade(color, -0.3));
    case "curlyfront": {
      const pts = [[70, 76], [68, 62], [76, 50], [88, 44], [100, 42], [112, 44], [124, 50], [132, 62], [130, 76]];
      return pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${color}" stroke="${INK}" stroke-width="2.4"/>`).join("") +
        `<path d="M70 74 C76 58 124 58 130 74 L130 62 L70 62 Z" fill="${color}"/>`;
    }
    default:
      return "";
  }
}

// ---------- Klær ----------
const TORSO = "M10 204 C14 170 42 154 80 147 L120 147 C158 154 186 170 190 204 Z";

function clothes(kind, color, inner = "#f4f1ea", skin) {
  const dark = shade(color, -0.25);
  const torso = path(TORSO, color);
  const folds = line("M46 178 C52 186 54 196 54 204", 2, dark) + line("M154 178 C148 186 146 196 146 204", 2, dark);
  switch (kind) {
    case "shirt":
      return torso + folds +
        path("M84 142 L100 166 L116 142 Z", skin) +
        path("M80 143 L100 164 L91 178 L72 152 Z", color) +
        path("M120 143 L100 164 L109 178 L128 152 Z", color) +
        line("M100 166 L100 204", 2, dark) +
        `<circle cx="100" cy="182" r="2" fill="${dark}"/><circle cx="100" cy="196" r="2" fill="${dark}"/>`;
    case "tshirt":
      return torso + folds + path("M82 146 C88 160 112 160 118 146", "none") + line("M84 150 C90 160 110 160 116 150", 3, dark);
    case "sweater":
      return torso + folds +
        path("M80 146 C86 164 114 164 120 146 C114 156 86 156 80 146 Z", dark) +
        line("M60 196 L60 204 M140 196 L140 204", 2, dark);
    case "vneck":
      return torso + folds + path("M84 146 L100 172 L116 146 Z", skin) + line("M82 146 L100 176 L118 146", 3, dark);
    case "collar":
      return torso + folds +
        path("M84 142 L100 162 L116 142 Z", skin) +
        path("M80 143 L100 160 L96 172 L74 154 Z", inner) +
        path("M120 143 L100 160 L104 172 L126 154 Z", inner);
    case "blazer":
      return torso +
        path("M82 147 L100 180 L118 147 Z", inner) +
        path("M84 146 L100 158 L116 146 L100 152 Z", skin) +
        path("M80 147 L96 204 L60 204 L66 168 L72 160 Z", color) +
        path("M120 147 L104 204 L140 204 L134 168 L128 160 Z", color) +
        line("M72 160 L84 172 M128 160 L116 172", 2.2, dark) + folds;
    case "hoodie":
      return torso + folds +
        path("M66 152 C76 136 124 136 134 152 C122 164 78 164 66 152 Z", dark) +
        path("M84 150 C90 158 110 158 116 150 C110 146 90 146 84 150 Z", skin) +
        line("M92 160 L90 184 M108 160 L110 184", 2.2, shade(color, 0.6));
    default:
      return torso;
  }
}

// ---------- Ansikt ----------
const HEAD = "M66 88 C66 60 80 47 100 47 C120 47 134 60 134 88 C134 112 120 132 100 134 C80 132 66 112 66 88 Z";

function face(p) {
  const skin = p.skin;
  const shadow = shade(skin, -0.18);
  const brow = shade(p.hair, -0.25);
  let s = "";
  // Hals med skygge under haken
  s += path("M84 116 L83 150 Q100 160 117 150 L116 116 Z", skin);
  s += `<path d="M84 124 Q100 142 116 124 L116 134 Q100 148 84 134 Z" fill="${shadow}" opacity="0.7"/>`;
  // Ører (skjult bak langt hår)
  if (!p.hideEars) s += path("M68 86 C58 82 56 100 66 106", skin) + path("M132 86 C142 82 144 100 134 106", skin);
  if (!p.hideEars) s += line("M64 92 C62 96 64 100 66 101", 1.6) + line("M136 92 C138 96 136 100 134 101", 1.6);
  // Hode og skygge på kinnet
  s += path(HEAD, skin);
  s += `<path d="M126 70 C134 90 130 118 112 130 C126 116 130 96 126 70 Z" fill="${shadow}" opacity="0.55"/>`;
  // Kinn
  s += `<ellipse cx="80" cy="110" rx="7" ry="4" fill="#e0806a" opacity="0.22"/><ellipse cx="120" cy="110" rx="7" ry="4" fill="#e0806a" opacity="0.22"/>`;
  // Skjegg
  if (p.beard === "full" || p.beard === "short") {
    const op = p.beard === "full" ? 0.95 : 0.75;
    s += `<path d="M67 94 C67 118 82 136 100 137 C118 136 133 118 133 94 C130 106 126 114 118 117 C110 112 90 112 82 117 C74 114 70 106 67 94 Z" fill="${p.hair}" opacity="${op}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
    s += `<path d="M86 113 Q100 105 114 113 Q100 116 86 113 Z" fill="${p.hair}" stroke="${INK}" stroke-width="2"/>`;
  } else if (p.beard === "stubble") {
    s += `<path d="M68 98 C70 120 84 135 100 136 C116 135 130 120 132 98 C128 110 122 116 114 118 C106 114 94 114 86 118 C78 116 72 110 68 98 Z" fill="${shade(p.hair, 0.1)}" opacity="0.28"/>`;
  }
  // Øyne
  s += line(`M80 ${82 - (p.browLift ?? 0)} C84 ${78 - (p.browLift ?? 0)} 90 ${78 - (p.browLift ?? 0)} 94 ${81 - (p.browLift ?? 0)}`, 3.4, brow);
  s += line(`M106 ${81 - (p.browLift ?? 0)} C110 ${78 - (p.browLift ?? 0)} 116 ${78 - (p.browLift ?? 0)} 120 ${82 - (p.browLift ?? 0)}`, 3.4, brow);
  s += `<ellipse cx="87" cy="92" rx="3.6" ry="4.4" fill="${INK}"/><ellipse cx="113" cy="92" rx="3.6" ry="4.4" fill="${INK}"/>`;
  s += `<circle cx="88.3" cy="90.4" r="1.2" fill="#fff"/><circle cx="114.3" cy="90.4" r="1.2" fill="#fff"/>`;
  s += line("M81 88 C84 85 90 85 93 88", 1.8) + line("M107 88 C110 85 116 85 119 88", 1.8);
  if (p.lashes) s += line("M80 88 L78 86 M120 88 L122 86", 1.6);
  s += line("M83 99 C86 100 89 100 91 99", 1.2, shadow) + line("M109 99 C111 100 114 100 117 99", 1.2, shadow);
  // Nese
  s += line("M101 93 C99 100 96 106 98 109 C100 111 104 110 106 108", 2.2);
  // Munn
  if (p.mouth === "grin") {
    s += path("M88 117 Q100 129 112 117 Q100 120 88 117 Z", "#fff");
    s += line("M86 116 C88 117 89 118 89 119 M114 116 C112 117 111 118 111 119", 1.6);
  } else {
    s += line("M89 117 Q100 125 111 117", 2.4);
    s += line("M87 115 C88 116 89 117 89 118 M113 115 C112 116 111 117 111 118", 1.4);
  }
  if (p.lips) s += `<path d="M90 119 Q100 126 110 119" fill="none" stroke="#b5544a" stroke-width="1.4" opacity="0.6"/>`;
  return s;
}

function glasses(style) {
  if (!style) return "";
  const frame = style === "thin" ? 1.8 : 2.8;
  const color = style === "thin" ? "#6b5a4e" : INK;
  return `<g fill="#ffffff" fill-opacity="0.12" stroke="${color}" stroke-width="${frame}">
    <rect x="74" y="83" width="24" height="18" rx="7"/><rect x="102" y="83" width="24" height="18" rx="7"/></g>` +
    line("M98 90 C99 88 101 88 102 90", frame, color) + line("M74 89 L67 87 M126 89 L133 87", frame, color);
}

function avatar(p) {
  const hairBack =
    p.back === "curly" ? curlyBack(p.hair) : p.back && BACK_HAIR[p.back] ? path(BACK_HAIR[p.back], p.hair) : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 14 172 172" width="200" height="200" role="img" aria-label="Tegnet avatar">
  ${background(p.id)}
  ${p.back === "bun" ? hairBack : ""}
  ${clothes(p.clothes, p.color, p.inner, p.skin)}
  ${p.back && p.back !== "bun" ? hairBack : ""}
  ${face({ ...p, hideEars: ["long", "bangs", "bob", "curlyfront"].includes(p.front) })}
  ${frontHair(p.front, p.hair)}
  ${glasses(p.glasses)}
</svg>
`;
}

// ---------- Personene (fiktive) ----------
const SKIN = { lys: "#f5d9c4", lys2: "#f2d0b5", rosa: "#edc3a3", middels: "#e8b896", oliven: "#d9a07a", brun: "#b9784f", mork: "#8d5a3b" };
const HAIR = { blond: "#e2c27a", lysbrun: "#a0703f", brun: "#6b4428", morkbrun: "#3d2a20", svart: "#1d1a19", rod: "#b5552d", gra: "#a9a7a2", gramelert: "#7f6a58" };

const PEOPLE = [
  // Menn
  { id: "kristian-pihl-gravdal", skin: SKIN.rosa, hair: HAIR.brun, front: "quiff", beard: "full", clothes: "shirt", color: "#5e5a3d", mouth: "grin" },
  { id: "martin-haugen", skin: SKIN.middels, hair: HAIR.morkbrun, front: "sidepart", beard: "stubble", clothes: "shirt", color: "#9cc3e0", glasses: "bold", mouth: "smile" },
  { id: "jonas-berg", skin: SKIN.oliven, hair: HAIR.svart, front: "buzz", beard: "short", clothes: "tshirt", color: "#3a4a5a", mouth: "grin" },
  { id: "ole-olsen", skin: SKIN.lys2, hair: HAIR.gra, front: "receding", beard: "short", clothes: "blazer", color: "#34425a", inner: "#f4f6f8", glasses: "thin", mouth: "smile" },
  { id: "henrik-moe", skin: SKIN.lys2, hair: HAIR.blond, front: "short", clothes: "hoodie", color: "#556b4f", mouth: "grin" },
  { id: "sander-lie", skin: SKIN.mork, hair: HAIR.svart, front: "curly", beard: "stubble", clothes: "sweater", color: "#7a3b3b", mouth: "grin" },
  { id: "thomas-aas", skin: SKIN.middels, hair: HAIR.brun, front: "short", beard: "full", clothes: "shirt", color: "#4f6d8f", mouth: "smile" },
  { id: "eirik-dahl", skin: SKIN.lys, hair: HAIR.rod, front: "sidepart", beard: "stubble", clothes: "tshirt", color: "#2f3236", glasses: "bold", mouth: "grin" },
  { id: "andreas-holm", skin: SKIN.brun, hair: HAIR.svart, front: "buzz", clothes: "blazer", color: "#4a4a4a", inner: "#dfe7ee", mouth: "grin" },
  { id: "lars-johansen", skin: SKIN.rosa, hair: HAIR.gramelert, front: "short", beard: "short", clothes: "sweater", color: "#2f4f6f", glasses: "thin", mouth: "smile" },
  { id: "petter-foss", skin: SKIN.lys2, hair: HAIR.morkbrun, front: "quiff", beard: "stubble", clothes: "shirt", color: "#e9e4d8", mouth: "grin" },
  // Kvinner
  { id: "ingrid-solberg", skin: SKIN.lys2, hair: HAIR.blond, back: "long", front: "long", clothes: "vneck", color: "#2f5d8a", mouth: "grin", lashes: true, lips: true },
  { id: "sofie-lunde", skin: SKIN.lys, hair: HAIR.rod, back: "bob", front: "bangs", clothes: "sweater", color: "#c9a26b", mouth: "grin", lashes: true, lips: true },
  { id: "emma-bakke", skin: SKIN.brun, hair: HAIR.svart, back: "curly", front: "curlyfront", clothes: "vneck", color: "#d9705a", mouth: "grin", lashes: true, lips: true },
  { id: "nora-strand", skin: SKIN.middels, hair: HAIR.morkbrun, back: "ponytail", front: "tied", clothes: "collar", color: "#3e5568", inner: "#f4f1ea", glasses: "bold", mouth: "smile", lashes: true, lips: true },
  { id: "anna-nilsen", skin: SKIN.lys2, hair: HAIR.lysbrun, back: "bun", front: "tied", clothes: "blazer", color: "#2b3a4a", inner: "#e8e2d6", mouth: "grin", lashes: true, lips: true },
  { id: "maria-eide", skin: SKIN.oliven, hair: HAIR.morkbrun, back: "long", front: "long", clothes: "sweater", color: "#6d8f7a", mouth: "grin", lashes: true, lips: true },
  { id: "kari-hansen", skin: SKIN.rosa, hair: HAIR.gra, back: "bob", front: "bob", clothes: "vneck", color: "#8a4f7d", glasses: "thin", mouth: "smile", lashes: true, lips: true },
  { id: "silje-vik", skin: SKIN.lys2, hair: HAIR.blond, back: "long", front: "bangs", clothes: "hoodie", color: "#8fb0c8", mouth: "grin", lashes: true, lips: true },
  { id: "ida-ruud", skin: SKIN.mork, hair: HAIR.svart, back: "bun", front: "tied", clothes: "tshirt", color: "#e3b448", mouth: "grin", lashes: true, lips: true },
  { id: "camilla-naess", skin: SKIN.middels, hair: HAIR.brun, back: "ponytail", front: "tied", clothes: "blazer", color: "#8c3b3b", inner: "#f4f1ea", mouth: "smile", lashes: true, lips: true },
  { id: "hanna-lund", skin: SKIN.lys, hair: HAIR.lysbrun, back: "long", front: "long", clothes: "collar", color: "#c8d5b9", inner: "#ffffff", glasses: "bold", mouth: "grin", lashes: true, lips: true },
];

mkdirSync(OUT, { recursive: true });
for (const person of PEOPLE) writeFileSync(join(OUT, `${person.id}.svg`), avatar(person));
console.log(`Tegnet ${PEOPLE.length} avatarer i ${OUT}`);

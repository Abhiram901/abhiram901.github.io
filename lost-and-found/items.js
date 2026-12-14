// Sample data for the demo: found items are drawn as simple SVG pictures (no real photos of real people).
export const PLACES = [
  { name: "Main entrance", building: "Main building" },
  { name: "Room 204", building: "Main building" },
  { name: "Room 312", building: "Main building" },
  { name: "Library, floor 1", building: "Library" },
  { name: "Library, floor 2", building: "Library" },
  { name: "Canteen", building: "Canteen" },
  { name: "Sports hall", building: "Sports hall" },
  { name: "Parking", building: "Outside" },
];

export const CATEGORIES = ["backpack", "bag", "bottle", "clothing", "phone", "wallet", "laptop", "charger", "earbuds / headphones",
  "keys", "umbrella", "notebook / book", "card / ID", "glasses", "other"];
export const VALUABLE = new Set(["phone", "wallet", "laptop", "card / ID"]);

const S = (inner, bg = "#f3f5fa") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><rect width="512" height="512" fill="${bg}"/>` +
  `<ellipse cx="256" cy="462" rx="170" ry="18" fill="#000" opacity=".08"/>${inner}</svg>`;

export const DRAW = {
  backpack: (c = "#1d1f24", a = "#d62e2e") => S(`
    <path d="M196 120 q60-70 120 0" fill="none" stroke="${c}" stroke-width="22" stroke-linecap="round"/>
    <rect x="136" y="120" width="240" height="320" rx="70" fill="${c}"/>
    <rect x="176" y="270" width="160" height="130" rx="34" fill="#000" opacity=".25"/>
    <rect x="176" y="270" width="160" height="22" rx="10" fill="#000" opacity=".25"/>
    <rect x="236" y="172" width="40" height="10" rx="5" fill="#888"/>
    <circle cx="335" cy="300" r="7" fill="#aaa"/><path d="M335 300 q14 22 0 42" stroke="#aaa" stroke-width="4" fill="none"/>
    <circle cx="335" cy="362" r="20" fill="${a}"/><circle cx="335" cy="362" r="8" fill="#fff" opacity=".5"/>`),
  bottle: (c = "#2f6fe4", a = "#ffd23f") => S(`
    <rect x="216" y="70" width="80" height="50" rx="12" fill="#3a3f4a"/>
    <rect x="186" y="116" width="140" height="330" rx="50" fill="${c}"/>
    <rect x="206" y="140" width="22" height="270" rx="11" fill="#fff" opacity=".25"/>
    <circle cx="268" cy="250" r="28" fill="${a}"/><polygon points="250,330 292,330 271,292" fill="#ff7a59"/>
    <rect x="238" y="370" width="60" height="26" rx="8" fill="#7be495"/>`),
  hoodie: (c = "#8a8f99", a = "#6d727c") => S(`
    <path d="M160 140 L110 330 L160 345 L180 250 L180 440 L332 440 L332 250 L352 345 L402 330 L352 140 L300 116 Q256 170 212 116 Z" fill="${c}"/>
    <path d="M212 116 Q256 60 300 116 Q256 170 212 116Z" fill="${a}"/>
    <rect x="206" y="330" width="100" height="56" rx="14" fill="${a}"/>
    <line x1="246" y1="150" x2="240" y2="230" stroke="#fff" stroke-width="5"/><line x1="266" y1="150" x2="272" y2="230" stroke="#fff" stroke-width="5"/>`),
  phone: (c = "#111318") => S(`
    <rect x="176" y="70" width="160" height="330" rx="30" fill="${c}"/>
    <rect x="188" y="92" width="136" height="286" rx="18" fill="#2b3550"/>
    <rect x="232" y="80" width="48" height="8" rx="4" fill="#000"/>
    <circle cx="256" cy="200" r="34" fill="#3b5bfd" opacity=".6"/><rect x="214" y="260" width="84" height="10" rx="5" fill="#fff" opacity=".5"/>`),
  umbrella: (c = "#d62e2e") => S(`
    <path d="M86 260 Q256 40 426 260 Q398 236 370 260 Q342 236 313 260 Q285 236 256 260 Q227 236 199 260 Q170 236 142 260 Q114 236 86 260Z" fill="${c}"/>
    <line x1="256" y1="110" x2="256" y2="400" stroke="#3a3f4a" stroke-width="10"/>
    <path d="M256 400 q0 40 -34 40 q-30 0 -30 -30" fill="none" stroke="#3a3f4a" stroke-width="12" stroke-linecap="round"/>`),
  earbuds: (c = "#f7f7f7") => S(`
    <rect x="146" y="196" width="220" height="170" rx="70" fill="${c}" stroke="#c9ced8" stroke-width="5"/>
    <line x1="150" y1="262" x2="362" y2="262" stroke="#c9ced8" stroke-width="5"/><circle cx="256" cy="300" r="7" fill="#7be495"/>
    <ellipse cx="176" cy="130" rx="28" ry="32" fill="${c}" stroke="#c9ced8" stroke-width="5"/><rect x="168" y="150" width="16" height="50" rx="8" fill="${c}" stroke="#c9ced8" stroke-width="4"/>
    <ellipse cx="336" cy="130" rx="28" ry="32" fill="${c}" stroke="#c9ced8" stroke-width="5"/><rect x="328" y="150" width="16" height="50" rx="8" fill="${c}" stroke="#c9ced8" stroke-width="4"/>`),
  keys: (c = "#b9bec9", a = "#18a558") => S(`
    <circle cx="210" cy="190" r="56" fill="none" stroke="#9aa0ab" stroke-width="12"/>
    <g fill="${c}"><circle cx="250" cy="250" r="34"/><rect x="270" y="270" width="140" height="22" rx="6" transform="rotate(35 270 270)"/>
    <circle cx="190" cy="260" r="30"/><rect x="150" y="280" width="22" height="140" rx="6"/>
    <circle cx="280" cy="200" r="26"/><rect x="300" y="190" width="120" height="18" rx="6"/></g>
    <rect x="110" y="120" width="70" height="44" rx="10" fill="${a}" transform="rotate(-25 140 140)"/>`),
  charger: (c = "#f4f4f4") => S(`
    <rect x="130" y="150" width="150" height="150" rx="26" fill="${c}" stroke="#c9ced8" stroke-width="5"/>
    <rect x="175" y="200" width="60" height="14" rx="7" fill="#c9ced8"/>
    <path d="M280 225 C380 225 300 400 390 400" fill="none" stroke="${c}" stroke-width="16" stroke-linecap="round"/>
    <path d="M280 225 C380 225 300 400 390 400" fill="none" stroke="#c9ced8" stroke-width="3"/>
    <rect x="320" y="300" width="20" height="40" fill="#3b5bfd" opacity=".85"/>
    <rect x="388" y="386" width="44" height="28" rx="8" fill="#9aa0ab"/>`),
  notebook: (c = "#f5c518") => S(`
    <rect x="150" y="90" width="230" height="320" rx="16" fill="${c}"/>
    <rect x="200" y="150" width="140" height="40" rx="6" fill="#fff" opacity=".8"/>
    <g fill="#3a3f4a">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="138" y="${115 + i * 38}" width="34" height="10" rx="5"/>`).join("")}</g>`),
  wallet: (c = "#6b3e1e") => S(`
    <rect x="116" y="170" width="280" height="190" rx="22" fill="${c}"/>
    <rect x="300" y="230" width="110" height="70" rx="16" fill="#000" opacity=".25"/><circle cx="345" cy="265" r="9" fill="#d9b26f"/>`),
};

const DAY = 86400000;
function at(daysAgo, hh, mm) {
  const d = new Date(Date.now() - daysAgo * DAY); d.setHours(hh, mm, 0, 0); return d.toISOString();
}

// photo: [drawing, colour, accent]  ·  hidden: the detail that is NOT shown publicly
export function seedFound() {
  return [
    { id: "F-0412", title: "Black backpack with a red keychain", text: "black backpack, zipper front pocket, red round keychain", category: "backpack", colours: ["black", "red"], place: "Library, floor 2", time: at(1, 17, 40), draw: ["backpack", "#1d1f24", "#d62e2e"], hidden: "a USB stick and a bus card in the small front pocket" },
    { id: "F-0413", title: "Blue water bottle with stickers", text: "blue metal water bottle with yellow and orange stickers", category: "bottle", colours: ["blue"], place: "Canteen", time: at(2, 12, 15), draw: ["bottle", "#2f6fe4", "#ffd23f"], hidden: "a dent at the bottom and a sticker with a cat" },
    { id: "F-0414", title: "Grey hoodie, size M", text: "grey hoodie with a hood and front pocket, size M", category: "clothing", colours: ["grey"], place: "Sports hall", time: at(3, 19, 5), draw: ["hoodie", "#8a8f99", "#6d727c"], hidden: "a gym receipt in the front pocket" },
    { id: "F-0415", title: "Black smartphone", text: "black smartphone in a black case", category: "phone", colours: ["black"], place: "Room 204", time: at(0, 10, 20), draw: ["phone", "#111318"], hidden: "the lock screen shows a cat photo" },
    { id: "F-0416", title: "Red umbrella", text: "red folding umbrella with a black curved handle", category: "umbrella", colours: ["red"], place: "Main entrance", time: at(4, 8, 50), draw: ["umbrella", "#d62e2e"], hidden: "one spoke is broken" },
    { id: "F-0417", title: "White wireless earbuds case", text: "white earbuds charging case with two earbuds", category: "earbuds / headphones", colours: ["white"], place: "Room 312", time: at(2, 15, 30), draw: ["earbuds", "#f7f7f7"], hidden: "the letter A is scratched on the lid" },
    { id: "F-0418", title: "Keys with a green tag", text: "bunch of three keys on a ring with a green plastic tag", category: "keys", colours: ["silver", "green"], place: "Parking", time: at(1, 8, 10), draw: ["keys", "#b9bec9", "#18a558"], hidden: "a small bottle opener on the ring" },
    { id: "F-0419", title: "White laptop charger, USB-C", text: "white USB-C laptop charger with cable", category: "charger", colours: ["white"], place: "Library, floor 1", time: at(0, 13, 45), draw: ["charger", "#f4f4f4"], hidden: "blue tape around the cable" },
    { id: "F-0420", title: "Yellow spiral notebook", text: "yellow spiral notebook with a white label", category: "notebook / book", colours: ["yellow"], place: "Library, floor 1", time: at(5, 16, 0), draw: ["notebook", "#f5c518"], hidden: "lecture notes about databases inside" },
  ].map(x => ({ ...x, kind: "found", status: "open", reporter: "Reception" }));
}

export function seedLost() {
  return [
    { id: "L-0101", title: "Brown leather wallet", text: "small brown wallet made of leather, my cards are inside", category: "wallet", colours: ["brown"], place: "Canteen", time: at(0, 12, 0), kind: "lost", status: "open", reporter: "Demo student", email: "student@example.edu" },
    { id: "L-0102", title: "Glasses in a case", text: "black glasses in a hard blue case", category: "glasses", colours: ["black", "blue"], place: "Room 204", time: at(3, 9, 0), kind: "lost", status: "open", reporter: "Demo student", email: "student2@example.edu" },
  ];
}

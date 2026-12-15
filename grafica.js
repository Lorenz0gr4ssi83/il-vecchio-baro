// Disegni vettoriali (SVG) di carte, dadi, ruote, rulli, tessere, avatar e grafici. Nessuna immagine esterna.
import { tt, t, numero } from "./i18n.js?v=mxp4n2ul";

const SEMI = { S: "♠", H: "♥", D: "♦", C: "♣" };
const NOME_VALORE = { T: "10" };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function carta(c, opz = {}) {
  const w = opz.w || 62, h = Math.round(w * 1.42);
  const cls = "carta" + (opz.scelta ? " scelta" : "") + (opz.clic ? " cliccabile" : "");
  const dati = opz.clic ? ` data-carta="${esc(c)}"` : "";
  if (!c || c === "??") {
    return `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 62 88"${dati}><rect x="1" y="1" width="60" height="86" rx="6" fill="#7a1f24" stroke="#f3ead7" stroke-width="2"/>
      <rect x="6" y="6" width="50" height="76" rx="3" fill="none" stroke="#c8a24a" stroke-width="1.2"/>
      <path d="M31 16 L46 44 L31 72 L16 44 Z" fill="none" stroke="#c8a24a" stroke-width="1.2"/><circle cx="31" cy="44" r="5" fill="#c8a24a"/></svg>`;
  }
  if (c === "JK") {
    return `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 62 88"${dati}><rect x="1" y="1" width="60" height="86" rx="6" fill="#fffdf6" stroke="#333" stroke-width="1.5"/>
      <text x="31" y="40" text-anchor="middle" font-size="13" font-weight="700" fill="#7a1f24" font-family="Georgia,serif">JOLLY</text>
      <path d="M18 60 L24 48 L31 58 L38 48 L44 60 Z" fill="#c8a24a" stroke="#7a1f24"/></svg>`;
  }
  const v = NOME_VALORE[c[0]] || c[0];
  const s = SEMI[c[1]] || "?";
  const rosso = c[1] === "H" || c[1] === "D";
  const col = rosso ? "#b3202a" : "#1b1b1b";
  return `<svg class="${cls}" width="${w}" height="${h}" viewBox="0 0 62 88"${dati}><rect x="1" y="1" width="60" height="86" rx="6" fill="#fffdf6" stroke="#333" stroke-width="1.5"/>
    <text x="6" y="19" font-size="16" font-weight="700" fill="${col}" font-family="Georgia,serif">${v}</text>
    <text x="6" y="33" font-size="13" fill="${col}">${s}</text>
    <text x="31" y="60" text-anchor="middle" font-size="30" fill="${col}">${s}</text>
    <text x="56" y="82" text-anchor="end" font-size="13" fill="${col}">${s}</text></svg>`;
}

const PUNTI_DADO = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]],
  5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] };
export function dado(n, i = 0) {
  const p = (PUNTI_DADO[n] || []).map(([x, y]) => `<circle cx="${x * 12}" cy="${y * 12}" r="4.2" fill="#1b1b1b"/>`).join("");
  return `<svg class="dado" style="animation-delay:${i * 80}ms" width="52" height="52" viewBox="0 0 48 48"><rect x="1" y="1" width="46" height="46" rx="9" fill="#fffdf6" stroke="#7a1f24" stroke-width="2"/>${p}</svg>`;
}

const ROSSI = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const ORDINE_EU = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const ORDINE_US = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, "00", 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
const BIGSIX = [1, 2, 1, 5, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 20, 1, 2, 1, 5, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 40, 1, 2, 1, 5, 1, 2, 1, 10, 1, 2, 1, 5, 1, 2, 1, 20, 1, 2, 1, 5, 2, 1];

export function ruota(modello, risultato) {
  const big = modello === "bigsix";
  const caselle = big ? BIGSIX : modello === "roulette-us" ? ORDINE_US : ORDINE_EU;
  const n = caselle.length;
  const R = 110, r = 70;
  let spicchi = "";
  let indiceRis = -1;
  caselle.forEach((v, i) => {
    const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2;
    const p = (rr, a) => `${(120 + rr * Math.cos(a)).toFixed(2)},${(120 + rr * Math.sin(a)).toFixed(2)}`;
    let col;
    if (big) col = { 1: "#e9dcc0", 2: "#c8a24a", 5: "#2f6b8f", 10: "#2e6b45", 20: "#7a1f24", 40: "#1b1b1b" }[v] || "#888";
    else col = v === 0 || v === "00" ? "#2e7d4f" : ROSSI.has(v) ? "#b3202a" : "#1b1b1b";
    spicchi += `<path d="M${p(r, a0)} L${p(R, a0)} A${R},${R} 0 0 1 ${p(R, a1)} L${p(r, a1)} A${r},${r} 0 0 0 ${p(r, a0)} Z" fill="${col}" stroke="#c8a24a" stroke-width="0.6"/>`;
    const am = (a0 + a1) / 2;
    const tx = 120 + (R - 13) * Math.cos(am), ty = 120 + (R - 13) * Math.sin(am);
    const testoCol = big && (v === 1 || v === 2) ? "#1b1b1b" : "#fffdf6";
    spicchi += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="${big ? 8 : 8.5}" fill="${testoCol}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${((am * 180) / Math.PI + 90).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})">${v}</text>`;
    if (risultato != null && String(v) === String(risultato) && indiceRis < 0) indiceRis = i;
  });
  // la ruota gira in modo che il risultato finisca sotto l'indicatore in alto
  const rot = indiceRis >= 0 ? -((indiceRis + 0.5) / n) * 360 : 0;
  const ris = risultato != null ? `<text x="120" y="126" text-anchor="middle" font-size="30" font-weight="700" fill="#f3ead7" font-family="Georgia,serif">${esc(risultato)}</text>` : "";
  return `<svg class="ruota" width="240" height="240" viewBox="0 0 240 240">
    <circle cx="120" cy="120" r="118" fill="#5a3a22" stroke="#c8a24a" stroke-width="3"/>
    <g class="girevole" style="--giro:${rot + 1440}deg">${spicchi}</g>
    <circle cx="120" cy="120" r="66" fill="#3d2716" stroke="#c8a24a" stroke-width="2"/>${ris}
    <path d="M120 4 L112 -6 L128 -6 Z" transform="translate(0,10)" fill="#c8a24a" stroke="#f3ead7"/></svg>`;
}

const SIMBOLI = {
  CILIEGIA: `<circle cx="18" cy="32" r="8" fill="#b3202a"/><circle cx="32" cy="34" r="8" fill="#b3202a"/><path d="M18 24 Q24 8 36 6 M32 26 Q30 14 36 6" stroke="#2e6b45" stroke-width="2.5" fill="none"/>`,
  LIMONE: `<ellipse cx="25" cy="25" rx="16" ry="11" fill="#e8c547" stroke="#a88a1f" stroke-width="1.5"/>`,
  ARANCIA: `<circle cx="25" cy="26" r="13" fill="#e0812b" stroke="#9c5216" stroke-width="1.5"/><path d="M25 13 l4 -5" stroke="#2e6b45" stroke-width="2.5"/>`,
  PRUGNA: `<ellipse cx="25" cy="27" rx="12" ry="14" fill="#5b2a5e"/><path d="M25 13 l3 -5" stroke="#2e6b45" stroke-width="2.5"/>`,
  UVA: `<g fill="#4b2b6b"><circle cx="19" cy="18" r="6"/><circle cx="31" cy="18" r="6"/><circle cx="25" cy="27" r="6"/><circle cx="17" cy="29" r="5"/><circle cx="33" cy="29" r="5"/><circle cx="25" cy="37" r="5"/></g>`,
  ANGURIA: `<path d="M8 20 A17 17 0 0 0 42 20 Z" fill="#b3202a" stroke="#2e6b45" stroke-width="4"/>`,
  CAMPANA: `<path d="M25 8 C13 10 14 28 9 34 L41 34 C36 28 37 10 25 8 Z" fill="#c8a24a" stroke="#7a5a1a" stroke-width="1.5"/><circle cx="25" cy="38" r="4" fill="#7a5a1a"/>`,
  STELLA: `<polygon points="25,6 30,19 44,19 33,28 37,42 25,34 13,42 17,28 6,19 20,19" fill="#e8c547" stroke="#a88a1f" stroke-width="1.5"/>`,
  DIAMANTE: `<polygon points="25,6 42,20 25,44 8,20" fill="#6fb3d2" stroke="#2f6b8f" stroke-width="1.5"/><path d="M8 20 H42 M18 20 L25 44 L32 20 M18 20 L25 6 L32 20" stroke="#2f6b8f" fill="none" stroke-width="1"/>`,
  BAR: `<rect x="5" y="16" width="40" height="18" rx="3" fill="#1b1b1b"/><text x="25" y="30" text-anchor="middle" font-size="12" font-weight="700" fill="#f3ead7" font-family="Georgia,serif">BAR</text>`,
  "7": `<text x="25" y="40" text-anchor="middle" font-size="38" font-weight="700" fill="#b3202a" stroke="#7a1f24" font-family="Georgia,serif">7</text>`,
  JACKPOT: `<rect x="3" y="15" width="44" height="20" rx="4" fill="#7a1f24" stroke="#c8a24a"/><text x="25" y="29" text-anchor="middle" font-size="9" font-weight="700" fill="#e8c547" font-family="Georgia,serif">JACKPOT</text>`,
  WILD: `<rect x="5" y="15" width="40" height="20" rx="4" fill="#2e6b45" stroke="#c8a24a"/><text x="25" y="29" text-anchor="middle" font-size="11" font-weight="700" fill="#f3ead7" font-family="Georgia,serif">WILD</text>`,
};
export function simbolo(s) {
  const k = String(s).toUpperCase();
  const k2 = k === "BARX2" || k === "2BAR" || k === "BAR2" ? "BAR" : k;
  const dis = SIMBOLI[k2] || `<text x="25" y="30" text-anchor="middle" font-size="9" fill="#1b1b1b" font-family="Georgia,serif">${esc(k.slice(0, 8))}</text>`;
  return `<svg class="simbolo" width="50" height="50" viewBox="0 0 50 50">${dis}</svg>`;
}

const PUNTI_TESSERA = (n) => PUNTI_DADO[n] || [];
export function tessera([a, b], i = 0) {
  const meta = (n, y0) => PUNTI_TESSERA(n).map(([x, y]) => `<circle cx="${x * 9 + 2}" cy="${y * 9 + y0}" r="3" fill="${n === 1 || n === 4 ? "#b3202a" : "#f3ead7"}"/>`).join("");
  return `<svg class="tessera" style="animation-delay:${i * 80}ms" width="40" height="78" viewBox="0 0 40 78"><rect x="1" y="1" width="38" height="76" rx="6" fill="#1b1b1b" stroke="#c8a24a" stroke-width="1.5"/>
    <line x1="5" y1="39" x2="35" y2="39" stroke="#c8a24a" stroke-width="1.2"/>${meta(a, 1)}${meta(b, 38)}</svg>`;
}

export const AVATAR = ["cilindro", "bombetta", "sigaro", "monocolo", "baffi", "piuma"];
export function avatar(tipo, dim = 44) {
  const viso = `<circle cx="32" cy="38" r="15" fill="#e6c9a8" stroke="#5a3a22" stroke-width="1.5"/><circle cx="27" cy="36" r="1.8" fill="#1b1b1b"/><circle cx="37" cy="36" r="1.8" fill="#1b1b1b"/>`;
  const extra = {
    cilindro: `<rect x="20" y="6" width="24" height="18" fill="#1b1b1b"/><rect x="14" y="22" width="36" height="4" rx="2" fill="#1b1b1b"/><rect x="20" y="18" width="24" height="3" fill="#7a1f24"/>`,
    bombetta: `<path d="M18 25 Q18 8 32 8 Q46 8 46 25 Z" fill="#3d2716"/><rect x="13" y="23" width="38" height="4" rx="2" fill="#3d2716"/>`,
    sigaro: `<rect x="34" y="44" width="16" height="4" rx="2" fill="#7a4a22"/><circle cx="51" cy="46" r="2" fill="#e0812b"/><path d="M20 26 Q32 16 44 26" stroke="#555" stroke-width="4" fill="none"/>`,
    monocolo: `<circle cx="37" cy="36" r="5" fill="none" stroke="#c8a24a" stroke-width="1.8"/><path d="M42 38 Q46 48 42 56" stroke="#c8a24a" fill="none"/><path d="M18 27 Q32 18 46 27" stroke="#ddd" stroke-width="5" fill="none"/>`,
    baffi: `<path d="M24 44 Q28 41 32 44 Q36 41 40 44 Q36 47 32 45 Q28 47 24 44 Z" fill="#3d2716"/><path d="M18 26 Q32 15 46 26" stroke="#3d2716" stroke-width="5" fill="none"/>`,
    piuma: `<path d="M16 24 Q32 12 48 24 Z" fill="#7a1f24"/><path d="M44 20 Q56 6 50 2 Q46 12 42 20" fill="#c8a24a"/>`,
  }[tipo] || "";
  return `<svg class="avatar" width="${dim}" height="${dim}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="31" fill="#2a4a3a" stroke="#c8a24a" stroke-width="1.5"/>${viso}${extra}</svg>`;
}

export function fiche(valore, dim = 34) {
  const col = valore >= 500 ? "#4b2b6b" : valore >= 100 ? "#1b1b1b" : valore >= 25 ? "#2e6b45" : valore >= 5 ? "#b3202a" : "#e9dcc0";
  const testo = valore >= 25 || (valore >= 5 && valore < 25) ? "#fffdf6" : "#1b1b1b";
  return `<svg class="fiche" width="${dim}" height="${dim}" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${col}" stroke="#f3ead7" stroke-width="1.5"/>
    <circle cx="20" cy="20" r="13" fill="none" stroke="#f3ead7" stroke-width="1.5" stroke-dasharray="4 3"/><text x="20" y="24.5" text-anchor="middle" font-size="11" font-weight="700" fill="${testo}" font-family="Georgia,serif">${valore}</text></svg>`;
}

// grafico a linee semplice (una o due serie). serie = [{nome, valori, colore}]
export function grafico(serie, opz = {}) {
  const W = opz.w || 640, H = opz.h || 220, m = { l: 56, r: 14, t: 14, b: 26 };
  const tutti = serie.flatMap((s) => s.valori);
  if (!tutti.length) return "";
  let lo = Math.min(...tutti, opz.zero ? 0 : Infinity), hi = Math.max(...tutti, opz.zero ? 0 : -Infinity);
  if (lo === hi) { lo -= 1; hi += 1; }
  const x = (i, n) => m.l + (i / Math.max(1, n - 1)) * (W - m.l - m.r);
  const y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  let s = `<svg class="grafico" viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="xMidYMid meet">`;
  for (let k = 0; k <= 4; k++) {
    const v = lo + ((hi - lo) * k) / 4;
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#ffffff22"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#e9dcc0">${numero(Math.round(v))}</text>`;
  }
  if (opz.zero && lo < 0 && hi > 0) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="#e9dcc088" stroke-dasharray="4 3"/>`;
  for (const se of serie) {
    const n = se.valori.length;
    const d = se.valori.map((v, i) => `${i ? "L" : "M"}${x(i, n).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    s += `<path d="${d}" fill="none" stroke="${se.colore}" stroke-width="2.2"/>`;
  }
  if (opz.etichettaX) s += `<text x="${W - m.r}" y="${H - 6}" text-anchor="end" font-size="11" fill="#e9dcc0">${esc(opz.etichettaX)}</text>`;
  return s + "</svg>";
}

// disegna una zona della vista di un gioco
export function zona(z, opz = {}) {
  const titolo = z.titolo ? `<div class="zona-titolo">${esc(tt(z.titolo))}</div>` : "";
  const nota = z.nota ? `<div class="zona-nota">${esc(tt(z.nota))}</div>` : "";
  switch (z.tipo) {
    case "carte":
      // ai tavoli (opz.viste) entrano con l'animazione solo le carte nuove: quelle già sul tavolo restano ferme e visibili
      return `<div class="zona zona-carte">${titolo}<div class="fila">${(z.carte || []).map((c, i) => { const k = `${z.titolo ? tt(z.titolo) : ""}|${i}|${c}`; if (opz.nuove) opz.nuove.add(k); const s = opz.viste && opz.viste.has(k) ? `<span>` : `<span class="entra" style="animation-delay:${i * 90}ms">`; return `${s}${carta(c, { clic: opz.scarti, scelta: opz.scelte && opz.scelte.has(c) })}</span>`; }).join("")}</div>${nota}</div>`;
    case "dadi":
      return `<div class="zona">${titolo}<div class="fila">${(z.valori || []).map((v, i) => dado(v, i)).join("")}</div>${nota}</div>`;
    case "ruota":
      return `<div class="zona">${titolo}${ruota(z.modello, z.risultato)}${nota}</div>`;
    case "rulli":
      return `<div class="zona">${titolo}<div class="rulli">${(z.righe || []).map((r) => `<div class="riga-rulli">${r.map((x) => `<div class="cella-rullo">${simbolo(x)}</div>`).join("")}</div>`).join("")}</div>${nota}</div>`;
    case "numeri": {
      const est = new Set(z.estratti || []), sc = new Set(z.scelti || []);
      let celle = "";
      for (let i = 1; i <= (z.max || 80); i++) celle += `<span class="num${est.has(i) ? " estratto" : ""}${sc.has(i) ? " scelto" : ""}${est.has(i) && sc.has(i) ? " preso" : ""}">${i}</span>`;
      return `<div class="zona">${titolo}<div class="griglia-num" style="--col:${(z.max || 80) <= 4 ? 4 : 10}">${celle}</div>${nota}</div>`;
    }
    case "cartella": {
      const seg = new Set(z.segnati || []);
      const righe = (z.numeri || []).map((r) => `<tr>${r.map((v) => `<td class="${v === 0 || seg.has(v) ? "segnato" : ""}">${v === 0 ? "★" : v}</td>`).join("")}</tr>`).join("");
      return `<div class="zona">${titolo}<table class="cartella"><tr>${"BINGO".split("").map((l) => `<th>${l}</th>`).join("")}</tr>${righe}</table>${nota}</div>`;
    }
    case "tessere":
      return `<div class="zona">${titolo}<div class="fila">${(z.tessere || []).map((x, i) => tessera(x, i)).join("")}</div>${nota}</div>`;
    case "testo":
      return `<div class="zona zona-testo">${esc(tt(z.testo))}</div>`;
    case "posti":
      return `<div class="zona-posti">${(z.posti || []).map((p) => posto(p, opz)).join("")}</div>`;
    default:
      return "";
  }
}

export function posto(p, opz = {}) {
  const mio = opz.mioPosto && p.id === opz.mioPosto;
  const bot = p.bot ? `<span class="etichetta-bot">BOT${p.livello ? " · " + esc(t("livelli", p.livello)) : ""}</span>` : "";
  const carte = (p.carte || []).map((c) => `<span class="${mio && opz.scarti ? "" : ""}">${carta(c, { w: 40, clic: mio && opz.scarti, scelta: mio && opz.scelte && opz.scelte.has(c) })}</span>`).join("");
  return `<div class="posto${p.turno ? " di-turno" : ""}${p.attivo === false ? " fuori" : ""}${mio ? " mio" : ""}${p.bot ? " bot" : ""}">
    <div class="posto-nome">${p.mazziere ? '<span class="bottone-d">D</span>' : ""}${esc(p.nome)} ${bot}</div>
    <div class="posto-gettoni">${numero(p.gettoni)}</div>
    <div class="fila piccola">${carte}</div>
    ${p.puntata ? `<div class="posto-puntata">${fiche(Math.min(500, p.puntata), 24)} ${numero(p.puntata)}</div>` : ""}
    ${p.ultimaAzione ? `<div class="posto-azione">${esc(tt(p.ultimaAzione))}</div>` : ""}</div>`;
}

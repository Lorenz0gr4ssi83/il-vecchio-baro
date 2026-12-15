// Valutazione delle mani di poker (senza jolly).
// valuta5(carte) -> { punteggio, categoria, nome }   punteggio più alto = mano migliore
// migliore(carte) -> la migliore combinazione di 5 carte tra 5, 6 o 7 carte (con .carte)
// Categorie: 0 carta alta, 1 coppia, 2 doppia coppia, 3 tris, 4 scala, 5 colore, 6 full, 7 poker, 8 scala colore, 9 scala reale
import { rango, seme } from "./carte.js?v=mxp4ajd0";

export const NOMI_CATEGORIE = {
  it: ["Carta alta", "Coppia", "Doppia coppia", "Tris", "Scala", "Colore", "Full", "Poker", "Scala colore", "Scala reale"],
  en: ["High card", "Pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush", "Royal flush"],
};

const B = 15;
const comp = (cat, ks) => ks.reduce((acc, k) => acc * B + k, cat) * B ** (5 - ks.length);

export function valuta5(carte) {
  const r = carte.map(rango).sort((a, b) => b - a);
  const colore = carte.every((c) => seme(c) === seme(carte[0]));
  const uniq = [...new Set(r)];
  let altaScala = 0;
  if (uniq.length === 5) {
    if (r[0] - r[4] === 4) altaScala = r[0];
    else if (r[0] === 14 && r[1] === 5) altaScala = 5; // A-2-3-4-5
  }
  const cont = {};
  for (const x of r) cont[x] = (cont[x] || 0) + 1;
  // gruppi ordinati per numerosità e poi per rango
  const gruppi = Object.entries(cont).map(([k, n]) => [Number(k), n]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const ks = gruppi.map((g) => g[0]);
  let categoria;
  let punteggio;
  if (altaScala && colore) { categoria = altaScala === 14 ? 9 : 8; punteggio = comp(categoria, [altaScala]); }
  else if (gruppi[0][1] === 4) { categoria = 7; punteggio = comp(7, ks); }
  else if (gruppi[0][1] === 3 && gruppi[1][1] === 2) { categoria = 6; punteggio = comp(6, ks); }
  else if (colore) { categoria = 5; punteggio = comp(5, r); }
  else if (altaScala) { categoria = 4; punteggio = comp(4, [altaScala]); }
  else if (gruppi[0][1] === 3) { categoria = 3; punteggio = comp(3, ks); }
  else if (gruppi[0][1] === 2 && gruppi[1][1] === 2) { categoria = 2; punteggio = comp(2, ks); }
  else if (gruppi[0][1] === 2) { categoria = 1; punteggio = comp(1, ks); }
  else { categoria = 0; punteggio = comp(0, r); }
  return { punteggio, categoria, nome: { it: NOMI_CATEGORIE.it[categoria], en: NOMI_CATEGORIE.en[categoria] }, carte: [...carte] };
}

function combinazioni(arr, k) {
  const out = [];
  const rec = (start, scelta) => {
    if (scelta.length === k) { out.push([...scelta]); return; }
    for (let i = start; i < arr.length; i++) { scelta.push(arr[i]); rec(i + 1, scelta); scelta.pop(); }
  };
  rec(0, []);
  return out;
}
export { combinazioni };

export function migliore(carte) {
  if (carte.length === 5) return valuta5(carte);
  let best = null;
  for (const c of combinazioni(carte, 5)) {
    const v = valuta5(c);
    if (!best || v.punteggio > best.punteggio) best = v;
  }
  return best;
}

// Omaha: esattamente 2 carte proprie e 3 del tavolo
export function miglioreOmaha(proprie, tavolo) {
  let best = null;
  for (const due of combinazioni(proprie, 2))
    for (const tre of combinazioni(tavolo, 3)) {
      const v = valuta5([...due, ...tre]);
      if (!best || v.punteggio > best.punteggio) best = v;
    }
  return best;
}

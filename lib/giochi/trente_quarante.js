// Trente et Quarante (Rouge et Noir): due file di carte, vince quella che si ferma più vicina a 31.
import { nuovoMazzo } from "../carte.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });
const MAZZI = 6;
const COMPLETO = nuovoMazzo(MAZZI);
const punto = (c) => (c[0] === "A" ? 1 : "TJQK".includes(c[0]) ? 10 : Number(c[0]));
const rossa = (c) => c[1] === "H" || c[1] === "D";

const SCOMMESSE = [
  { id: "rouge", nome: T("Rosso (Rouge)", "Red (Rouge)") },
  { id: "noir", nome: T("Nero (Noir)", "Black (Noir)") },
  { id: "couleur", nome: T("Colore (Couleur)", "Colour (Couleur)") },
  { id: "inverse", nome: T("Inverso (Inverse)", "Inverse") },
];

function nuova(rng, puntate) {
  if (!Array.isArray(puntate) || !puntate.length) throw new Error("Serve almeno una puntata");
  const visti = new Set();
  for (const p of puntate) {
    if (!p || !SCOMMESSE.some((s) => s.id === p.tipo)) throw new Error(`Puntata sconosciuta: ${p && p.tipo}`);
    if (visti.has(p.tipo)) throw new Error(`Puntata ripetuta: ${p.tipo}`);
    visti.add(p.tipo);
    if (!Number.isInteger(p.importo) || p.importo < 1 || p.importo > 500) throw new Error("La puntata deve essere un intero tra 1 e 500");
  }
  const m = COMPLETO.slice();
  let i = 0;
  const pesca = () => { const j = i + rng.int(m.length - i); [m[i], m[j]] = [m[j], m[i]]; return m[i++]; };
  const fila = () => { const f = []; let s = 0; while (s <= 30) { const c = pesca(); f.push(c); s += punto(c); } return { f, s }; };
  const noir = fila(), rouge = fila();
  const prima = noir.f[0];
  let vince = noir.s < rouge.s ? "noir" : rouge.s < noir.s ? "rouge" : "pari";
  const refait = vince === "pari" && noir.s === 31;
  // couleur vince se il colore della prima carta coincide con quello della fila vincente
  const couleurVince = vince === "pari" ? null : (vince === "rouge") === rossa(prima);
  const righe = puntate.map((p) => {
    let r;
    if (vince === "pari") r = refait ? Math.floor(p.importo / 2) : p.importo;
    else if (p.tipo === "rouge" || p.tipo === "noir") r = p.tipo === vince ? 2 * p.importo : 0;
    else r = (p.tipo === "couleur") === couleurVince ? 2 * p.importo : 0;
    return { tipo: p.tipo, importo: p.importo, ritorno: r };
  });
  return {
    id: "trente_quarante", finito: true,
    noir: noir.f, rouge: rouge.f, puntiNoir: noir.s, puntiRouge: rouge.s,
    vince, refait, couleurVince, righe,
    puntato: righe.reduce((s, x) => s + x.importo, 0),
    restituito: righe.reduce((s, x) => s + x.ritorno, 0),
  };
}

function messaggio(st) {
  let esito;
  if (st.refait) esito = T("Refait 31 a 31: perdi metà di ogni puntata", "31-31 refait: you lose half of every bet");
  else if (st.vince === "pari") esito = T(`Pari a ${st.puntiNoir}: puntate restituite`, `Tie at ${st.puntiNoir}: bets returned`);
  else {
    const fila = st.vince === "noir" ? T("Nero", "Black") : T("Rosso", "Red");
    const col = st.couleurVince ? T("Colore", "Colour") : T("Inverso", "Inverse");
    esito = T(`Vince ${fila.it} e ${col.it}`, `${fila.en} and ${col.en} win`);
  }
  const netto = st.restituito - st.puntato;
  const fine = netto > 0 ? T(`hai vinto ${netto} crediti`, `you win ${netto} credits`)
    : netto < 0 ? T(`hai perso ${-netto} crediti`, `you lose ${-netto} credits`)
    : T("sei in pari", "you break even");
  return T(`${esito.it}: ${fine.it}.`, `${esito.en}: ${fine.en}.`);
}

function vista(st) {
  return {
    zone: [
      { tipo: "carte", titolo: T("Nero (prima fila)", "Black (first row)"), carte: st.noir.slice(), nota: T(String(st.puntiNoir), String(st.puntiNoir)) },
      { tipo: "carte", titolo: T("Rosso (seconda fila)", "Red (second row)"), carte: st.rouge.slice(), nota: T(String(st.puntiRouge), String(st.puntiRouge)) },
    ],
    messaggio: messaggio(st),
  };
}

export default {
  id: "trente_quarante",
  famiglia: "carte_banco",
  nome: T("Trenta e Quaranta", "Trente et Quarante"),
  regole: T(
    "Con 6 mazzi si stendono due file: prima il Nero, poi il Rosso; ogni fila si ferma appena supera 30 (asso 1, figure 10). Vince la fila più vicina a 31. Rosso o Nero paga 1:1; Colore vince se la prima carta del Nero ha il colore della fila vincente, altrimenti vince Inverso (1:1). Pari: puntate restituite; ma con pari a 31 (refait) perdi metà di ogni puntata (arrotondata a tuo sfavore).",
    "Six decks; two rows are dealt: Black first, then Red; each row stops as soon as it passes 30 (ace 1, faces 10). The row closest to 31 wins. Red or Black pays 1:1; Colour wins if the first Black card has the colour of the winning row, otherwise Inverse wins (1:1). Ties: bets returned; but a 31-31 tie (refait) takes half of every bet (rounded against you)."
  ),
  min: 1, max: 500,
  scommesse: SCOMMESSE,
  nuova,
  azioni: () => [],
  agisci: () => { throw new Error("Nel Trenta e Quaranta non ci sono decisioni: la mano è già finita"); },
  vista,
  esito: (st) => ({ puntato: st.puntato, restituito: st.restituito, dettaglio: messaggio(st) }),
  strategia: () => null,
  rtpTeorico: 0.989, // letteratura: vantaggio del banco circa 1,1% con la regola della metà sul 31-31
  puntateProva: [[{ tipo: "rouge", importo: 10 }], [{ tipo: "couleur", importo: 10 }]],
};

// Red Dog (Acey-Deucey): la terza carta deve cadere tra le prime due.
import { nuovoMazzo, rango } from "../carte.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });
const MAZZI = 6;
const COMPLETO = nuovoMazzo(MAZZI);
// pagamento secondo la distanza (numero di valori tra le due carte)
const QUOTA = (d) => (d === 1 ? 5 : d === 2 ? 4 : d === 3 ? 2 : 1);

// pesca una carta dal sabot completo tolte quelle già sul tavolo
function pesca(rng, usate) {
  const m = COMPLETO.slice();
  for (const c of usate) { const k = m.indexOf(c); m[k] = m[m.length - 1]; m.pop(); }
  return m[rng.int(m.length)];
}

function chiudi(st, ritorno) {
  st.finito = true;
  st.restituito = ritorno;
  return st;
}

function nuova(rng, puntate) {
  if (!Array.isArray(puntate) || puntate.length !== 1 || !puntate[0] || puntate[0].tipo !== "base")
    throw new Error("Serve una sola puntata di tipo base");
  const imp = puntate[0].importo;
  if (!Number.isInteger(imp) || imp < 1 || imp > 500) throw new Error("La puntata deve essere un intero tra 1 e 500");
  const a = pesca(rng, []), b = pesca(rng, [a]);
  const [ra, rb] = [rango(a), rango(b)];
  const st = {
    id: "red_dog", finito: false, carte: [a, b], terza: null, puntata: imp, puntato: imp, rilancio: false,
    distanza: Math.abs(ra - rb) - 1, caso: "distanza", restituito: 0,
  };
  if (ra === rb) {
    st.caso = "coppia";
    st.terza = pesca(rng, [a, b]);
    return chiudi(st, rango(st.terza) === ra ? 12 * imp : imp); // tris 11:1, altrimenti pari
  }
  if (st.distanza === 0) { st.caso = "consecutive"; return chiudi(st, imp); }
  return st;
}

function azioni(st) {
  if (st.finito) return [];
  return [
    { id: "rilancio", nome: T("Rilancio", "Raise"), costo: st.puntata },
    { id: "carta", nome: T("Carta", "Deal"), costo: 0 },
  ];
}

function agisci(stato, idAzione, rng) {
  if (stato.finito) throw new Error("La partita è già finita");
  if (idAzione !== "rilancio" && idAzione !== "carta") throw new Error(`Azione non ammessa: ${idAzione}`);
  const st = structuredClone(stato);
  if (idAzione === "rilancio") { st.rilancio = true; st.puntato = 2 * st.puntata; }
  st.terza = pesca(rng, st.carte);
  const [lo, hi] = st.carte.map(rango).sort((x, y) => x - y);
  const r = rango(st.terza);
  return chiudi(st, r > lo && r < hi ? st.puntato * (1 + QUOTA(st.distanza)) : 0);
}

function messaggio(st) {
  if (!st.finito)
    return T(`Distanza ${st.distanza}: paga ${QUOTA(st.distanza)}:1. Rilanci o chiedi la terza carta?`,
      `Spread ${st.distanza}: pays ${QUOTA(st.distanza)}:1. Raise or deal the third card?`);
  let esito;
  if (st.caso === "consecutive") esito = T("Carte consecutive: puntata restituita", "Consecutive cards: bet returned");
  else if (st.caso === "coppia") esito = rango(st.terza) === rango(st.carte[0])
    ? T("Tris! Pagato 11:1", "Three of a kind! Paid 11:1") : T("Coppia: puntata restituita", "Pair: bet returned");
  else esito = st.restituito > 0 ? T("La terza carta è in mezzo", "The third card falls between")
    : T("La terza carta è fuori", "The third card falls outside");
  const netto = st.restituito - st.puntato;
  const fine = netto > 0 ? T(`hai vinto ${netto} crediti`, `you win ${netto} credits`)
    : netto < 0 ? T(`hai perso ${-netto} crediti`, `you lose ${-netto} credits`)
    : T("sei in pari", "you break even");
  return T(`${esito.it}: ${fine.it}.`, `${esito.en}: ${fine.en}.`);
}

function vista(st) {
  const zone = [
    { tipo: "carte", titolo: T("Le due carte", "The two cards"), carte: st.carte.slice(),
      ...(st.caso === "distanza" ? { nota: T(`distanza ${st.distanza}`, `spread ${st.distanza}`) } : {}) },
  ];
  if (st.caso !== "consecutive") zone.push({ tipo: "carte", titolo: T("Terza carta", "Third card"), carte: [st.terza || "??"] });
  zone.push({ tipo: "testo", testo: T(`Puntato: ${st.puntato}`, `Staked: ${st.puntato}`) });
  return { zone, messaggio: messaggio(st) };
}

export default {
  id: "red_dog",
  famiglia: "carte_banco",
  nome: T("Red Dog", "Red Dog"),
  regole: T(
    "6 mazzi, asso alto. Escono due carte: se sono consecutive la puntata è restituita; se sono una coppia esce la terza carta e il tris paga 11:1 (altrimenti pari). Negli altri casi puoi rilanciare raddoppiando la puntata, poi esce la terza carta: se cade tra le due vinci secondo la distanza (1 valore 5:1, 2 valori 4:1, 3 valori 2:1, 4 o più 1:1), altrimenti perdi.",
    "Six decks, ace high. Two cards are dealt: if consecutive your bet is returned; if a pair a third card is dealt and three of a kind pays 11:1 (otherwise a push). Otherwise you may raise doubling your bet, then the third card comes: if it falls between the two you win by the spread (1 rank 5:1, 2 ranks 4:1, 3 ranks 2:1, 4 or more 1:1), otherwise you lose."
  ),
  min: 1, max: 500,
  scommesse: [{ id: "base", nome: T("Puntata", "Bet"), obbligatoria: true }],
  nuova, azioni, agisci, vista,
  esito: (st) => ({ puntato: st.puntato, restituito: st.restituito, dettaglio: messaggio(st) }),
  strategia: (st) => (st.finito ? null : st.distanza >= 7 ? "rilancio" : "carta"),
  // letteratura: vantaggio del banco circa 2,8% della puntata iniziale (6 mazzi); qui sul totale puntato
  // (rilanci compresi), calcolato con 4 milioni di mani
  rtpTeorico: 0.97,
  puntateProva: [[{ tipo: "base", importo: 10 }]],
};

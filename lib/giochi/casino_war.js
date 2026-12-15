// Casino War: una carta a te, una al banco, vince la più alta; sul pari si va in guerra o ci si arrende.
import { nuovoMazzo, rango } from "../carte.js?v=mxp4n2ul";

const T = (it, en) => ({ it, en });
const MAZZI = 6;
const COMPLETO = nuovoMazzo(MAZZI);

function pesca(rng, usate, n) {
  const m = COMPLETO.slice();
  for (const c of usate) { const k = m.indexOf(c); m[k] = m[m.length - 1]; m.pop(); }
  const out = [];
  for (let i = 0; i < n; i++) { const j = rng.int(m.length); out.push(m[j]); m[j] = m[m.length - 1]; m.pop(); }
  return out;
}

function nuova(rng, puntate) {
  if (!Array.isArray(puntate) || !puntate.length) throw new Error("Serve la puntata base");
  let base = null, pari = 0;
  for (const p of puntate) {
    if (!p || (p.tipo !== "base" && p.tipo !== "pareggio")) throw new Error(`Puntata sconosciuta: ${p && p.tipo}`);
    if (!Number.isInteger(p.importo) || p.importo < 1 || p.importo > 500) throw new Error("La puntata deve essere un intero tra 1 e 500");
    if (p.tipo === "base") { if (base !== null) throw new Error("Puntata base ripetuta"); base = p.importo; }
    else { if (pari) throw new Error("Puntata sul pareggio ripetuta"); pari = p.importo; }
  }
  if (base === null) throw new Error("Manca la puntata base");
  const [g, b] = pesca(rng, [], 2);
  const st = {
    id: "casino_war", finito: false, base, pari, puntato: base + pari,
    giocatore: [g], banco: [b], bruciate: [], fase: "carte", restituito: 0,
  };
  // scommessa sul pareggio: 10:1 se le prime due carte hanno lo stesso valore
  const rPari = rango(g) === rango(b) ? 11 * pari : 0;
  st.ritornoPari = rPari;
  if (rango(g) === rango(b)) { st.fase = "guerra"; return st; }
  st.finito = true;
  st.restituito = rPari + (rango(g) > rango(b) ? 2 * base : 0);
  return st;
}

function azioni(st) {
  if (st.finito) return [];
  return [
    { id: "guerra", nome: T("Guerra", "Go to war"), costo: st.base },
    { id: "resa", nome: T("Resa", "Surrender"), costo: 0 },
  ];
}

function agisci(stato, idAzione, rng) {
  if (stato.finito) throw new Error("La partita è già finita");
  const st = structuredClone(stato);
  if (idAzione === "resa") {
    st.fase = "resa";
    st.restituito = st.ritornoPari + Math.floor(st.base / 2);
  } else if (idAzione === "guerra") {
    st.fase = "fine_guerra";
    st.puntato += st.base;
    const [x1, x2, x3, g, b] = pesca(rng, [st.giocatore[0], st.banco[0]], 5);
    st.bruciate = [x1, x2, x3];
    st.giocatore.push(g);
    st.banco.push(b);
    // in guerra: se la tua carta è uguale o più alta, la puntata base torna e il rilancio paga 1:1
    st.restituito = st.ritornoPari + (rango(g) >= rango(b) ? 3 * st.base : 0);
  } else throw new Error(`Azione non ammessa: ${idAzione}`);
  st.finito = true;
  return st;
}

function messaggio(st) {
  if (!st.finito) return T("Pareggio! Vai in guerra (raddoppi la puntata) o ti arrendi (riprendi metà)?",
    "A tie! Go to war (double your bet) or surrender (take back half)?");
  let esito;
  if (st.fase === "carte") esito = rango(st.giocatore[0]) > rango(st.banco[0]) ? T("La tua carta è più alta", "Your card is higher") : T("La carta del banco è più alta", "The dealer's card is higher");
  else if (st.fase === "resa") esito = T("Ti sei arreso", "You surrendered");
  else esito = rango(st.giocatore[1]) >= rango(st.banco[1]) ? T("Hai vinto la guerra", "You won the war") : T("Hai perso la guerra", "You lost the war");
  const netto = st.restituito - st.puntato;
  const fine = netto > 0 ? T(`hai vinto ${netto} crediti`, `you win ${netto} credits`)
    : netto < 0 ? T(`hai perso ${-netto} crediti`, `you lose ${-netto} credits`)
    : T("sei in pari", "you break even");
  return T(`${esito.it}: ${fine.it}.`, `${esito.en}: ${fine.en}.`);
}

function vista(st) {
  const zone = [
    { tipo: "carte", titolo: T("Banco", "Dealer"), carte: st.banco.slice() },
    { tipo: "carte", titolo: T("Tu", "You"), carte: st.giocatore.slice() },
  ];
  if (st.bruciate.length) zone.push({ tipo: "carte", titolo: T("Carte bruciate", "Burned cards"), carte: st.bruciate.slice() });
  zone.push({ tipo: "testo", testo: T(`Puntato: ${st.puntato}`, `Staked: ${st.puntato}`) });
  return { zone, messaggio: messaggio(st) };
}

export default {
  id: "casino_war",
  famiglia: "carte_banco",
  nome: T("Guerra da casinò", "Casino War"),
  regole: T(
    "6 mazzi, asso alto. Una carta a te e una al banco: la più alta vince 1:1. Se sono pari puoi arrenderti (riprendi metà puntata, arrotondata per difetto) o andare in guerra aggiungendo una puntata uguale: si bruciano 3 carte e se la tua nuova carta è uguale o più alta di quella del banco riprendi la puntata e il rilancio paga 1:1, altrimenti perdi tutto. Scommessa facoltativa sul pareggio delle prime due carte: 10:1.",
    "Six decks, ace high. One card to you and one to the dealer: the higher card wins 1:1. On a tie you may surrender (take back half your bet, rounded down) or go to war adding an equal bet: 3 cards are burned and if your new card ties or beats the dealer's you keep your bet and the raise pays 1:1, otherwise you lose both. Optional tie side bet on the first two cards: 10:1."
  ),
  min: 1, max: 500,
  scommesse: [
    { id: "base", nome: T("Puntata", "Bet"), obbligatoria: true },
    { id: "pareggio", nome: T("Pareggio", "Tie bet") },
  ],
  nuova, azioni, agisci, vista,
  esito: (st) => ({ puntato: st.puntato, restituito: st.restituito, dettaglio: messaggio(st) }),
  strategia: (st) => (st.finito ? null : "guerra"),
  // letteratura: vantaggio del banco circa 2,9% della puntata iniziale andando sempre in guerra (6 mazzi);
  // qui sul totale puntato (rilanci compresi), calcolato con 4 milioni di mani
  rtpTeorico: 0.973,
  puntateProva: [[{ tipo: "base", importo: 10 }], [{ tipo: "base", importo: 10 }, { tipo: "pareggio", importo: 2 }]],
};

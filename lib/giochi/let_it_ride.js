// Let It Ride - famiglia 3 (carte contro il banco, giochi tipo poker)
// Un mazzo da 52 carte. Tre puntate uguali, 3 carte proprie e 2 comuni. Si possono ritirare le prime due puntate.
// Nessuna mano del banco: le puntate rimaste sono pagate secondo la tabella sulla mano finale di 5 carte.
import { mazzoMescolato, rango, seme } from "../carte.js?v=mxp4ajd0";
import { valuta5 } from "../valutatore.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });
// pagamento per categoria (0 carta alta ... 9 scala reale); coppia solo dai 10 in su
const PAGA = [0, 1, 2, 3, 5, 8, 11, 50, 200, 1000];

function leggiPuntate(g, puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata: servono tre puntate uguali");
  const m = {};
  for (const p of puntate) {
    const s = g.scommesse.find((x) => x.id === p?.tipo);
    if (!s) throw new Error(`Puntata sconosciuta: ${p?.tipo}`);
    if (m[s.id] !== undefined) throw new Error(`Puntata ripetuta: ${s.id}`);
    if (!Number.isInteger(p.importo) || p.importo < g.min || p.importo > g.max)
      throw new Error(`Importo di "${s.id}" non valido: serve un intero tra ${g.min} e ${g.max}`);
    m[s.id] = p.importo;
  }
  for (const s of g.scommesse) if (s.obbligatoria && m[s.id] === undefined) throw new Error(`Manca la puntata obbligatoria "${s.id}"`);
  if (m.puntata1 !== m.puntata2 || m.puntata2 !== m.puntata3) throw new Error("Le tre puntate devono essere uguali");
  return m;
}

const rangoCoppia = (v) => Math.floor(v.punteggio / 15 ** 4) % 15;

// moltiplicatore della mano finale (0 = non paga)
function pagamento(v) {
  if (v.categoria === 1) return rangoCoppia(v) >= 10 ? 1 : 0;
  return PAGA[v.categoria];
}

function aggiorna(s) {
  s.coperte = s.finito ? [] : s.comuni.slice(s.fase);
  return s;
}

const MESSAGGI = [
  T("Ritiri la puntata 1 o la lasci correre?", "Pull back bet 1 or let it ride?"),
  T("Ritiri la puntata 2 o la lasci correre?", "Pull back bet 2 or let it ride?"),
];

// ranghi distinti, con l'asso anche come 1 per le scale basse
function finestre(r) {
  const out = [r];
  if (r.includes(14)) out.push(r.map((x) => (x === 14 ? 1 : x)));
  return out;
}

const gioco = {
  id: "let_it_ride",
  famiglia: "carte_banco",
  nome: T("Let It Ride", "Let It Ride"),
  regole: T(
    "Fai tre puntate uguali e ricevi 3 carte; ci sono anche 2 carte comuni coperte. Guardate le tue carte puoi ritirare la puntata 1 o lasciarla correre; scoperta la prima carta comune puoi ritirare la puntata 2 o lasciarla correre; la puntata 3 resta sempre in gioco. " +
      "Non si gioca contro il banco: alla fine le puntate rimaste sono pagate con la tua mano di 5 carte (3 tue + 2 comuni), quelle ritirate ti tornano indietro. " +
      "Pagamenti: coppia di 10 o meglio 1, doppia coppia 2, tris 3, scala 5, colore 8, full 11, poker 50, scala colore 200, scala reale 1000; le altre mani perdono.",
    "Make three equal bets and get 3 cards; there are also 2 face-down community cards. After seeing your cards you may pull back bet 1 or let it ride; after the first community card is shown you may pull back bet 2 or let it ride; bet 3 always stays in play. " +
      "You do not play against the dealer: at the end the remaining bets are paid on your 5-card hand (your 3 + the 2 community cards), pulled-back bets are returned. " +
      "Payouts: pair of 10s or better 1, two pair 2, three of a kind 3, straight 5, flush 8, full house 11, four of a kind 50, straight flush 200, royal flush 1000; other hands lose."
  ),
  min: 1,
  max: 100,
  scommesse: [
    { id: "puntata1", nome: T("Puntata 1", "Bet 1"), obbligatoria: true },
    { id: "puntata2", nome: T("Puntata 2", "Bet 2"), obbligatoria: true },
    { id: "puntata3", nome: T("Puntata 3 (fissa)", "Bet 3 (fixed)"), obbligatoria: true },
  ],

  nuova(rng, puntate) {
    const m = leggiPuntate(gioco, puntate);
    const mazzo = mazzoMescolato(rng, 1);
    const s = {
      puntata: m.puntata1, fase: 0, ritirate: [],
      giocatore: mazzo.splice(0, 3), comuni: mazzo.splice(0, 2), mazzo,
      finito: false, puntato: 3 * m.puntata1, restituito: 0, dettaglio: null,
      messaggio: MESSAGGI[0],
    };
    return aggiorna(s);
  },

  azioni(s) {
    if (s.finito) return [];
    return [
      { id: "corre", nome: T("Lascia correre", "Let it ride"), costo: 0 },
      { id: "ritira", nome: T(`Ritira la puntata ${s.fase + 1}`, `Pull back bet ${s.fase + 1}`), costo: 0 },
    ];
  },

  agisci(stato, idAzione) {
    if (stato.finito) throw new Error("La partita è già finita");
    if (idAzione !== "corre" && idAzione !== "ritira") throw new Error(`Azione non ammessa: ${idAzione}`);
    const s = structuredClone(stato);
    s.ritirate.push(idAzione === "ritira");
    s.fase++;
    if (s.fase < 2) {
      s.messaggio = MESSAGGI[s.fase];
      return aggiorna(s);
    }
    const a = s.puntata;
    const ritirate = s.ritirate.filter(Boolean).length;
    const rimaste = 3 - ritirate;
    const v = valuta5([...s.giocatore, ...s.comuni]);
    const k = pagamento(v);
    s.restituito = ritirate * a + (k ? rimaste * a * (1 + k) : 0);
    const rit = ritirate ? T(` (${ritirate} ritirate tornano: ${ritirate * a})`, ` (${ritirate} pulled back returned: ${ritirate * a})`) : T("", "");
    s.dettaglio = k
      ? T(`${v.nome.it}: le ${rimaste} puntate rimaste pagano ${k} a 1${rit.it}.`, `${v.nome.en}: the ${rimaste} remaining bets pay ${k} to 1${rit.en}.`)
      : T(`${v.nome.it}: non paga, perdi ${rimaste * a}${rit.it}.`, `${v.nome.en}: no payout, you lose ${rimaste * a}${rit.en}.`);
    s.finito = true;
    s.messaggio = s.dettaglio;
    return aggiorna(s);
  },

  vista(s) {
    const n = s.finito ? 2 : s.fase;
    const comuni = s.comuni.map((c, i) => (i < n ? c : "??"));
    const stato = (i) => (i === 2 ? T("in gioco", "in play") : s.ritirate[i] === undefined ? T("in gioco", "in play") : s.ritirate[i] ? T("ritirata", "pulled back") : T("in gioco", "in play"));
    const st = [0, 1, 2].map(stato);
    const mie = { tipo: "carte", titolo: T("Le tue carte", "Your cards"), carte: [...s.giocatore] };
    if (n === 2) mie.nota = valuta5([...s.giocatore, ...s.comuni]).nome;
    else if (new Set(s.giocatore.map(rango)).size < 3) mie.nota = T("Coppia", "Pair");
    return {
      zone: [
        { tipo: "carte", titolo: T("Carte comuni", "Community cards"), carte: comuni },
        mie,
        { tipo: "testo", testo: T(`Puntate da ${s.puntata}: 1 ${st[0].it}, 2 ${st[1].it}, 3 ${st[2].it}`, `Bets of ${s.puntata}: 1 ${st[0].en}, 2 ${st[1].en}, 3 ${st[2].en}`) },
      ],
      messaggio: s.messaggio,
    };
  },

  esito(s) {
    if (!s.finito) throw new Error("La partita non è finita");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: s.dettaglio };
  },

  // strategia base classica
  // 3 carte: corre con mano che paga (coppia di 10 o meglio, tris), 3 a scala reale, 3 a scala colore consecutive
  //          (non 2-3-4 né A-2-3), 3 a scala colore con un buco e una carta alta (10+), con due buchi e due carte alte.
  // 4 carte: corre con mano che paga, 4 a colore, 4 a scala aperta, 4 a scala interna con 4 carte alte, 4 a scala colore.
  strategia(s) {
    if (s.finito) return null;
    const mie = [...s.giocatore, ...s.comuni.slice(0, s.fase)];
    const r = mie.map(rango);
    const cont = {};
    for (const x of r) cont[x] = (cont[x] || 0) + 1;
    const gruppi = Object.entries(cont).map(([k, n]) => [Number(k), n]);
    if (gruppi.some(([k, n]) => n >= 3 || (n === 2 && k >= 10))) return "corre";
    if (gruppi.filter(([, n]) => n === 2).length >= 2) return "corre";
    const colore = mie.every((c) => seme(c) === seme(mie[0]));
    const distinti = new Set(r).size === r.length;
    if (s.fase === 0) {
      if (!colore || !distinti) return "ritira";
      for (const w of finestre(r)) {
        const span = Math.max(...w) - Math.min(...w);
        if (span > 4) continue;
        const alte = w.filter((x) => x >= 10).length;
        if (Math.min(...w) >= 10) return "corre"; // 3 a scala reale
        const buchi = span - 2;
        if (buchi === 0 && Math.min(...w) >= 3) return "corre";
        if (buchi === 1 && alte >= 1) return "corre";
        if (buchi === 2 && alte >= 2) return "corre";
      }
      return "ritira";
    }
    if (colore) return "corre";
    if (!distinti) return "ritira";
    for (const w of finestre(r)) {
      const lo = Math.min(...w), hi = Math.max(...w);
      if (hi - lo === 3 && lo >= 2 && hi <= 13) return "corre"; // scala aperta
      if (hi - lo === 4 && w.every((x) => x >= 10)) return "corre";
    }
    return "ritira";
  },

  // letteratura: vantaggio del banco 3,51% di una puntata con strategia ottima; qui il puntato conta
  // sempre le tre puntate (quelle ritirate tornano in restituito): 1 - 0,0351/3 = 98,83%
  rtpTeorico: 0.9883,
  puntateProva: [[{ tipo: "puntata1", importo: 10 }, { tipo: "puntata2", importo: 10 }, { tipo: "puntata3", importo: 10 }]],
};

export default gioco;

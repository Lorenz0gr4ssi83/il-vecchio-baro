// Mississippi Stud - famiglia 3 (carte contro il banco, giochi tipo poker)
// Un mazzo da 52 carte. 2 carte proprie e 3 comuni scoperte una alla volta; a ogni strada si punta 1x, 2x, 3x o si lascia.
// Nessuna mano del banco: si paga secondo la tabella sulla mano finale di 5 carte.
import { mazzoMescolato, rango, seme } from "../carte.js?v=mxp4n2ul";
import { valuta5 } from "../valutatore.js?v=mxp4n2ul";

const T = (it, en) => ({ it, en });
const STRADE = [T("terza strada", "third street"), T("quarta strada", "fourth street"), T("quinta strada", "fifth street")];

function leggiPuntate(g, puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata: serve l'ante");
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
  return m;
}

const rangoCoppia = (v) => Math.floor(v.punteggio / 15 ** 4) % 15;

// moltiplicatore della vincita: -1 = perso, 0 = pari
function pagamento(v) {
  switch (v.categoria) {
    case 9: return 500;
    case 8: return 100;
    case 7: return 40;
    case 6: return 10;
    case 5: return 6;
    case 4: return 4;
    case 3: return 3;
    case 2: return 2;
    case 1: { const r = rangoCoppia(v); return r >= 11 ? 1 : r >= 6 ? 0 : -1; }
    default: return -1;
  }
}

function aggiorna(s) {
  s.coperte = s.finito ? [] : s.comuni.slice(s.strada);
  return s;
}

const punti = (r) => (r >= 11 ? 2 : r >= 6 ? 1 : 0);

const gioco = {
  id: "mississippi_stud",
  famiglia: "carte_banco",
  nome: T("Mississippi Stud", "Mississippi Stud"),
  regole: T(
    "Punti l'ante e ricevi 2 carte; poi si scoprono 3 carte comuni una alla volta. Prima di ogni carta comune puoi puntare 1, 2 o 3 volte l'ante, oppure lasciare perdendo tutto quello che hai già puntato. " +
      "Non si gioca contro il banco: alla fine tutte le puntate sono pagate con la tua mano di 5 carte. " +
      "Pagamenti: scala reale 500, scala colore 100, poker 40, full 10, colore 6, scala 4, tris 3, doppia coppia 2, coppia dai fanti in su 1; coppia dal 6 al 10 è pari, il resto perde.",
    "Place the ante and get 2 cards; then 3 community cards are turned one at a time. Before each community card you may bet 1, 2 or 3 times the ante, or fold losing everything already bet. " +
      "You do not play against the dealer: at the end all bets are paid on your 5-card hand. " +
      "Payouts: royal flush 500, straight flush 100, four of a kind 40, full house 10, flush 6, straight 4, three of a kind 3, two pair 2, pair of jacks or better 1; a pair of 6s to 10s pushes, everything else loses."
  ),
  min: 1,
  max: 150,
  scommesse: [{ id: "ante", nome: T("Ante", "Ante"), obbligatoria: true }],

  nuova(rng, puntate) {
    const m = leggiPuntate(gioco, puntate);
    const mazzo = mazzoMescolato(rng, 1);
    const s = {
      ante: m.ante, strada: 0, giocate: [],
      giocatore: mazzo.splice(0, 2), comuni: mazzo.splice(0, 3), mazzo,
      finito: false, puntato: m.ante, restituito: 0, dettaglio: null,
      messaggio: T("Terza strada: punta 1x, 2x, 3x o lascia.", "Third street: bet 1x, 2x, 3x or fold."),
    };
    return aggiorna(s);
  },

  azioni(s) {
    if (s.finito) return [];
    const a = s.ante;
    return [
      { id: "punta1x", nome: T("Punta 1x", "Bet 1x"), costo: a },
      { id: "punta2x", nome: T("Punta 2x", "Bet 2x"), costo: 2 * a },
      { id: "punta3x", nome: T("Punta 3x", "Bet 3x"), costo: 3 * a },
      { id: "lascia", nome: T("Lascia", "Fold"), costo: 0 },
    ];
  },

  agisci(stato, idAzione) {
    if (stato.finito) throw new Error("La partita è già finita");
    if (!["punta1x", "punta2x", "punta3x", "lascia"].includes(idAzione)) throw new Error(`Azione non ammessa: ${idAzione}`);
    const s = structuredClone(stato);
    if (idAzione === "lascia") {
      s.restituito = 0;
      s.dettaglio = T(`Hai lasciato: perdi ${s.puntato}.`, `You folded: you lose ${s.puntato}.`);
      s.finito = true;
      s.messaggio = s.dettaglio;
      return aggiorna(s);
    }
    const g = s.ante * Number(idAzione[5]);
    s.giocate.push(g);
    s.puntato += g;
    s.strada++;
    if (s.strada < 3) {
      s.messaggio = T(`${STRADE[s.strada].it[0].toUpperCase() + STRADE[s.strada].it.slice(1)}: punta 1x, 2x, 3x o lascia.`,
        `${STRADE[s.strada].en[0].toUpperCase() + STRADE[s.strada].en.slice(1)}: bet 1x, 2x, 3x or fold.`);
      return aggiorna(s);
    }
    const v = valuta5([...s.giocatore, ...s.comuni]);
    const k = pagamento(v);
    if (k < 0) {
      s.restituito = 0;
      s.dettaglio = T(`${v.nome.it}: non paga, perdi ${s.puntato}.`, `${v.nome.en}: no payout, you lose ${s.puntato}.`);
    } else if (k === 0) {
      s.restituito = s.puntato;
      s.dettaglio = T(`${v.nome.it} (dal 6 al 10): pari, ti tornano ${s.puntato}.`, `${v.nome.en} (6s to 10s): push, ${s.puntato} returned.`);
    } else {
      s.restituito = s.puntato * (1 + k);
      s.dettaglio = T(`${v.nome.it}: tutte le puntate pagano ${k} a 1.`, `${v.nome.en}: all bets pay ${k} to 1.`);
    }
    s.finito = true;
    s.messaggio = s.dettaglio;
    return aggiorna(s);
  },

  vista(s) {
    const n = s.finito ? 3 : s.strada;
    const comuni = s.comuni.map((c, i) => (i < n ? c : "??"));
    const mie = [...s.giocatore, ...s.comuni.slice(0, n)];
    const zone = [
      { tipo: "carte", titolo: T("Carte comuni", "Community cards"), carte: comuni },
      { tipo: "carte", titolo: T("Le tue carte", "Your cards"), carte: [...s.giocatore] },
      { tipo: "testo", testo: T(`Ante: ${s.ante} - Puntate: ${s.giocate.join(", ") || "nessuna"} - Totale: ${s.puntato}`, `Ante: ${s.ante} - Bets: ${s.giocate.join(", ") || "none"} - Total: ${s.puntato}`) },
    ];
    if (mie.length === 5) zone[1].nota = valuta5(mie).nome;
    return { zone, messaggio: s.messaggio };
  },

  esito(s) {
    if (!s.finito) throw new Error("La partita non è finita");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: s.dettaglio };
  },

  // strategia semplice a punti (J-A = 2 punti, 6-10 = 1 punto, 2-5 = 0)
  strategia(s) {
    if (s.finito) return null;
    const mie = [...s.giocatore, ...s.comuni.slice(0, s.strada)];
    const r = mie.map(rango);
    const cont = {};
    for (const x of r) cont[x] = (cont[x] || 0) + 1;
    const coppie = Object.entries(cont).filter(([, n]) => n >= 2).map(([x]) => Number(x));
    const tris = Object.values(cont).some((n) => n >= 3);
    const pt = r.reduce((t, x) => t + punti(x), 0);
    const semi = {};
    for (const c of mie) semi[seme(c)] = (semi[seme(c)] || 0) + 1;
    const maxSeme = Math.max(...Object.values(semi));
    const distinti = [...new Set(r)].sort((x, y) => x - y);
    const span = distinti[distinti.length - 1] - distinti[0];
    if (mie.length === 2) {
      if (coppie.length) return "punta3x";
      if (pt >= 2) return "punta1x";
      if (maxSeme === 2 && Math.min(...r) >= 5) return "punta1x";
      return "lascia";
    }
    const fatta = tris || coppie.length >= 2 || coppie.some((x) => x >= 6);
    if (mie.length === 3) {
      if (fatta) return "punta3x";
      if (maxSeme === 3 && distinti.length === 3 && span <= 2 && distinti[0] >= 4) return "punta3x";
      if (coppie.length) return "punta1x";
      if (maxSeme === 3) return "punta1x";
      if (distinti.length === 3 && span <= 2 && distinti[0] >= 4) return "punta1x";
      if (pt >= 3) return "punta1x";
      return "lascia";
    }
    if (fatta) return "punta3x";
    if (maxSeme === 4) return "punta3x";
    if (distinti.length === 4 && span === 3 && distinti[0] >= 5 && distinti[3] <= 13) return "punta3x";
    if (coppie.length) return "punta1x";
    if (distinti.length === 4 && span <= 4) return "punta1x";
    if (pt >= 4) return "punta1x";
    return "lascia";
  },

  // letteratura: vantaggio 4,91% dell'ante con strategia ottima (circa 1,4% del puntato totale);
  // valore calcolato con simulazione di 2.000.000 di partite con questa strategia
  rtpTeorico: 0.98,
  puntateProva: [[{ tipo: "ante", importo: 10 }]],
};

export default gioco;

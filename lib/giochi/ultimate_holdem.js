// Ultimate Texas Hold'em - famiglia 3 (carte contro il banco, giochi tipo poker)
// Un mazzo da 52 carte. Ante e Blind uguali, Trips facoltativa. Giocata: 4x o 3x prima del flop, 2x al flop, 1x al river.
import { mazzoMescolato, rango, seme } from "../carte.js?v=mxp4n2ul";
import { valuta5, migliore } from "../valutatore.js?v=mxp4n2ul";

const T = (it, en) => ({ it, en });
// Blind (se vinci): scala reale 500, scala colore 50, poker 10, full 3, colore 3/2, scala 1, sotto la scala pari
const PAGA_BLIND = [0, 0, 0, 0, 1, 1.5, 3, 10, 50, 500];
// Trips: tris 3, scala 4, colore 7, full 8, poker 30, scala colore 40, scala reale 50
const PAGA_TRIPS = [0, 0, 0, 3, 4, 7, 8, 30, 40, 50];

function leggiPuntate(g, puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata: servono ante e blind");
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
  if (m.ante !== m.blind) throw new Error("Ante e Blind devono essere uguali");
  return m;
}

const scoperteDi = (s) => (s.finito ? 5 : s.fase === "preflop" ? 0 : s.fase === "flop" ? 3 : 5);

function aggiorna(s) {
  s.coperte = s.finito ? [] : [...s.comuni.slice(scoperteDi(s)), ...s.banco];
  return s;
}

const MESSAGGI = {
  preflop: (a) => T(`Punta 4x (${4 * a}) o 3x (${3 * a}), oppure passa e guarda il flop.`, `Bet 4x (${4 * a}) or 3x (${3 * a}), or check and see the flop.`),
  flop: (a) => T(`Punta 2x (${2 * a}) oppure passa e guarda turn e river.`, `Bet 2x (${2 * a}) or check and see turn and river.`),
  river: (a) => T(`Punta 1x (${a}) oppure lascia.`, `Bet 1x (${a}) or fold.`),
};

function risolvi(s, giocata) {
  const a = s.ante;
  const vg = migliore([...s.giocatore, ...s.comuni]);
  let ret = 0;
  const it = [], en = [];
  if (giocata === 0) {
    it.push(`Hai lasciato: perdi ante e blind (${2 * a}).`); en.push(`You folded: you lose ante and blind (${2 * a}).`);
  } else {
    s.giocata = giocata;
    s.puntato += giocata;
    const vb = migliore([...s.banco, ...s.comuni]);
    const qualifica = vb.categoria >= 1;
    if (vg.punteggio > vb.punteggio) {
      const k = PAGA_BLIND[vg.categoria];
      ret += 2 * giocata + (qualifica ? 2 * a : a) + a + Math.floor(a * k);
      it.push(`Vinci con ${vg.nome.it} contro ${vb.nome.it}: giocata 1 a 1, ante ${qualifica ? "1 a 1" : "pari (banco non qualificato)"}, blind ${k ? k + " a 1" : "pari"}.`);
      en.push(`You win with ${vg.nome.en} against ${vb.nome.en}: play 1 to 1, ante ${qualifica ? "1 to 1" : "push (dealer does not qualify)"}, blind ${k ? k + " to 1" : "push"}.`);
    } else if (vg.punteggio === vb.punteggio) {
      ret += giocata + 2 * a;
      it.push(`Parità (${vg.nome.it}): tutto torna indietro.`); en.push(`Tie (${vg.nome.en}): everything is returned.`);
    } else {
      if (!qualifica) ret += a;
      it.push(`Il banco vince con ${vb.nome.it} contro ${vg.nome.it}${qualifica ? "" : "; l'ante torna (banco non qualificato)"}.`);
      en.push(`The dealer wins with ${vb.nome.en} against ${vg.nome.en}${qualifica ? "" : "; the ante is returned (dealer does not qualify)"}.`);
    }
  }
  if (s.trips) {
    const k = PAGA_TRIPS[vg.categoria];
    if (k) { ret += s.trips * (1 + k); it.push(`Trips vince ${k} a 1.`); en.push(`Trips wins ${k} to 1.`); }
    else { it.push("Trips persa."); en.push("Trips lost."); }
  }
  s.restituito = ret;
  s.dettaglio = T(it.join(" "), en.join(" "));
  s.finito = true;
  s.fase = "fine";
  s.messaggio = s.dettaglio;
}

const gioco = {
  id: "ultimate_holdem",
  famiglia: "carte_banco",
  nome: T("Ultimate Texas Hold'em", "Ultimate Texas Hold'em"),
  regole: T(
    "Punti Ante e Blind uguali (Trips facoltativa) e ricevi 2 carte; il banco ne riceve 2 coperte, poi escono 5 carte comuni. Puoi giocare una sola volta: 4 o 3 volte l'ante prima del flop, 2 volte dopo il flop, 1 volta dopo il river (o lasciare, perdendo ante e blind). " +
      "Vale la migliore mano di 5 tra le 7 carte. Se vinci la giocata paga 1 a 1, l'ante 1 a 1 (ma torna solo pari se il banco non ha almeno una coppia) e il blind paga: scala 1, colore 3 a 2, full 3, poker 10, scala colore 50, scala reale 500, sotto la scala è pari. " +
      "Se perdi perdi giocata e blind, e anche l'ante se il banco ha almeno una coppia; in parità tutto torna. " +
      "Trips paga sulla tua mano anche se lasci: tris 3, scala 4, colore 7, full 8, poker 30, scala colore 40, scala reale 50. Le vincite con decimali sono arrotondate per difetto.",
    "Place equal Ante and Blind (Trips optional) and get 2 cards; the dealer gets 2 face down, then 5 community cards are dealt. You may play only once: 4 or 3 times the ante before the flop, 2 times after the flop, 1 time after the river (or fold, losing ante and blind). " +
      "The best 5-card hand out of 7 counts. If you win, the play pays 1 to 1, the ante 1 to 1 (only a push if the dealer has less than a pair) and the blind pays: straight 1, flush 3 to 2, full house 3, four of a kind 10, straight flush 50, royal flush 500, below a straight it pushes. " +
      "If you lose you lose play and blind, and the ante too if the dealer has at least a pair; on a tie all is returned. " +
      "Trips pays on your hand even if you fold: three of a kind 3, straight 4, flush 7, full house 8, four of a kind 30, straight flush 40, royal flush 50. Wins with decimals are rounded down."
  ),
  min: 1,
  max: 125,
  scommesse: [
    { id: "ante", nome: T("Ante", "Ante"), obbligatoria: true },
    { id: "blind", nome: T("Blind (uguale all'ante)", "Blind (equal to ante)"), obbligatoria: true },
    { id: "trips", nome: T("Trips", "Trips") },
  ],

  nuova(rng, puntate) {
    const m = leggiPuntate(gioco, puntate);
    const mazzo = mazzoMescolato(rng, 1);
    const s = {
      ante: m.ante, blind: m.blind, trips: m.trips || 0, giocata: 0, fase: "preflop",
      giocatore: mazzo.splice(0, 2), banco: mazzo.splice(0, 2), comuni: mazzo.splice(0, 5), mazzo,
      finito: false, puntato: m.ante + m.blind + (m.trips || 0), restituito: 0, dettaglio: null,
      messaggio: MESSAGGI.preflop(m.ante),
    };
    return aggiorna(s);
  },

  azioni(s) {
    if (s.finito) return [];
    const a = s.ante;
    if (s.fase === "preflop") return [
      { id: "punta4x", nome: T("Punta 4x", "Bet 4x"), costo: 4 * a },
      { id: "punta3x", nome: T("Punta 3x", "Bet 3x"), costo: 3 * a },
      { id: "check", nome: T("Passa", "Check"), costo: 0 },
    ];
    if (s.fase === "flop") return [
      { id: "punta2x", nome: T("Punta 2x", "Bet 2x"), costo: 2 * a },
      { id: "check", nome: T("Passa", "Check"), costo: 0 },
    ];
    return [
      { id: "punta1x", nome: T("Punta 1x", "Bet 1x"), costo: a },
      { id: "lascia", nome: T("Lascia", "Fold"), costo: 0 },
    ];
  },

  agisci(stato, idAzione) {
    if (stato.finito) throw new Error("La partita è già finita");
    if (!gioco.azioni(stato).some((x) => x.id === idAzione)) throw new Error(`Azione non ammessa ora: ${idAzione}`);
    const s = structuredClone(stato);
    const a = s.ante;
    if (idAzione === "check") {
      s.fase = s.fase === "preflop" ? "flop" : "river";
      s.messaggio = MESSAGGI[s.fase](a);
    } else if (idAzione === "lascia") risolvi(s, 0);
    else risolvi(s, a * Number(idAzione[5]));
    return aggiorna(s);
  },

  vista(s) {
    const n = scoperteDi(s);
    const comuni = s.comuni.map((c, i) => (i < n ? c : "??"));
    const banco = { tipo: "carte", titolo: T("Banco", "Dealer"), carte: s.finito ? [...s.banco] : ["??", "??"] };
    if (s.finito) banco.nota = migliore([...s.banco, ...s.comuni]).nome;
    const mie = [...s.giocatore, ...s.comuni.slice(0, n)];
    const nota = mie.length >= 5 ? migliore(mie).nome : s.giocatore[0][0] === s.giocatore[1][0] ? T("Coppia", "Pair") : T("Carta alta", "High card");
    return {
      zone: [
        banco,
        { tipo: "carte", titolo: T("Carte comuni", "Community cards"), carte: comuni },
        { tipo: "carte", titolo: T("Le tue carte", "Your cards"), carte: [...s.giocatore], nota },
        { tipo: "testo", testo: T(`Ante: ${s.ante} - Blind: ${s.blind} - Giocata: ${s.giocata} - Trips: ${s.trips}`, `Ante: ${s.ante} - Blind: ${s.blind} - Play: ${s.giocata} - Trips: ${s.trips}`) },
      ],
      messaggio: s.messaggio,
    };
  },

  esito(s) {
    if (!s.finito) throw new Error("La partita non è finita");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: s.dettaglio };
  },

  // strategia semplice (Wizard of Odds, semplificata)
  strategia(s) {
    if (s.finito) return null;
    const mie = s.giocatore.map(rango).sort((x, y) => y - x);
    const [h, l] = mie;
    if (s.fase === "preflop") {
      const suited = seme(s.giocatore[0]) === seme(s.giocatore[1]);
      let si = false;
      if (h === l) si = h >= 3;
      else if (h === 14) si = true;
      else if (h === 13) si = suited || l >= 5;
      else if (h === 12) si = suited ? l >= 6 : l >= 8;
      else if (h === 11) si = suited ? l >= 8 : l >= 10;
      return si ? "punta4x" : "check";
    }
    if (s.fase === "flop") {
      const flop = s.comuni.slice(0, 3);
      const fr = flop.map(rango);
      const v = valuta5([...s.giocatore, ...flop]);
      const vb = new Set(fr).size; // 1 = tris sul tavolo, 2 = coppia sul tavolo
      if (v.categoria >= 2 && !(vb === 1 && v.categoria === 3)) return "punta2x";
      if (h === l && h >= 3) return "punta2x";
      if (mie.some((r) => fr.includes(r))) return "punta2x";
      // 4 carte a colore con una propria dal 10 in su di quel seme
      for (const c of s.giocatore) {
        const sm = seme(c);
        const n = [...s.giocatore, ...flop].filter((x) => seme(x) === sm).length;
        if (n >= 4 && rango(c) >= 10) return "punta2x";
      }
      return "check";
    }
    // river: punta se la tua mano è migliore di quella del solo tavolo grazie alle tue carte
    const vp = migliore([...s.giocatore, ...s.comuni]);
    const vt = migliore(s.comuni);
    if (vp.categoria > vt.categoria) return "punta1x";
    if (vp.punteggio > vt.punteggio && h >= 12) return "punta1x";
    return "lascia";
  },

  // letteratura: vantaggio 2,19% dell'ante con strategia ottima (circa 0,5% del puntato totale);
  // valore calcolato con simulazione di 2.000.000 di partite con questa strategia
  rtpTeorico: 0.99,
  puntateProva: [[{ tipo: "ante", importo: 10 }, { tipo: "blind", importo: 10 }]],
};

export default gioco;

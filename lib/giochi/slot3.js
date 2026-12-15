// Slot classica a 3 rulli e 1 linea di pagamento (la riga centrale).
// Nessuna decisione: nuova() gira i rulli e chiude subito la partita.
// rtpTeorico calcolato esattamente enumerando tutte le 20x20x20 fermate dei rulli.

const R1 = ["7", "CILIEGIA", "LIMONE", "BAR", "ARANCIA", "CAMPANA", "LIMONE", "PRUGNA", "CILIEGIA", "ARANCIA",
  "BAR", "LIMONE", "CAMPANA", "PRUGNA", "CILIEGIA", "ARANCIA", "LIMONE", "PRUGNA", "CAMPANA", "CILIEGIA"];
const R2 = ["7", "LIMONE", "CILIEGIA", "BAR", "PRUGNA", "ARANCIA", "CAMPANA", "LIMONE", "ARANCIA", "CILIEGIA",
  "BAR", "PRUGNA", "LIMONE", "CAMPANA", "ARANCIA", "PRUGNA", "LIMONE", "ARANCIA", "CAMPANA", "CILIEGIA"];
const R3 = ["7", "LIMONE", "ARANCIA", "BAR", "PRUGNA", "LIMONE", "CAMPANA", "ARANCIA", "PRUGNA", "LIMONE",
  "BAR", "ARANCIA", "CAMPANA", "PRUGNA", "LIMONE", "CILIEGIA", "ARANCIA", "PRUGNA", "CAMPANA", "LIMONE"];
const RULLI = [R1, R2, R3];

// tris sulla linea: moltiplicatore della puntata
const TRIS = { "7": 250, BAR: 60, CAMPANA: 25, PRUGNA: 16, ARANCIA: 14, LIMONE: 12, CILIEGIA: 10 };

const NOMI = {
  "7": { it: "Sette", en: "Seven" }, BAR: { it: "Bar", en: "Bar" }, CAMPANA: { it: "Campana", en: "Bell" },
  PRUGNA: { it: "Prugna", en: "Plum" }, ARANCIA: { it: "Arancia", en: "Orange" }, LIMONE: { it: "Limone", en: "Lemon" },
  CILIEGIA: { it: "Ciliegia", en: "Cherry" },
};

// moltiplicatore e descrizione per i tre simboli della linea
function pagamento(s) {
  if (s[0] === s[1] && s[1] === s[2]) {
    const n = NOMI[s[0]];
    return { molt: TRIS[s[0]], it: `Tris di ${n.it}`, en: `Three ${n.en}` };
  }
  if (s[0] === "CILIEGIA" && s[1] === "CILIEGIA") return { molt: 5, it: "Due ciliegie", en: "Two cherries" };
  if (s[0] === "CILIEGIA") return { molt: 2, it: "Una ciliegia sul primo rullo", en: "One cherry on the first reel" };
  return { molt: 0, it: "Nessuna combinazione", en: "No winning combination" };
}

function controlla(puntate, min, max) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Serve almeno una puntata");
  let tot = 0;
  for (const p of puntate) {
    if (!p || p.tipo !== "base") throw new Error("Tipo di puntata non valido: si punta solo sulla linea (base)");
    if (!Number.isInteger(p.importo) || p.importo < min || p.importo > max) throw new Error(`Importo non valido: da ${min} a ${max} crediti interi`);
    tot += p.importo;
  }
  return tot;
}

export default {
  id: "slot3",
  famiglia: "slot",
  nome: { it: "Slot classica a 3 rulli", en: "Classic 3-reel slot" },
  regole: {
    it: "Tre rulli e una sola linea, quella centrale. Paga per la puntata: tre 7 x250, tre BAR x60, tre campane x25, tre prugne x16, tre arance x14, tre limoni x12, tre ciliegie x10. Due ciliegie sui primi due rulli pagano x5, una ciliegia sul primo rullo x2. Le vincite sono comprensive della puntata.",
    en: "Three reels and a single payline, the middle one. Pays times the bet: three 7s x250, three BARs x60, three bells x25, three plums x16, three oranges x14, three lemons x12, three cherries x10. Two cherries on the first two reels pay x5, one cherry on the first reel x2. Payouts include the bet.",
  },
  min: 1, max: 500,
  scommesse: [{ id: "base", nome: { it: "Puntata", en: "Bet" }, obbligatoria: true }],
  rulli: RULLI,
  pagamento,

  nuova(rng, puntate) {
    const puntato = controlla(puntate, this.min, this.max);
    const fermate = RULLI.map((r) => rng.int(r.length));
    const righe = [-1, 0, 1].map((d) => RULLI.map((r, i) => r[(fermate[i] + d + r.length) % r.length]));
    const p = pagamento(righe[1]);
    return { finito: true, puntato, fermate, righe, molt: p.molt, combinazione: { it: p.it, en: p.en }, restituito: puntato * p.molt };
  },
  azioni() { return []; },
  agisci() { throw new Error("La slot non ha azioni: la partita è già finita"); },
  vista(s) {
    const vinto = s.restituito > 0;
    return {
      zone: [
        { tipo: "rulli", righe: s.righe },
        { tipo: "testo", testo: { it: `Linea centrale: ${s.combinazione.it}`, en: `Middle line: ${s.combinazione.en}` } },
      ],
      messaggio: vinto
        ? { it: `${s.combinazione.it}: vinci ${s.restituito} crediti`, en: `${s.combinazione.en}: you win ${s.restituito} credits` }
        : { it: "Nessuna vincita, riprova", en: "No win, try again" },
    };
  },
  esito(s) {
    return {
      puntato: s.puntato, restituito: s.restituito,
      dettaglio: s.restituito > 0
        ? { it: `${s.combinazione.it} (x${s.molt})`, en: `${s.combinazione.en} (x${s.molt})` }
        : { it: "Nessuna combinazione vincente", en: "No winning combination" },
    };
  },
  strategia() { return null; },
  rtpTeorico: 0.949125,      // esatto: somma dei pagamenti su 8000 fermate / 8000
  puntateProva: [[{ tipo: "base", importo: 10 }]],
};

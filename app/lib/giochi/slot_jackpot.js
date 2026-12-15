// Slot a 3 rulli con jackpot progressivo condiviso tra tutti i giocatori.
// Il server conserva il montepremi e lo passa in contesto.jackpot; esito() dice quanto aggiungere
// (contributoJackpot) e quanto è stato vinto (jackpotVinto, già compreso in restituito).
// rtpTeorico = ritorno del solo gioco base, SENZA il jackpot (calcolato esattamente su 32x32x32 fermate):
// il jackpot restituisce in più, nel lungo periodo, i contributi (10% delle puntate) più la base iniziale.

const JACKPOT_INIZIALE = 5000;

// costruisce un rullo di 32 posizioni alternando i simboli con le caselle vuote
function rullo(simboli) {
  const r = [];
  const vuoti = 32 - simboli.length;
  let v = 0;
  simboli.forEach((s, i) => {
    r.push(s);
    const fino = Math.round(((i + 1) * vuoti) / simboli.length);
    while (v < fino) { r.push("VUOTO"); v++; }
  });
  return r;
}
const C = "CILIEGIA", B = "BAR", K = "CAMPANA", J = "JACKPOT";
const RULLI = [
  rullo([J, C, B, K, "7", C, K, B, C, K, B, C, K, "7", C, K, B, K]),
  rullo([J, K, B, C, "7", K, B, C, K, B, "7", K, C, B, K, C, K]),
  rullo([J, B, K, "7", C, K, B, K, "7", B, K, C, K, B, K, "7"]),
];

const NOMI = { "7": { it: "Sette", en: "Seven" }, BAR: { it: "Bar", en: "Bar" }, CAMPANA: { it: "Campana", en: "Bell" }, CILIEGIA: { it: "Ciliegia", en: "Cherry" } };
const TRIS = { "7": 300, BAR: 75, CAMPANA: 25, CILIEGIA: 20 };

// moltiplicatore del gioco base; jackpot:true se escono tre JACKPOT
function pagamento(s) {
  if (s.every((x) => x === J)) return { molt: 0, jackpot: true, it: "JACKPOT!", en: "JACKPOT!" };
  if (s[0] === s[1] && s[1] === s[2] && TRIS[s[0]]) {
    const n = NOMI[s[0]];
    return { molt: TRIS[s[0]], it: `Tris di ${n.it}`, en: `Three ${n.en}` };
  }
  if (s.every((x) => x === "7" || x === B)) return { molt: 8, it: "Tre simboli tra 7 e BAR", en: "Any three 7s or BARs" };
  if (s[0] === C && s[1] === C) return { molt: 5, it: "Due ciliegie", en: "Two cherries" };
  if (s[0] === C) return { molt: 2, it: "Una ciliegia sul primo rullo", en: "One cherry on the first reel" };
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
  id: "slot_jackpot",
  famiglia: "slot",
  nome: { it: "Slot Jackpot progressivo", en: "Progressive Jackpot slot" },
  regole: {
    it: "Tre rulli e una linea centrale. Tre JACKPOT vincono tutto il montepremi progressivo, che cresce con il 10% di ogni puntata (arrotondato per difetto) e riparte da 5000. Paga per la puntata: tre 7 x300, tre BAR x75, tre campane x25, tre ciliegie x20, tre simboli misti tra 7 e BAR x8, due ciliegie sui primi rulli x5, una ciliegia sul primo rullo x2. Vincite comprensive della puntata.",
    en: "Three reels and a middle payline. Three JACKPOT symbols win the whole progressive jackpot, which grows by 10% of every bet (rounded down) and restarts from 5000. Pays times the bet: three 7s x300, three BARs x75, three bells x25, three cherries x20, any mix of three 7s and BARs x8, two cherries on the first reels x5, one cherry on the first reel x2. Payouts include the bet.",
  },
  min: 10, max: 100,
  jackpotIniziale: JACKPOT_INIZIALE,
  scommesse: [{ id: "base", nome: { it: "Puntata", en: "Bet" }, obbligatoria: true }],
  rulli: RULLI,
  pagamento,

  nuova(rng, puntate, contesto = {}) {
    const puntato = controlla(puntate, this.min, this.max);
    const jackpot = Math.max(JACKPOT_INIZIALE, Math.floor(Number(contesto && contesto.jackpot) || 0));
    const fermate = RULLI.map((r) => rng.int(r.length));
    const righe = [-1, 0, 1].map((d) => RULLI.map((r, i) => r[(fermate[i] + d + r.length) % r.length]));
    const p = pagamento(righe[1]);
    const jackpotVinto = p.jackpot ? jackpot : 0;
    return {
      finito: true, puntato, jackpot, fermate, righe, molt: p.molt, combinazione: { it: p.it, en: p.en },
      jackpotVinto, contributoJackpot: Math.floor(puntato / 10),
      restituito: puntato * p.molt + jackpotVinto,
    };
  },
  azioni() { return []; },
  agisci() { throw new Error("La slot non ha azioni: la partita è già finita"); },
  vista(s) {
    return {
      zone: [
        { tipo: "testo", testo: { it: `Jackpot: ${s.jackpot} crediti`, en: `Jackpot: ${s.jackpot} credits` } },
        { tipo: "rulli", righe: s.righe },
        { tipo: "testo", testo: { it: `Linea centrale: ${s.combinazione.it}`, en: `Middle line: ${s.combinazione.en}` } },
      ],
      messaggio: s.jackpotVinto
        ? { it: `JACKPOT! Vinci ${s.restituito} crediti`, en: `JACKPOT! You win ${s.restituito} credits` }
        : s.restituito > 0
          ? { it: `${s.combinazione.it}: vinci ${s.restituito} crediti`, en: `${s.combinazione.en}: you win ${s.restituito} credits` }
          : { it: "Nessuna vincita, riprova", en: "No win, try again" },
    };
  },
  esito(s) {
    return {
      puntato: s.puntato, restituito: s.restituito,
      contributoJackpot: s.contributoJackpot, jackpotVinto: s.jackpotVinto,
      dettaglio: s.jackpotVinto
        ? { it: `Jackpot vinto: ${s.jackpotVinto} crediti`, en: `Jackpot won: ${s.jackpotVinto} credits` }
        : s.restituito > 0
          ? { it: `${s.combinazione.it} (x${s.molt})`, en: `${s.combinazione.en} (x${s.molt})` }
          : { it: "Nessuna combinazione vincente", en: "No winning combination" },
    };
  },
  strategia() { return null; },
  rtpTeorico: 0.853516,      // esatto (27968/32768), solo gioco base: il jackpot è escluso
  puntateProva: [[{ tipo: "base", importo: 10 }]],
};

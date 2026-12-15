// Chuck-a-luck (gabbia dei dadi): tre dadi nella gabbia, si punta su un numero da 1 a 6.
const t = (it, en) => ({ it, en });

const SCOMMESSE = [
  { id: "numero", nome: t("Numero", "Number"), numero: { min: 1, max: 6 } },
  { id: "alto", nome: t("Alto (totale 11 o più)", "High (total 11 or more)") },
  { id: "basso", nome: t("Basso (totale 10 o meno)", "Low (total 10 or less)") },
  { id: "tripla_qualsiasi", nome: t("Tripla qualsiasi", "Any triple") },
];
const NOMI = Object.fromEntries(SCOMMESSE.map((s) => [s.id, s.nome]));

function controlla(puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata");
  return puntate.map((p) => {
    if (!p || !NOMI[p.tipo]) throw new Error("Tipo di puntata sconosciuto: " + (p && p.tipo));
    if (!Number.isInteger(p.importo) || p.importo < 1 || p.importo > 500) throw new Error("Importo non valido (da 1 a 500)");
    const q = { tipo: p.tipo, importo: p.importo };
    if (p.tipo === "numero") {
      // solo interi veri o stringhe di sole cifre senza zeri iniziali
      const v = p.valore;
      const n = typeof v === "number" ? v : typeof v === "string" && /^(0|[1-9]\d*)$/.test(v) ? Number(v) : NaN;
      if (!Number.isInteger(n) || n < 1 || n > 6) throw new Error("Numero non valido: " + JSON.stringify(v) + " (da 1 a 6)");
      q.valore = n;
    }
    return q;
  });
}

// vincita (puntata compresa)
function reso(p, d) {
  const somma = d[0] + d[1] + d[2];
  const tripla = d[0] === d[1] && d[1] === d[2];
  const vince = (q) => p.importo * (q + 1);
  switch (p.tipo) {
    case "numero": { const c = d.filter((v) => v === p.valore).length; return c ? vince(c) : 0; }
    case "alto": return !tripla && somma >= 11 ? vince(1) : 0;
    case "basso": return !tripla && somma <= 10 ? vince(1) : 0;
    case "tripla_qualsiasi": return tripla ? vince(30) : 0;
  }
  return 0;
}

const descrivi = (p, g) => NOMI[p.tipo][g] + (p.valore === undefined ? "" : " " + p.valore);

export default {
  id: "chuckaluck",
  famiglia: "dadi",
  nome: t("Chuck-a-luck (gabbia dei dadi)", "Chuck-a-luck (birdcage)"),
  regole: t(
    "Si gira la gabbia con tre dadi. Punta su un numero da 1 a 6: se esce su un dado vinci 1 a 1, su due dadi 2 a 1, su tre dadi 3 a 1. Alto (11 o più) e Basso (10 o meno) pagano 1 a 1 ma perdono con una tripla; tripla qualsiasi paga 30 a 1.",
    "The cage with three dice is spun. Bet on a number from 1 to 6: if it shows on one die you win 1 to 1, on two dice 2 to 1, on three dice 3 to 1. High (11 or more) and Low (10 or less) pay 1 to 1 but lose on any triple; any triple pays 30 to 1.",
  ),
  min: 1,
  max: 500,
  scommesse: SCOMMESSE,

  nuova(rng, puntate) {
    const lista = controlla(puntate);
    const dadi = [rng.int(6) + 1, rng.int(6) + 1, rng.int(6) + 1];
    const giocate = lista.map((p) => ({ ...p, reso: reso(p, dadi) }));
    return {
      dadi,
      puntate: giocate,
      puntato: giocate.reduce((s, p) => s + p.importo, 0),
      restituito: giocate.reduce((s, p) => s + p.reso, 0),
      finito: true,
    };
  },
  azioni() { return []; },
  agisci() { throw new Error("Nel Chuck-a-luck non ci sono azioni: la partita è già finita"); },
  vista(stato) {
    const righe = (g) => stato.puntate.map((p) => `${descrivi(p, g)}: ${p.importo} → ${p.reso}`).join("; ");
    const d = stato.dadi.join(", ");
    return {
      zone: [
        { tipo: "dadi", titolo: t("Gabbia", "Birdcage"), valori: stato.dadi },
        { tipo: "testo", testo: t("Puntate: " + righe("it"), "Bets: " + righe("en")) },
      ],
      messaggio: t(`Escono ${d}: restituiti ${stato.restituito} crediti su ${stato.puntato}.`,
                   `Dice show ${d}: ${stato.restituito} credits returned out of ${stato.puntato}.`),
    };
  },
  esito(stato) {
    const d = stato.dadi.join("-");
    return { puntato: stato.puntato, restituito: stato.restituito, dettaglio: t(`Dadi ${d}.`, `Dice ${d}.`) };
  },
  strategia() { return null; }, // nessuna decisione da prendere
  rtpTeorico: 199 / 216, // puntata su un numero: (75*2 + 15*3 + 1*4) / 216 = 92,13%
  puntateProva: [[{ tipo: "numero", importo: 10, valore: 4 }]],
};

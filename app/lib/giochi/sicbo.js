// Sic Bo: tre dadi, si punta sul totale o sulle facce che usciranno.
const t = (it, en) => ({ it, en });
const PAGA_TOTALE = { 4: 60, 5: 30, 6: 17, 7: 12, 8: 8, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 12, 15: 17, 16: 30, 17: 60 };

const SCOMMESSE = [
  { id: "piccolo", nome: t("Piccolo (totale 4-10)", "Small (total 4-10)") },
  { id: "grande", nome: t("Grande (totale 11-17)", "Big (total 11-17)") },
  { id: "totale", nome: t("Totale dei tre dadi", "Three dice total"), numero: { min: 4, max: 17 } },
  { id: "singolo", nome: t("Numero singolo", "Single number"), numero: { min: 1, max: 6 } },
  { id: "coppia", nome: t("Combinazione di due numeri", "Two-dice combination"), numeri: { min: 1, max: 6, quanti: { min: 2, max: 2 } } },
  { id: "doppia", nome: t("Doppia specifica", "Specific double"), numero: { min: 1, max: 6 } },
  { id: "tripla", nome: t("Tripla specifica", "Specific triple"), numero: { min: 1, max: 6 } },
  { id: "tripla_qualsiasi", nome: t("Tripla qualsiasi", "Any triple") },
];
const NOMI = Object.fromEntries(SCOMMESSE.map((s) => [s.id, s.nome]));

// solo interi veri o stringhe di sole cifre senza zeri iniziali
function intero(v, min, max, cosa) {
  const n = typeof v === "number" ? v : typeof v === "string" && /^(0|[1-9]\d*)$/.test(v) ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${cosa} non valido: ${JSON.stringify(v)} (da ${min} a ${max})`);
  return n;
}

function controlla(puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata");
  return puntate.map((p) => {
    if (!p || !NOMI[p.tipo]) throw new Error("Tipo di puntata sconosciuto: " + (p && p.tipo));
    if (!Number.isInteger(p.importo) || p.importo < 1 || p.importo > 500) throw new Error("Importo non valido (da 1 a 500)");
    const q = { tipo: p.tipo, importo: p.importo };
    if (p.tipo === "totale") q.valore = intero(p.valore, 4, 17, "Totale");
    else if (["singolo", "doppia", "tripla"].includes(p.tipo)) q.valore = intero(p.valore, 1, 6, "Numero");
    else if (p.tipo === "coppia") {
      if (!Array.isArray(p.valore) || p.valore.length !== 2) throw new Error("Servono 2 numeri diversi da 1 a 6");
      q.valore = p.valore.map((v) => intero(v, 1, 6, "Numero")).sort((a, b) => a - b);
      if (q.valore[0] === q.valore[1]) throw new Error("I due numeri della combinazione devono essere diversi");
    }
    return q;
  });
}

// vincita (puntata compresa)
function reso(p, d) {
  const somma = d[0] + d[1] + d[2];
  const tripla = d[0] === d[1] && d[1] === d[2];
  const conta = (x) => d.filter((v) => v === x).length;
  const vince = (q) => p.importo * (q + 1);
  switch (p.tipo) {
    case "piccolo": return !tripla && somma <= 10 ? vince(1) : 0;
    case "grande": return !tripla && somma >= 11 ? vince(1) : 0;
    case "totale": return somma === p.valore ? vince(PAGA_TOTALE[somma]) : 0;
    case "singolo": { const c = conta(p.valore); return c ? vince(c) : 0; }
    case "coppia": return conta(p.valore[0]) && conta(p.valore[1]) ? vince(5) : 0;
    case "doppia": return conta(p.valore) >= 2 ? vince(10) : 0;
    case "tripla": return conta(p.valore) === 3 ? vince(180) : 0;
    case "tripla_qualsiasi": return tripla ? vince(30) : 0;
  }
  return 0;
}

const descrivi = (p, g) => NOMI[p.tipo][g] + (p.valore === undefined ? "" : " " + [].concat(p.valore).join("-"));

export default {
  id: "sicbo",
  famiglia: "dadi",
  nome: t("Sic Bo", "Sic Bo"),
  regole: t(
    "Si lanciano tre dadi. Piccolo (4-10) e Grande (11-17) pagano 1 a 1 ma perdono con una tripla. Numero singolo: 1, 2 o 3 a 1 se esce su uno, due o tre dadi; combinazione di due numeri 5 a 1; doppia specifica 10 a 1; tripla specifica 180 a 1; tripla qualsiasi 30 a 1. Totale: 4 o 17 60 a 1, 5 o 16 30 a 1, 6 o 15 17 a 1, 7 o 14 12 a 1, 8 o 13 8 a 1, da 9 a 12 6 a 1.",
    "Three dice are rolled. Small (4-10) and Big (11-17) pay 1 to 1 but lose on any triple. Single number: 1, 2 or 3 to 1 if it shows on one, two or three dice; two-dice combination 5 to 1; specific double 10 to 1; specific triple 180 to 1; any triple 30 to 1. Total: 4 or 17 60 to 1, 5 or 16 30 to 1, 6 or 15 17 to 1, 7 or 14 12 to 1, 8 or 13 8 to 1, 9 to 12 6 to 1.",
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
  agisci() { throw new Error("Nel Sic Bo non ci sono azioni: la partita è già finita"); },
  vista(stato) {
    const somma = stato.dadi.reduce((a, b) => a + b, 0);
    const righe = (g) => stato.puntate.map((p) => `${descrivi(p, g)}: ${p.importo} → ${p.reso}`).join("; ");
    return {
      zone: [
        { tipo: "dadi", titolo: t("Dadi", "Dice"), valori: stato.dadi },
        { tipo: "testo", testo: t("Puntate: " + righe("it"), "Bets: " + righe("en")) },
      ],
      messaggio: t(`Totale ${somma}: restituiti ${stato.restituito} crediti su ${stato.puntato}.`,
                   `Total ${somma}: ${stato.restituito} credits returned out of ${stato.puntato}.`),
    };
  },
  esito(stato) {
    const d = stato.dadi.join("-");
    return {
      puntato: stato.puntato,
      restituito: stato.restituito,
      dettaglio: t(`Dadi ${d}, totale ${stato.dadi.reduce((a, b) => a + b, 0)}.`, `Dice ${d}, total ${stato.dadi.reduce((a, b) => a + b, 0)}.`),
    };
  },
  strategia() { return null; }, // nessuna decisione da prendere
  rtpTeorico: 105 / 108, // Piccolo/Grande: vince 105 combinazioni su 216 -> 210/216 = 97,22%
  puntateProva: [[{ tipo: "piccolo", importo: 10 }]],
};

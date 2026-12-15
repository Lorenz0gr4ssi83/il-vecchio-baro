// Big Six (ruota della fortuna): 54 settori, si punta sul simbolo che si fermerà sotto la lancetta.
const t = (it, en) => ({ it, en });

// simbolo, quanti settori, pagamento (x a 1)
const SIMBOLI = [
  { id: "1", quanti: 24, paga: 1, nome: t("1", "1") },
  { id: "2", quanti: 15, paga: 2, nome: t("2", "2") },
  { id: "5", quanti: 7, paga: 5, nome: t("5", "5") },
  { id: "10", quanti: 4, paga: 10, nome: t("10", "10") },
  { id: "20", quanti: 2, paga: 20, nome: t("20", "20") },
  { id: "JOKER", quanti: 1, paga: 40, nome: t("Jolly", "Joker") },
  { id: "LOGO", quanti: 1, paga: 40, nome: t("Logo del casinò", "Casino logo") },
];
const PAGA = Object.fromEntries(SIMBOLI.map((s) => [s.id, s.paga]));
const NOME = Object.fromEntries(SIMBOLI.map((s) => [s.id, s.nome]));

// disposizione fissa dei 54 settori: i simboli rari sono sparsi in modo uniforme sulla ruota
export const SETTORI = (() => {
  const r = new Array(54).fill(null);
  for (const s of [...SIMBOLI].reverse()) {
    for (let i = 0; i < s.quanti; i++) {
      let pos = Math.floor(((i + 0.5) * 54) / s.quanti + s.quanti) % 54;
      while (r[pos] !== null) pos = (pos + 1) % 54;
      r[pos] = s.id;
    }
  }
  return r;
})();

export default {
  id: "bigsix",
  famiglia: "ruote",
  nome: t("Big Six (ruota della fortuna)", "Big Six (wheel of fortune)"),
  regole: t(
    "La ruota ha 54 settori: 24 da 1, 15 da 2, 7 da 5, 4 da 10, 2 da 20, un Jolly e un Logo. Punta su un simbolo: se la ruota si ferma lì vinci il suo valore a 1 (1 a 1, 2 a 1, 5 a 1, 10 a 1, 20 a 1); Jolly e Logo pagano 40 a 1.",
    "The wheel has 54 sectors: 24 of 1, 15 of 2, 7 of 5, 4 of 10, 2 of 20, one Joker and one Logo. Bet on a symbol: if the wheel stops there you win its value to 1 (1 to 1, 2 to 1, 5 to 1, 10 to 1, 20 to 1); Joker and Logo pay 40 to 1.",
  ),
  min: 1,
  max: 500,
  scommesse: [
    { id: "simbolo", nome: t("Simbolo", "Symbol"), scelte: SIMBOLI.map((s) => ({ id: s.id, nome: s.nome })) },
  ],

  nuova(rng, puntate) {
    if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata");
    const lista = puntate.map((p) => {
      if (!p || p.tipo !== "simbolo") throw new Error("Tipo di puntata sconosciuto: " + (p && p.tipo));
      if (!Number.isInteger(p.importo) || p.importo < 1 || p.importo > 500) throw new Error("Importo non valido (da 1 a 500)");
      const v = String(p.valore);
      if (!(v in PAGA)) throw new Error("Simbolo non valido: " + p.valore);
      return { tipo: "simbolo", importo: p.importo, valore: v };
    });
    const settore = rng.int(54);
    const uscito = SETTORI[settore];
    const giocate = lista.map((p) => ({ ...p, reso: p.valore === uscito ? p.importo * (PAGA[uscito] + 1) : 0 }));
    return {
      settore,
      uscito,
      puntate: giocate,
      puntato: giocate.reduce((s, p) => s + p.importo, 0),
      restituito: giocate.reduce((s, p) => s + p.reso, 0),
      finito: true,
    };
  },
  azioni() { return []; },
  agisci() { throw new Error("Nella Big Six non ci sono azioni: la partita è già finita"); },
  vista(stato) {
    const righe = (g) => stato.puntate.map((p) => `${NOME[p.valore][g]}: ${p.importo} → ${p.reso}`).join("; ");
    const u = NOME[stato.uscito];
    return {
      zone: [
        { tipo: "ruota", modello: "bigsix", risultato: stato.uscito },
        { tipo: "testo", testo: t("Puntate: " + righe("it"), "Bets: " + righe("en")) },
      ],
      messaggio: t(`La ruota si ferma su ${u.it}: restituiti ${stato.restituito} crediti su ${stato.puntato}.`,
                   `The wheel stops on ${u.en}: ${stato.restituito} credits returned out of ${stato.puntato}.`),
    };
  },
  esito(stato) {
    const u = NOME[stato.uscito];
    return {
      puntato: stato.puntato,
      restituito: stato.restituito,
      dettaglio: t(`Uscito ${u.it} (settore ${stato.settore + 1} di 54).`, `${u.en} came up (sector ${stato.settore + 1} of 54).`),
    };
  },
  strategia() { return null; }, // nessuna decisione da prendere
  rtpTeorico: 48 / 54, // puntata sull'1: 24 settori su 54 pagano 1 a 1 (la scommessa migliore)
  puntateProva: [[{ tipo: "simbolo", importo: 10, valore: "1" }]],
};

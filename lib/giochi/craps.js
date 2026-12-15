// Craps: due dadi. Linea Passa / Non passa con il "punto", più alcune puntate a un solo lancio.
const t = (it, en) => ({ it, en });

const SCOMMESSE = [
  { id: "passa", nome: t("Linea Passa", "Pass line") },
  { id: "non_passa", nome: t("Non passa", "Don't pass") },
  { id: "campo", nome: t("Campo (un lancio)", "Field (one roll)") },
  { id: "sette", nome: t("Sette qualsiasi (un lancio)", "Any seven (one roll)") },
  { id: "craps", nome: t("Craps qualsiasi: 2, 3, 12 (un lancio)", "Any craps: 2, 3, 12 (one roll)") },
  { id: "undici", nome: t("Undici (un lancio)", "Eleven (one roll)") },
];
const NOMI = Object.fromEntries(SCOMMESSE.map((s) => [s.id, s.nome]));
const LINEA = new Set(["passa", "non_passa"]);
// quota (odds) dietro la Linea Passa: pagamento esatto secondo il punto [vinci, su]
const QUOTA = { 4: [2, 1], 10: [2, 1], 5: [3, 2], 9: [3, 2], 6: [6, 5], 8: [6, 5] };

const clona = (x) => JSON.parse(JSON.stringify(x));
const somma = (s) => s.puntate.reduce((a, p) => a + p.importo, 0) + s.quota;

function controlla(puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata");
  return puntate.map((p) => {
    if (!p || !NOMI[p.tipo]) throw new Error("Tipo di puntata sconosciuto: " + (p && p.tipo));
    if (!Number.isInteger(p.importo) || p.importo < 1 || p.importo > 500) throw new Error("Importo non valido (da 1 a 500)");
    return { tipo: p.tipo, importo: p.importo, reso: null };
  });
}

// applica un lancio allo stato (che viene modificato)
function lancio(s, rng) {
  const d = [rng.int(6) + 1, rng.int(6) + 1];
  const n = d[0] + d[1];
  s.dadi = d;
  s.lanci.push(d);
  const primo = s.punto === null;
  for (const p of s.puntate) {
    if (p.reso !== null) continue;
    const vinci = (q) => (p.reso = p.importo * (q + 1));
    const perdi = () => (p.reso = 0);
    switch (p.tipo) {
      case "campo":
        if (n === 2) vinci(2); else if (n === 12) vinci(3); else if ([3, 4, 9, 10, 11].includes(n)) vinci(1); else perdi();
        break;
      case "sette": n === 7 ? vinci(4) : perdi(); break;
      case "craps": [2, 3, 12].includes(n) ? vinci(7) : perdi(); break;
      case "undici": n === 11 ? vinci(15) : perdi(); break;
      case "passa":
        if (primo) { if (n === 7 || n === 11) vinci(1); else if ([2, 3, 12].includes(n)) perdi(); }
        else if (n === s.punto) vinci(1); else if (n === 7) perdi();
        break;
      case "non_passa":
        if (primo) { if (n === 2 || n === 3) vinci(1); else if (n === 12) p.reso = p.importo; else if (n === 7 || n === 11) perdi(); }
        else if (n === 7) vinci(1); else if (n === s.punto) perdi();
        break;
    }
  }
  // la quota segue la Linea Passa
  if (s.quota && s.punto !== null && (n === 7 || n === s.punto)) {
    const [a, b] = QUOTA[s.punto];
    s.resoQuota = n === s.punto ? s.quota + Math.floor((s.quota * a) / b) : 0;
  }
  if (primo && [4, 5, 6, 8, 9, 10].includes(n) && s.puntate.some((p) => p.reso === null)) s.punto = n;
  s.finito = s.puntate.every((p) => p.reso !== null);
  if (s.finito) {
    s.puntato = somma(s);
    s.restituito = s.puntate.reduce((a, p) => a + p.reso, 0) + (s.resoQuota || 0);
  }
  return s;
}

const importoPassa = (s) => s.puntate.filter((p) => p.tipo === "passa" && p.reso === null).reduce((a, p) => a + p.importo, 0);

export default {
  id: "craps",
  famiglia: "dadi",
  nome: t("Craps", "Craps"),
  regole: t(
    "Si lanciano due dadi. Linea Passa: al primo lancio 7 o 11 vince 1 a 1, 2, 3 o 12 perde; con 4, 5, 6, 8, 9 o 10 quello diventa il punto e si rilancia finché esce il punto (vinci) o il 7 (perdi). Non passa è il contrario (il 12 al primo lancio è pari). Con il punto puoi aggiungere una quota pari alla Linea Passa, pagata al giusto: 2 a 1 su 4 e 10, 3 a 2 su 5 e 9, 6 a 5 su 6 e 8 (arrotondata per difetto). Un solo lancio: Campo (3, 4, 9, 10, 11 1 a 1; 2 2 a 1; 12 3 a 1), Sette 4 a 1, Craps qualsiasi 7 a 1, Undici 15 a 1.",
    "Two dice are rolled. Pass line: on the come-out 7 or 11 wins 1 to 1, 2, 3 or 12 loses; 4, 5, 6, 8, 9 or 10 becomes the point and you roll until the point (win) or a 7 (lose). Don't pass is the opposite (12 on the come-out is a push). Once a point is set you may add odds equal to the pass bet, paid at true odds: 2 to 1 on 4 and 10, 3 to 2 on 5 and 9, 6 to 5 on 6 and 8 (rounded down). One roll: Field (3, 4, 9, 10, 11 1 to 1; 2 2 to 1; 12 3 to 1), Any seven 4 to 1, Any craps 7 to 1, Eleven 15 to 1.",
  ),
  min: 1,
  max: 500,
  scommesse: SCOMMESSE,

  nuova(rng, puntate) {
    const s = { puntate: controlla(puntate), punto: null, dadi: null, lanci: [], quota: 0, quotaPresa: false, resoQuota: 0, finito: false };
    return lancio(s, rng);
  },
  azioni(stato) {
    if (stato.finito) return [];
    const a = [{ id: "lancia", nome: t("Lancia i dadi", "Roll the dice"), costo: 0 }];
    const q = importoPassa(stato);
    if (q > 0 && !stato.quotaPresa) a.push({ id: "quota", nome: t(`Aggiungi la quota (${q})`, `Take odds (${q})`), costo: q });
    return a;
  },
  agisci(stato, idAzione, rng) {
    if (stato.finito) throw new Error("La partita è finita");
    const s = clona(stato);
    if (idAzione === "lancia") return lancio(s, rng);
    if (idAzione === "quota") {
      const q = importoPassa(s);
      if (!q || s.quotaPresa) throw new Error("La quota si può prendere una volta sola, con una Linea Passa e il punto stabilito");
      s.quota = q;
      s.quotaPresa = true;
      return s;
    }
    throw new Error("Azione non ammessa: " + idAzione);
  },
  vista(stato) {
    const righe = (g) => stato.puntate.map((p) => `${NOMI[p.tipo][g]}: ${p.importo} → ${p.reso === null ? (g === "it" ? "in gioco" : "in play") : p.reso}`).join("; ")
      + (stato.quota ? `; ${g === "it" ? "Quota" : "Odds"}: ${stato.quota} → ${stato.finito ? stato.resoQuota : g === "it" ? "in gioco" : "in play"}` : "");
    const n = stato.dadi[0] + stato.dadi[1];
    const punto = stato.punto === null ? t("nessun punto", "no point") : t(`punto ${stato.punto}`, `point ${stato.punto}`);
    const storia = stato.lanci.map((d) => d[0] + d[1]).join(", ");
    return {
      zone: [
        { tipo: "dadi", titolo: t("Dadi", "Dice"), valori: stato.dadi },
        { tipo: "testo", testo: t(`Lanci: ${storia} (${punto.it})`, `Rolls: ${storia} (${punto.en})`) },
        { tipo: "testo", testo: t("Puntate: " + righe("it"), "Bets: " + righe("en")) },
      ],
      messaggio: stato.finito
        ? t(`Uscito ${n}: restituiti ${stato.restituito} crediti su ${stato.puntato}.`, `Rolled ${n}: ${stato.restituito} credits returned out of ${stato.puntato}.`)
        : t(`Uscito ${n}: il punto è ${stato.punto}, rilancia.`, `Rolled ${n}: the point is ${stato.punto}, roll again.`),
    };
  },
  esito(stato) {
    const k = stato.lanci.length;
    return {
      puntato: stato.puntato,
      restituito: stato.restituito,
      dettaglio: t(`${k} lanci, ultimo ${stato.dadi.join("-")}${stato.punto ? ", punto " + stato.punto : ""}.`,
                   `${k} rolls, last ${stato.dadi.join("-")}${stato.punto ? ", point " + stato.punto : ""}.`),
    };
  },
  // strategia buona: prendere sempre la quota (senza vantaggio per il banco), poi lanciare
  strategia(stato) {
    if (stato.finito) return null;
    return importoPassa(stato) > 0 && !stato.quotaPresa ? "quota" : "lancia";
  },
  // Linea Passa con quota 1x: perdita media 7/495 della puntata su una puntata media di 1 + 2/3 -> 99,15%
  rtpTeorico: 1 - 7 / 495 / (5 / 3),
  puntateProva: [[{ tipo: "passa", importo: 10 }]],
};

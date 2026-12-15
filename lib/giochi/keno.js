// Keno: 80 numeri, il banco ne estrae 20. Il giocatore sceglie da 1 a 10 numeri per ogni schedina.
// Ogni puntata "base" è una schedina con i suoi numeri (valore = lista); senza numeri si gioca una scelta casuale di 5.
// rtpTeorico calcolato esattamente con la distribuzione ipergeometrica (vedi rtpSchedina).

// PAGA[n][k] = volte la puntata con n numeri scelti e k indovinati (comprende la puntata)
const PAGA = {
  1: { 1: 3.7 },
  2: { 1: 1, 2: 9 },
  3: { 2: 2.5, 3: 25 },
  4: { 2: 1, 3: 5, 4: 80 },
  5: { 3: 3, 4: 15, 5: 500 },
  6: { 3: 1, 4: 6, 5: 80, 6: 1500 },
  7: { 3: 1, 4: 3, 5: 20, 6: 300, 7: 4000 },
  8: { 4: 2, 5: 12, 6: 100, 7: 1500, 8: 10000 },
  9: { 4: 1, 5: 5, 6: 40, 7: 300, 8: 4000, 9: 10000 },
  10: { 0: 2, 5: 2, 6: 20, 7: 100, 8: 1000, 9: 5000, 10: 10000 },
};

function binom(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}
// ritorno atteso di una schedina con n numeri (per una puntata intera multipla di 10)
export function rtpSchedina(n) {
  let e = 0;
  for (let k = 0; k <= n; k++) e += ((binom(20, k) * binom(60, n - k)) / binom(80, n)) * (PAGA[n][k] || 0);
  return e;
}

function controlla(puntate, min, max, rng) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Serve almeno una schedina");
  if (puntate.length > 10) throw new Error("Al massimo 10 schedine per partita");
  return puntate.map((p) => {
    if (!p || p.tipo !== "base") throw new Error("Tipo di puntata non valido: si gioca solo la schedina (base)");
    if (!Number.isInteger(p.importo) || p.importo < min || p.importo > max) throw new Error(`Importo non valido: da ${min} a ${max} crediti interi`);
    let numeri;
    if (p.valore === undefined || p.valore === null) {
      numeri = rng.mescola(Array.from({ length: 80 }, (_, i) => i + 1)).slice(0, 5);
    } else {
      if (!Array.isArray(p.valore) || p.valore.length < 1 || p.valore.length > 10) throw new Error("Scegli da 1 a 10 numeri");
      // solo interi o stringhe di cifre (niente booleani, decimali o spazi)
      if (p.valore.some((x) => !(typeof x === "number" || (typeof x === "string" && /^\d{1,2}$/.test(x))))) throw new Error("I numeri vanno da 1 a 80");
      numeri = p.valore.map(Number);
      if (numeri.some((x) => !Number.isInteger(x) || x < 1 || x > 80)) throw new Error("I numeri vanno da 1 a 80");
      if (new Set(numeri).size !== numeri.length) throw new Error("Numeri ripetuti nella schedina");
    }
    return { importo: p.importo, numeri: numeri.sort((a, b) => a - b) };
  });
}

export default {
  id: "keno",
  famiglia: "lotterie",
  nome: { it: "Keno", en: "Keno" },
  regole: {
    it: "Scegli da 1 a 10 numeri tra 1 e 80 (senza scelta ne giochi 5 a caso); il banco estrae 20 numeri. La vincita dipende da quanti numeri hai scelto e quanti ne indovini: per esempio con 1 numero indovinato x3,7; con 5 numeri: 3 indovinati x3, 4 x15, 5 x500; con 10 numeri anche 0 indovinati pagano x2 e 10 su 10 paga x10000. Le vincite con decimali si arrotondano per difetto.",
    en: "Pick 1 to 10 numbers from 1 to 80 (no pick plays 5 random numbers); the house draws 20 numbers. The payout depends on how many you picked and how many you hit: e.g. 1 number hit x3.7; with 5 numbers: 3 hits x3, 4 x15, 5 x500; with 10 numbers even 0 hits pays x2 and 10 out of 10 pays x10000. Fractional wins are rounded down.",
  },
  min: 1, max: 100,
  scommesse: [{ id: "base", nome: { it: "Schedina", en: "Ticket" }, obbligatoria: true, numeri: { min: 1, max: 80, quanti: { min: 1, max: 10 } } }],
  tabella: PAGA,

  nuova(rng, puntate) {
    const schedine = controlla(puntate, this.min, this.max, rng);
    const estratti = rng.mescola(Array.from({ length: 80 }, (_, i) => i + 1)).slice(0, 20).sort((a, b) => a - b);
    let puntato = 0, restituito = 0;
    for (const s of schedine) {
      s.presi = s.numeri.filter((x) => estratti.includes(x)).length;
      s.molt = PAGA[s.numeri.length][s.presi] || 0;
      s.vinto = Math.floor(s.importo * s.molt + 1e-9);
      puntato += s.importo;
      restituito += s.vinto;
    }
    return { finito: true, estratti, schedine, puntato, restituito };
  },
  azioni() { return []; },
  agisci() { throw new Error("Il keno non ha azioni: l'estrazione è già fatta"); },
  vista(s) {
    const scelti = [...new Set(s.schedine.flatMap((x) => x.numeri))].sort((a, b) => a - b);
    const righe = s.schedine.map((x, i) => ({
      it: `Schedina ${i + 1}: ${x.presi} su ${x.numeri.length}${x.vinto ? `, vinci ${x.vinto}` : ""}`,
      en: `Ticket ${i + 1}: ${x.presi} of ${x.numeri.length}${x.vinto ? `, you win ${x.vinto}` : ""}`,
    }));
    return {
      zone: [
        { tipo: "numeri", max: 80, estratti: s.estratti, scelti },
        { tipo: "testo", testo: { it: righe.map((r) => r.it).join("; "), en: righe.map((r) => r.en).join("; ") } },
      ],
      messaggio: s.restituito > 0
        ? { it: `Vinci ${s.restituito} crediti`, en: `You win ${s.restituito} credits` }
        : { it: "Nessuna vincita questa volta", en: "No win this time" },
    };
  },
  esito(s) {
    const it = s.schedine.map((x) => `${x.presi}/${x.numeri.length} x${x.molt}`).join(", ");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: { it: `Indovinati: ${it}`, en: `Hits: ${it}` } };
  },
  strategia() { return null; },
  // prova: tre schedine da 10 crediti con 1, 5 e 10 numeri
  rtpTeorico: (rtpSchedina(1) + rtpSchedina(5) + rtpSchedina(10)) / 3,
  puntateProva: [[
    { tipo: "base", importo: 10, valore: [17] },
    { tipo: "base", importo: 10, valore: [3, 22, 41, 58, 77] },
    { tipo: "base", importo: 10, valore: [5, 12, 19, 26, 33, 40, 47, 54, 61, 68] },
  ]],
};

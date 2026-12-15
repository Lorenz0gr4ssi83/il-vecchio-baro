// Bingo veloce a 75 numeri contro il banco. Ogni puntata "base" compra una cartella 5x5 (B 1-15, I 16-30, N 31-45 con il
// centro libero, G 46-60, O 61-75). Si estraggono palline finché ogni cartella fa la prima linea (riga, colonna o
// diagonale): meno palline servono, più si vince. Nessuna decisione: nuova() chiude subito la partita.
//
// rtpTeorico esatto: la probabilità di avere una linea dopo n palline non dipende dai numeri della cartella.
// LINEE_CON_K[k] = quanti gruppi di k caselle (tra le 24 non libere) contengono una linea intera (contati una volta
// enumerando tutti i 2^24 gruppi); allora P(linea entro n palline) = somma_k LINEE_CON_K[k] * C(51, n-k) / C(75, n).

const T = (it, en) => ({ it, en });
const LINEE_CON_K = [0, 0, 0, 0, 4, 88, 912, 5928, 27102, 92520, 244092, 507696, 841100, 1113360, 1174620, 981424,
  644445, 331056, 133428, 42480, 10626, 2024, 276, 24, 1];
// [fino a quante palline, volte la puntata] (vincita comprensiva della puntata)
const PAGA = [[8, 200], [12, 60], [16, 15], [20, 6], [25, 3], [32, 2], [40, 1]];
const MAX_CARTELLE = 4;

const lgf = [0];
for (let i = 1; i <= 75; i++) lgf[i] = lgf[i - 1] + Math.log(i);
const C = (n, k) => (k < 0 || k > n ? 0 : Math.exp(lgf[n] - lgf[k] - lgf[n - k]));
// probabilità di avere la linea entro n palline
export function probLinea(n) {
  let p = 0;
  for (let k = 4; k <= 24; k++) p += (LINEE_CON_K[k] * C(51, n - k)) / C(75, n);
  return Math.min(1, p);
}
function calcolaRtp() {
  let prima = 0, r = 0;
  for (const [n, m] of PAGA) { r += (probLinea(n) - probLinea(prima)) * m; prima = n; }
  return r;
}
const moltPer = (palline) => { for (const [n, m] of PAGA) if (palline <= n) return m; return 0; };

// le 12 linee della cartella, come posizioni riga*5+colonna
const LINEE = [];
for (let r = 0; r < 5; r++) LINEE.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
for (let c = 0; c < 5; c++) LINEE.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
LINEE.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);

function nuovaCartella(rng) {
  const col = [0, 1, 2, 3, 4].map((c) => rng.mescola(Array.from({ length: 15 }, (_, i) => c * 15 + i + 1)).slice(0, 5));
  col[2][2] = 0; // centro libero
  return [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => col[c][r]));
}
const haLinea = (cart, presi) => LINEE.some((l) => l.every((p) => { const x = cart[Math.floor(p / 5)][p % 5]; return x === 0 || presi.has(x); }));

function controlla(puntate, min, max) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Serve almeno una cartella");
  if (puntate.length > MAX_CARTELLE) throw new Error(`Al massimo ${MAX_CARTELLE} cartelle per partita`);
  for (const p of puntate) {
    if (!p || p.tipo !== "base") throw new Error("Tipo di puntata non valido: si compra solo la cartella (base)");
    if (!Number.isInteger(p.importo) || p.importo < min || p.importo > max) throw new Error(`Importo non valido: da ${min} a ${max} crediti interi`);
  }
  return puntate.map((p) => p.importo);
}

export default {
  id: "bingo",
  famiglia: "lotterie",
  nome: T("Bingo veloce", "Speed Bingo"),
  regole: {
    it: "Ogni puntata compra una cartella di 24 numeri tra 1 e 75 con il centro libero. Si estraggono palline finché la cartella completa la prima linea (riga, colonna o diagonale). Paga in volte la puntata secondo quante palline sono servite: fino a 8 x200, fino a 12 x60, fino a 16 x15, fino a 20 x6, fino a 25 x3, fino a 32 x2, fino a 40 x1 (puntata restituita); oltre 40 la cartella perde.",
    en: "Each bet buys a card of 24 numbers from 1 to 75 with a free centre. Balls are drawn until the card completes its first line (row, column or diagonal). Pays times the bet by how many balls were needed: up to 8 x200, up to 12 x60, up to 16 x15, up to 20 x6, up to 25 x3, up to 32 x2, up to 40 x1 (bet returned); beyond 40 the card loses.",
  },
  min: 1, max: 100,
  scommesse: [{ id: "base", nome: T("Cartella", "Card"), obbligatoria: true }],
  tabella: PAGA,
  moltPer,

  nuova(rng, puntate) {
    const importi = controlla(puntate, this.min, this.max);
    const cartelle = importi.map((importo) => ({ importo, numeri: nuovaCartella(rng), palline: 0 }));
    const urna = rng.mescola(Array.from({ length: 75 }, (_, i) => i + 1));
    const presi = new Set();
    const estratti = [];
    while (cartelle.some((c) => !c.palline)) {
      const x = urna[estratti.length];
      estratti.push(x);
      presi.add(x);
      for (const c of cartelle) if (!c.palline && haLinea(c.numeri, presi)) c.palline = estratti.length;
    }
    let puntato = 0, restituito = 0;
    for (const c of cartelle) {
      c.molt = moltPer(c.palline);
      c.vinto = c.importo * c.molt;
      puntato += c.importo;
      restituito += c.vinto;
    }
    return { finito: true, cartelle, estratti, puntato, restituito };
  },
  azioni() { return []; },
  agisci() { throw new Error("Il bingo non ha azioni: l'estrazione è già fatta"); },
  vista(s) {
    const zone = [{ tipo: "numeri", max: 75, estratti: [...s.estratti], scelti: [...new Set(s.cartelle.flatMap((c) => c.numeri.flat().filter((x) => x)))].sort((a, b) => a - b) }];
    s.cartelle.forEach((c) => {
      const usciti = new Set(s.estratti.slice(0, c.palline));
      zone.push({ tipo: "cartella", numeri: c.numeri.map((r) => [...r]), segnati: c.numeri.flat().filter((x) => x && usciti.has(x)).sort((a, b) => a - b) });
    });
    const righe = s.cartelle.map((c, i) => T(
      `Cartella ${i + 1}: linea alla pallina ${c.palline}${c.vinto ? `, vinci ${c.vinto}` : ""}`,
      `Card ${i + 1}: line on ball ${c.palline}${c.vinto ? `, you win ${c.vinto}` : ""}`));
    zone.push({ tipo: "testo", testo: T(righe.map((r) => r.it).join("; "), righe.map((r) => r.en).join("; ")) });
    return {
      zone,
      messaggio: s.restituito > 0 ? T(`Vinci ${s.restituito} crediti`, `You win ${s.restituito} credits`) : T("Linea troppo tardi: nessuna vincita", "Line too late: no win"),
    };
  },
  esito(s) {
    const d = s.cartelle.map((c) => `${c.palline}: x${c.molt}`).join(", ");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: T(`Palline per la linea ${d}`, `Balls for the line ${d}`) };
  },
  strategia() { return null; },
  rtpTeorico: calcolaRtp(),
  puntateProva: [[{ tipo: "base", importo: 10 }]],
};

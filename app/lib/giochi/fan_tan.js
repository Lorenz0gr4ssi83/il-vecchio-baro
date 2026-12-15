// Fan-Tan: il banco copre un mucchio di fagioli e li toglie a quattro a quattro; contano quelli che restano (1, 2, 3 o 4).
// Nessuna decisione: nuova() fa tutta la conta e chiude la partita.
// Il mucchio ha da 40 a 99 fagioli: 60 valori, 15 per ogni resto, quindi i quattro resti sono ugualmente probabili.
// rtpTeorico esatto (con puntate multiple di 20 la commissione del 5% non ha decimali):
//   fan 0,25 x (1 + 3 x 0,95) = 0,9625; kwok, nim e pari/dispari 0,975.

const T = (it, en) => ({ it, en });
const COMMISSIONE = 0.05;

// coppie di numeri vicini (kwok) e "nim" (vince il primo, pareggia il secondo)
const KWOK = ["1-2", "2-3", "3-4", "4-1"];
const NIM = [];
for (let a = 1; a <= 4; a++) for (let b = 1; b <= 4; b++) if (a !== b) NIM.push(`${a}-${b}`);

// intero da 1 a 4, anche scritto come stringa di cifre
function numero(v) {
  if (typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 4) return v;
  if (typeof v === "string" && /^[1-4]$/.test(v)) return Number(v);
  throw new Error("Il numero va da 1 a 4");
}
function scelta(v, ammesse, cosa) {
  if (typeof v !== "string" || !ammesse.includes(v)) throw new Error(`Scelta non valida per ${cosa}: ${ammesse.join(", ")}`);
  return v;
}

const SCOMMESSE = [
  { id: "fan", nome: T("Fan (un numero)", "Fan (single number)"), numero: { min: 1, max: 4 } },
  { id: "kwok", nome: T("Kwok (due numeri vicini)", "Kwok (two adjacent numbers)"), scelte: KWOK.map((k) => ({ id: k, nome: T(k, k) })) },
  { id: "nim", nome: T("Nim (vince uno, pari l'altro)", "Nim (one wins, other pushes)"), scelte: NIM.map((k) => ({ id: k, nome: T(`vince ${k[0]}, pari ${k[2]}`, `win ${k[0]}, push ${k[2]}`) })) },
  { id: "ssh", nome: T("Pari o dispari", "Odd or even"), scelte: [{ id: "dispari", nome: T("Dispari (1 o 3)", "Odd (1 or 3)") }, { id: "pari", nome: T("Pari (2 o 4)", "Even (2 or 4)") }] },
];

// restituito di una puntata dato il resto: vincita pagata meno il 5% (per difetto), puntata restituita
function paga(p, resto) {
  const vinci = (q) => p.importo + Math.floor(p.importo * q * (1 - COMMISSIONE) + 1e-9);
  switch (p.tipo) {
    case "fan": return p.valore === resto ? vinci(3) : 0;
    case "kwok": return p.valore.split("-").map(Number).includes(resto) ? vinci(1) : 0;
    case "nim": {
      const [a, b] = p.valore.split("-").map(Number);
      return resto === a ? vinci(2) : resto === b ? p.importo : 0;
    }
    case "ssh": return (resto % 2 === 0) === (p.valore === "pari") ? vinci(1) : 0;
  }
  return 0;
}

function controlla(puntate, min, max) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Serve almeno una puntata");
  return puntate.map((p) => {
    if (!p || !SCOMMESSE.some((s) => s.id === p.tipo)) throw new Error("Tipo di puntata non valido: fan, kwok, nim o ssh");
    if (!Number.isInteger(p.importo) || p.importo < min || p.importo > max) throw new Error(`Importo non valido: da ${min} a ${max} crediti interi`);
    let valore;
    if (p.tipo === "fan") valore = numero(p.valore);
    else if (p.tipo === "kwok") valore = scelta(p.valore, KWOK, "kwok");
    else if (p.tipo === "nim") valore = scelta(p.valore, NIM, "nim");
    else valore = scelta(p.valore, ["pari", "dispari"], "pari o dispari");
    return { tipo: p.tipo, importo: p.importo, valore };
  });
}

const PARI = { pari: T("pari", "even"), dispari: T("dispari", "odd") };
const descrivi = (p, l) => (p.tipo === "ssh" ? PARI[p.valore][l] : `${p.tipo} ${p.valore}`);

export default {
  id: "fan_tan",
  famiglia: "orientali",
  nome: T("Fan-Tan", "Fan-Tan"),
  regole: {
    it: "Il banco copre un mucchio di fagioli e li toglie quattro alla volta: il numero vincente è quanti ne restano alla fine (1, 2, 3 o 4). Fan su un numero paga 3 a 1; nim (es. 1-2: vince con 1, puntata restituita con 2) paga 2 a 1; kwok su due numeri vicini e pari/dispari pagano 1 a 1. Su ogni vincita il banco trattiene il 5%, arrotondando la vincita per difetto.",
    en: "The banker covers a heap of beans and removes them four at a time: the winning number is how many are left at the end (1, 2, 3 or 4). Fan on one number pays 3 to 1; nim (e.g. 1-2: wins on 1, bet returned on 2) pays 2 to 1; kwok on two adjacent numbers and odd/even pay 1 to 1. The house keeps 5% of every win, rounding the win down.",
  },
  min: 1, max: 500,
  scommesse: SCOMMESSE,
  paga,

  nuova(rng, puntate) {
    const lista = controlla(puntate, this.min, this.max);
    const fagioli = 40 + rng.int(60);
    const resto = ((fagioli - 1) % 4) + 1;
    let puntato = 0, restituito = 0;
    for (const p of lista) { p.restituito = paga(p, resto); puntato += p.importo; restituito += p.restituito; }
    return { finito: true, fagioli, resto, puntate: lista, puntato, restituito };
  },
  azioni() { return []; },
  agisci() { throw new Error("Il Fan-Tan non ha azioni: la conta è già fatta"); },
  vista(s) {
    const scelti = [...new Set(s.puntate.filter((p) => p.tipo === "fan").map((p) => p.valore))].sort();
    return {
      zone: [
        { tipo: "numeri", max: 4, estratti: [s.resto], scelti },
        { tipo: "testo", testo: T(`Fagioli nel mucchio: ${s.fagioli}; tolti a quattro a quattro ne restano ${s.resto}`, `Beans in the heap: ${s.fagioli}; removed four at a time, ${s.resto} are left`) },
      ],
      messaggio: s.restituito > 0
        ? T(`Esce il ${s.resto}: ti tornano ${s.restituito} crediti`, `${s.resto} wins: you get back ${s.restituito} credits`)
        : T(`Esce il ${s.resto}: nessuna vincita`, `${s.resto} wins: no win`),
    };
  },
  esito(s) {
    const it = s.puntate.map((p) => `${descrivi(p, "it")}: ${p.restituito}`).join(", ");
    const en = s.puntate.map((p) => `${descrivi(p, "en")}: ${p.restituito}`).join(", ");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: T(`Resto ${s.resto}. ${it}`, `Remainder ${s.resto}. ${en}`) };
  },
  strategia() { return null; },
  // prova: fan sul 3 e kwok 1-2, 20 crediti ciascuno -> (0,9625 + 0,975) / 2
  rtpTeorico: 0.96875,
  puntateProva: [[{ tipo: "fan", importo: 20, valore: 3 }, { tipo: "kwok", importo: 20, valore: "1-2" }]],
};

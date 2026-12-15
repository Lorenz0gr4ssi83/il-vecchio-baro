// Pai Gow con le tessere cinesi (32 tessere del domino), contro il banco.
// Il giocatore riceve 4 tessere e le divide in due mani da due (3 modi possibili: azioni "modo1".."modo3"); la mano
// più forte diventa la mano alta. Il banco divide le sue secondo il "modo della casa".
// rtpTeorico misurato con 11.000.000 di mani simulate (rngSeme, tre semi diversi) con strategia() e puntateProva:
// 97,567% con errore tipico ±0,02 punti (letteratura per il giocatore contro il banco: circa 97-97,5%).

const T = (it, en) => ({ it, en });

// [metà, metà, rango della tessera singola (più alto = più forte), gruppo per le coppie, nome]
const TIPI = [
  [6, 6, 16, "teen", T("Cielo (Teen)", "Teen (Heaven)")],
  [1, 1, 15, "day", T("Terra (Day)", "Day (Earth)")],
  [4, 4, 14, "yun", T("Uomo (Yun)", "Yun (Man)")],
  [1, 3, 13, "gor", T("Oca (Gor)", "Gor (Goose)")],
  [5, 5, 12, "mooy", T("Fiore (Mooy)", "Mooy (Flower)")],
  [3, 3, 11, "chong", T("Lungo (Chong)", "Chong (Long)")],
  [2, 2, 10, "bon", T("Panca (Bon)", "Bon (Bench)")],
  [5, 6, 9, "foo", T("Ascia (Foo)", "Foo (Hatchet)")],
  [4, 6, 8, "ping", T("Divisorio (Ping)", "Ping (Partition)")],
  [1, 6, 7, "tit", T("Sette lungo (Tit)", "Tit (Long seven)")],
  [1, 5, 6, "look", T("Sei (Look)", "Look (Big six)")],
];
const TESSERE = [];
for (const t of TIPI) for (let k = 0; k < 2; k++) TESSERE.push({ a: t[0], b: t[1], rango: t[2], gruppo: t[3], nome: t[4] });
// militari: una tessera per tipo, le coppie si fanno tra tessere dello stesso gruppo
for (const [a, b, rango, gruppo, nome] of [
  [4, 5, 5, "nove", T("Nove", "Nine")], [3, 6, 5, "nove", T("Nove", "Nine")],
  [2, 6, 4, "otto", T("Otto", "Eight")], [3, 5, 4, "otto", T("Otto", "Eight")],
  [3, 4, 3, "sette", T("Sette", "Seven")], [2, 5, 3, "sette", T("Sette", "Seven")],
  [1, 4, 2, "cinque", T("Cinque", "Five")], [2, 3, 2, "cinque", T("Cinque", "Five")],
  [1, 2, 1, "gj", T("Gee Joon 3", "Gee Joon 3")], [2, 4, 1, "gj", T("Gee Joon 6", "Gee Joon 6")],
]) TESSERE.push({ a, b, rango, gruppo, nome });

const ORDINE_COPPIE = ["look", "tit", "ping", "foo", "bon", "chong", "mooy", "gor", "yun", "day", "teen"];
const MILITARI_COPPIE = ["cinque", "sette", "otto", "nove"];
const punti = (t) => (t.a + t.b) % 10;

// valore di una mano di due tessere (indici): più alto = più forte. tipo per il nome.
function valuta(i, j) {
  const x = TESSERE[i], y = TESSERE[j];
  if (x.gruppo === y.gruppo) {
    if (x.gruppo === "gj") return { v: 10000, tipo: "coppia", x, y };
    const c = ORDINE_COPPIE.indexOf(x.gruppo);
    return { v: c >= 0 ? 9000 + 10 * (c + 5) : 9000 + 10 * MILITARI_COPPIE.indexOf(x.gruppo), tipo: "coppia", x, y };
  }
  const alta = x.rango >= y.rango ? x : y, altra = alta === x ? y : x;
  if (alta.gruppo === "teen" || alta.gruppo === "day") {
    const bonus = alta.gruppo === "teen" ? 2 : 1;
    const s = altra.a + altra.b;
    if (s === 9) return { v: 8000 + bonus, tipo: "wong", x, y };
    if (s === 8) return { v: 7000 + bonus, tipo: "gong", x, y };
    if (s === 7) return { v: 6000 + bonus, tipo: "nove_alto", x, y };
  }
  // punti: le tessere Gee Joon valgono 3 o 6, a scelta
  const px = x.gruppo === "gj" ? [3, 6] : [punti(x)], py = y.gruppo === "gj" ? [3, 6] : [punti(y)];
  let p = 0;
  for (const a of px) for (const b of py) p = Math.max(p, (a + b) % 10);
  return { v: p * 100 + Math.max(x.rango, y.rango), tipo: "punti", punti: p, x, y };
}

function nomeMano(m) {
  if (m.tipo === "coppia") return m.x.gruppo === "gj" ? T("Coppia Gee Joon", "Gee Joon pair") : T(`Coppia ${m.x.nome.it}`, `Pair of ${m.x.nome.en}`);
  if (m.tipo === "wong") return T("Wong (11)", "Wong (11)");
  if (m.tipo === "gong") return T("Gong (10)", "Gong (10)");
  if (m.tipo === "nove_alto") return T("Nove alto", "High nine");
  return T(`${m.punti} punti`, `${m.punti} points`);
}

// i tre modi di dividere 4 tessere: [[0,1],[2,3]], [[0,2],[1,3]], [[0,3],[1,2]] -> { alta, bassa }
const MODI = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
function dividi(t4, modo) {
  const [p, q] = MODI[modo];
  const m1 = valuta(t4[p[0]], t4[p[1]]), m2 = valuta(t4[q[0]], t4[q[1]]);
  return m1.v >= m2.v ? { alta: m1, bassa: m2, ia: p, ib: q } : { alta: m2, bassa: m1, ia: q, ib: p };
}

// confronto: vince il giocatore solo se è strettamente più forte; parità e 0 contro 0 vanno al banco
const batte = (g, b) => !(g.tipo === "punti" && g.punti === 0) && g.v > b.v;

// modo di base: massimizza la somma dei percentili delle due mani tra tutte le 496 mani di due tessere
const TUTTE = [];
for (let i = 0; i < 32; i++) for (let j = i + 1; j < 32; j++) TUTTE.push(valuta(i, j).v);
TUTTE.sort((a, b) => a - b);
const percentile = (v) => {
  let lo = 0, hi = TUTTE.length; // primo indice con valore >= v
  while (lo < hi) { const m = (lo + hi) >> 1; if (TUTTE[m] < v) lo = m + 1; else hi = m; }
  let lo2 = lo; while (lo2 < TUTTE.length && TUTTE[lo2] === v) lo2++;
  return (lo + lo2) / 2 / TUTTE.length;
};
function modoBase(t4) {
  let best = 0, bv = -1;
  for (let m = 0; m < 3; m++) {
    const d = dividi(t4, m);
    const v = percentile(d.alta.v) + percentile(d.bassa.v);
    if (v > bv + 1e-12) { bv = v; best = m; }
  }
  return best;
}

// modo della casa (ed è anche la strategia consigliata al giocatore): contro le mani alte e basse che si formano col modo
// di base (distribuzioni esatte su tutte le 35.960 quaterne) massimizza P(alta vince) + P(bassa vince).
const distAlta = [], distBassa = [];
{
  const idx = [0, 0, 0, 0];
  for (idx[0] = 0; idx[0] < 32; idx[0]++) for (idx[1] = idx[0] + 1; idx[1] < 32; idx[1]++)
    for (idx[2] = idx[1] + 1; idx[2] < 32; idx[2]++) for (idx[3] = idx[2] + 1; idx[3] < 32; idx[3]++) {
      const d = dividi(idx, modoBase(idx));
      distAlta.push(d.alta.v); distBassa.push(d.bassa.v);
    }
  distAlta.sort((a, b) => a - b); distBassa.sort((a, b) => a - b);
}
const quotaSotto = (dist, m) => {
  if (m.tipo === "punti" && m.punti === 0) return 0;
  let lo = 0, hi = dist.length;
  while (lo < hi) { const k = (lo + hi) >> 1; if (dist[k] < m.v) lo = k + 1; else hi = k; }
  return lo / dist.length;
};
function modoCasa(t4) {
  let best = 0, bv = -1;
  for (let m = 0; m < 3; m++) {
    const d = dividi(t4, m);
    const v = quotaSotto(distAlta, d.alta) + quotaSotto(distBassa, d.bassa);
    if (v > bv + 1e-12) { bv = v; best = m; }
  }
  return best;
}

const pips = (i) => [TESSERE[i].a, TESSERE[i].b];
const testoTessere = (lista) => lista.map((i) => `${TESSERE[i].a}-${TESSERE[i].b}`).join(" + ");

function controlla(puntate, min, max) {
  if (!Array.isArray(puntate) || puntate.length !== 1) throw new Error("Serve una sola puntata (base)");
  const p = puntate[0];
  if (!p || p.tipo !== "base") throw new Error("Tipo di puntata non valido: si punta solo la mano (base)");
  if (!Number.isInteger(p.importo) || p.importo < min || p.importo > max) throw new Error(`Importo non valido: da ${min} a ${max} crediti interi`);
  return p.importo;
}

export default {
  id: "pai_gow_tiles",
  famiglia: "orientali",
  nome: T("Pai Gow con le tessere", "Pai Gow tiles"),
  regole: {
    it: "Ricevi 4 tessere del domino cinese e le dividi in due mani da due, alta e bassa; il banco fa lo stesso con le sue. Una mano vale la somma dei punti delle tessere (si tiene solo l'ultima cifra), ma le coppie battono tutto, poi Wong (Cielo o Terra con un 9), Gong (con un 8) e Nove alto (con un 7); le due Gee Joon valgono 3 o 6. Se vinci entrambe le mani vinci 1 a 1 meno il 5% di commissione (vincita arrotondata per difetto), se le perdi entrambe perdi, altrimenti la puntata ti torna; parità e 0 contro 0 vanno al banco.",
    en: "You get 4 Chinese dominoes and split them into two hands of two, high and low; the house does the same with its tiles. A hand is worth the sum of the pips (only the last digit counts), but pairs beat everything, then Wong (Teen or Day with a 9), Gong (with an 8) and High nine (with a 7); the two Gee Joon tiles count 3 or 6. Win both hands and you win 1 to 1 minus a 5% commission (win rounded down), lose both and you lose, otherwise your bet is returned; ties and 0 against 0 go to the house.",
  },
  min: 1, max: 500,
  scommesse: [{ id: "base", nome: T("Puntata", "Bet"), obbligatoria: true }],
  valuta, dividi, modoCasa, tessere: TESSERE,

  nuova(rng, puntate) {
    const puntata = controlla(puntate, this.min, this.max);
    const mazzo = rng.mescola(Array.from({ length: 32 }, (_, i) => i));
    return { finito: false, puntata, mie: mazzo.slice(0, 4), banco: mazzo.slice(4, 8) };
  },
  azioni(s) {
    if (s.finito) return [];
    return [0, 1, 2].map((m) => {
      const d = dividi(s.mie, m);
      const a = testoTessere(d.ia.map((k) => s.mie[k])), b = testoTessere(d.ib.map((k) => s.mie[k]));
      const na = nomeMano(d.alta), nb = nomeMano(d.bassa);
      return { id: "modo" + (m + 1), nome: T(`Alta ${a} (${na.it}), bassa ${b} (${nb.it})`, `High ${a} (${na.en}), low ${b} (${nb.en})`), costo: 0 };
    });
  },
  agisci(s, id, rng) {
    if (s.finito) throw new Error("La mano è già finita");
    const m = /^modo([1-3])$/.exec(id);
    if (!m) throw new Error(`Azione sconosciuta: ${id}`);
    const n = JSON.parse(JSON.stringify(s));
    const g = dividi(n.mie, m[1] - 1), b = dividi(n.banco, modoCasa(n.banco));
    const vAlta = batte(g.alta, b.alta), vBassa = batte(g.bassa, b.bassa);
    n.mieAlta = g.ia.map((k) => n.mie[k]); n.mieBassa = g.ib.map((k) => n.mie[k]);
    n.bancoAlta = b.ia.map((k) => n.banco[k]); n.bancoBassa = b.ib.map((k) => n.banco[k]);
    n.nomi = { mieAlta: nomeMano(g.alta), mieBassa: nomeMano(g.bassa), bancoAlta: nomeMano(b.alta), bancoBassa: nomeMano(b.bassa) };
    n.risultato = vAlta && vBassa ? "vinta" : !vAlta && !vBassa ? "persa" : "pari";
    n.restituito = n.risultato === "vinta" ? n.puntata + Math.floor(n.puntata * 0.95 + 1e-9) : n.risultato === "pari" ? n.puntata : 0;
    n.finito = true;
    return n;
  },
  vista(s) {
    if (!s.finito) {
      return {
        zone: [
          { tipo: "tessere", titolo: T("Le tue tessere", "Your tiles"), tessere: s.mie.map(pips) },
          { tipo: "testo", testo: T("Banco: 4 tessere coperte", "House: 4 tiles face down") },
        ],
        messaggio: T("Scegli come dividere le tessere in mano alta e mano bassa", "Choose how to split your tiles into high and low hand"),
      };
    }
    const z = (lista, it, en, nome) => ({ tipo: "tessere", titolo: T(`${it}: ${nome.it}`, `${en}: ${nome.en}`), tessere: lista.map(pips) });
    const msg = {
      vinta: T(`Vinci entrambe le mani: ti tornano ${s.restituito} crediti`, `You win both hands: you get back ${s.restituito} credits`),
      pari: T("Una mano a testa: la puntata ti torna", "One hand each: your bet is returned"),
      persa: T("Il banco vince entrambe le mani", "The house wins both hands"),
    }[s.risultato];
    return {
      zone: [
        z(s.mieAlta, "Tua mano alta", "Your high hand", s.nomi.mieAlta),
        z(s.mieBassa, "Tua mano bassa", "Your low hand", s.nomi.mieBassa),
        z(s.bancoAlta, "Mano alta del banco", "House high hand", s.nomi.bancoAlta),
        z(s.bancoBassa, "Mano bassa del banco", "House low hand", s.nomi.bancoBassa),
      ],
      messaggio: msg,
    };
  },
  esito(s) {
    const n = s.nomi;
    return {
      puntato: s.puntata, restituito: s.restituito,
      dettaglio: T(`${n.mieAlta.it} / ${n.mieBassa.it} contro ${n.bancoAlta.it} / ${n.bancoBassa.it}`, `${n.mieAlta.en} / ${n.mieBassa.en} against ${n.bancoAlta.en} / ${n.bancoBassa.en}`),
    };
  },
  strategia(s) { return s.finito ? null : "modo" + (modoCasa(s.mie) + 1); },
  rtpTeorico: 0.97567,
  puntateProva: [[{ tipo: "base", importo: 20 }]],
};

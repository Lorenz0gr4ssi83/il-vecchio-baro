// Video slot a 5 rulli, 3 righe visibili e 10 linee di pagamento fisse, con JOLLY (sostituisce) e STELLA (scatter).
// La puntata copre tutte le 10 linee: ogni linea vale 1/10 della puntata.
// rtpTeorico calcolato esattamente enumerando tutte le 30^5 fermate dei rulli (vedi pagamento()).

// costruisce un rullo: i simboli si alternano a giro finché ne restano
function rullo(conti) {
  const resto = { ...conti };
  const r = [];
  while (Object.values(resto).some((n) => n > 0))
    for (const s of Object.keys(resto)) if (resto[s] > 0) { r.push(s); resto[s]--; }
  return r;
}
const RULLI = [
  rullo({ "7": 2, JOLLY: 1, CAMPANA: 2, CILIEGIA: 5, STELLA: 1, ANGURIA: 3, LIMONE: 5, UVA: 3, ARANCIA: 4, PRUGNA: 4 }),
  rullo({ CAMPANA: 2, "7": 2, LIMONE: 5, JOLLY: 1, UVA: 3, STELLA: 1, CILIEGIA: 5, ARANCIA: 4, ANGURIA: 3, PRUGNA: 4 }),
  rullo({ ANGURIA: 3, STELLA: 1, "7": 2, PRUGNA: 4, JOLLY: 1, CAMPANA: 2, LIMONE: 5, CILIEGIA: 5, UVA: 3, ARANCIA: 4 }),
  rullo({ UVA: 3, CAMPANA: 2, JOLLY: 1, LIMONE: 5, "7": 2, ARANCIA: 4, STELLA: 1, PRUGNA: 4, CILIEGIA: 5, ANGURIA: 3 }),
  rullo({ LIMONE: 5, "7": 2, STELLA: 1, UVA: 3, CAMPANA: 2, JOLLY: 1, ANGURIA: 3, CILIEGIA: 5, PRUGNA: 4, ARANCIA: 4 }),
];

// le 10 linee: riga (0 alta, 1 centrale, 2 bassa) su ciascun rullo
const LINEE = [
  [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [1, 2, 1, 0, 1],
];

// pagamenti di una linea in puntate-linea per 3, 4, 5 simboli uguali da sinistra
const PAGA = {
  JOLLY: [100, 400, 2500], "7": [60, 300, 1000], CAMPANA: [40, 150, 500], ANGURIA: [30, 100, 400], UVA: [25, 80, 300],
  PRUGNA: [22, 65, 200], ARANCIA: [18, 45, 150], LIMONE: [13, 35, 120], CILIEGIA: [9, 30, 100],
};
const SCATTER = { 3: 5, 4: 25, 5: 200 }; // STELLE ovunque: volte la puntata totale

const NOMI = {
  JOLLY: { it: "Jolly", en: "Wild" }, "7": { it: "Sette", en: "Seven" }, CAMPANA: { it: "Campana", en: "Bell" },
  ANGURIA: { it: "Anguria", en: "Watermelon" }, UVA: { it: "Uva", en: "Grapes" }, PRUGNA: { it: "Prugna", en: "Plum" },
  ARANCIA: { it: "Arancia", en: "Orange" }, LIMONE: { it: "Limone", en: "Lemon" }, CILIEGIA: { it: "Ciliegia", en: "Cherry" },
};

// valore di una linea (5 simboli da sinistra a destra)
function pagaLinea(s) {
  // solo jolly in testa
  let nj = 0;
  while (nj < 5 && s[nj] === "JOLLY") nj++;
  const vJolly = nj >= 3 ? PAGA.JOLLY[nj - 3] : 0;
  // primo simbolo non jolly, con i jolly che lo sostituiscono
  const base = s.find((x) => x !== "JOLLY");
  let v = 0, n = 0;
  if (base && base !== "STELLA") {
    while (n < 5 && (s[n] === base || s[n] === "JOLLY")) n++;
    v = n >= 3 ? PAGA[base][n - 3] : 0;
  }
  if (vJolly >= v) return { molt: vJolly, simbolo: "JOLLY", quanti: nj };
  return { molt: v, simbolo: base, quanti: n };
}

// valuta la finestra 3x5 (righe[riga][rullo]): molt10 = decimi di puntata totale vinti sulle linee, scatter = volte la puntata
function pagamento(righe) {
  const vinte = [];
  let molt10 = 0;
  LINEE.forEach((l, i) => {
    const p = pagaLinea(l.map((r, k) => righe[r][k]));
    if (p.molt > 0) { molt10 += p.molt; vinte.push({ linea: i + 1, ...p }); }
  });
  let stelle = 0;
  for (const riga of righe) for (const x of riga) if (x === "STELLA") stelle++;
  return { molt10, vinte, stelle, scatter: SCATTER[stelle] || 0 };
}

function controlla(puntate, min, max) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Serve almeno una puntata");
  let tot = 0;
  for (const p of puntate) {
    if (!p || p.tipo !== "base") throw new Error("Tipo di puntata non valido: si punta solo su tutte le linee (base)");
    if (!Number.isInteger(p.importo) || p.importo < min || p.importo > max) throw new Error(`Importo non valido: da ${min} a ${max} crediti interi`);
    tot += p.importo;
  }
  return tot;
}

function descrivi(s) {
  const it = [], en = [];
  for (const v of s.vinte) {
    const n = NOMI[v.simbolo];
    it.push(`linea ${v.linea}: ${v.quanti} ${n.it} x${v.molt}`);
    en.push(`line ${v.linea}: ${v.quanti} ${n.en} x${v.molt}`);
  }
  if (s.scatter) { it.push(`${s.stelle} stelle: x${s.scatter} la puntata`); en.push(`${s.stelle} stars: x${s.scatter} the bet`); }
  return { it: it.join("; "), en: en.join("; ") };
}

export default {
  id: "slot5",
  famiglia: "slot",
  nome: { it: "Video slot a 5 rulli", en: "5-reel video slot" },
  regole: {
    it: "Cinque rulli, tre righe e 10 linee fisse: la puntata si divide in parti uguali sulle 10 linee. Una linea paga 3, 4 o 5 simboli uguali da sinistra (es. tre ciliegie = 9 volte la puntata della linea, cinque 7 = 1000, cinque JOLLY = 2500); il JOLLY sostituisce tutti i simboli tranne la STELLA. Tre, quattro o cinque STELLE ovunque pagano 5, 25 o 200 volte la puntata totale. Le vincite in decimi si arrotondano per difetto.",
    en: "Five reels, three rows and 10 fixed lines: the bet is split evenly over the 10 lines. A line pays 3, 4 or 5 equal symbols from the left (e.g. three cherries = 9 times the line bet, five 7s = 1000, five WILDs = 2500); the WILD substitutes for every symbol except the STAR. Three, four or five STARS anywhere pay 5, 25 or 200 times the total bet. Fractional wins are rounded down.",
  },
  min: 1, max: 500,
  scommesse: [{ id: "base", nome: { it: "Puntata (10 linee)", en: "Bet (10 lines)" }, obbligatoria: true }],
  rulli: RULLI,
  linee: LINEE,
  pagamento,

  nuova(rng, puntate) {
    const puntato = controlla(puntate, this.min, this.max);
    const fermate = RULLI.map((r) => rng.int(r.length));
    const righe = [0, 1, 2].map((d) => RULLI.map((r, i) => r[(fermate[i] + d) % r.length]));
    const p = pagamento(righe);
    const restituito = Math.floor((puntato * p.molt10) / 10) + puntato * p.scatter;
    return { finito: true, puntato, fermate, righe, vinte: p.vinte, stelle: p.stelle, scatter: p.scatter, restituito };
  },
  azioni() { return []; },
  agisci() { throw new Error("La slot non ha azioni: la partita è già finita"); },
  vista(s) {
    const d = descrivi(s);
    const zone = [{ tipo: "rulli", righe: s.righe }];
    if (d.it) zone.push({ tipo: "testo", testo: d });
    return {
      zone,
      messaggio: s.restituito > 0
        ? { it: `Vinci ${s.restituito} crediti`, en: `You win ${s.restituito} credits` }
        : { it: "Nessuna vincita, riprova", en: "No win, try again" },
    };
  },
  esito(s) {
    const d = descrivi(s);
    return {
      puntato: s.puntato, restituito: s.restituito,
      dettaglio: d.it ? d : { it: "Nessuna combinazione vincente", en: "No winning combination" },
    };
  },
  strategia() { return null; },
  rtpTeorico: 0.949082,      // esatto con puntata multipla di 10 (enumerate 30^5 = 24.300.000 fermate)
  puntateProva: [[{ tipo: "base", importo: 10 }]],
};

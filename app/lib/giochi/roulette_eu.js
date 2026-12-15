// Roulette europea (un solo zero). Il file esporta anche creaRoulette(variante),
// il motore comune usato da roulette_fr.js (la partage) e roulette_us.js (0 e 00).
const t = (it, en) => ({ it, en });
const ROSSI = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const SEMPLICI = new Set(["colore", "parita", "meta"]);

export function creaRoulette(variante) {
  const us = variante === "us";
  const fr = variante === "fr";
  const ZZ = 37; // nella roulette americana il doppio zero "00" si indica con 37
  const maxNum = us ? 37 : 36;
  const quantiNumeri = us ? 38 : 37;
  const nomeNum = (n) => (n === ZZ && us ? "00" : String(n));

  // gruppi di numeri ammessi per le puntate su più numeri (chiave "a-b-c" in ordine crescente)
  const chiave = (arr) => [...arr].sort((a, b) => a - b).join("-");
  const gruppi = { 2: new Set(), 3: new Set(), 4: new Set(), 6: new Set() };
  for (let n = 1; n <= 36; n++) {
    if (n % 3 !== 0) gruppi[2].add(chiave([n, n + 1]));
    if (n <= 33) gruppi[2].add(chiave([n, n + 3]));
    if (n % 3 !== 0 && n <= 32) gruppi[4].add(chiave([n, n + 1, n + 3, n + 4]));
  }
  for (let r = 0; r < 12; r++) gruppi[3].add(chiave([3 * r + 1, 3 * r + 2, 3 * r + 3]));
  for (let r = 0; r < 11; r++) gruppi[6].add(chiave([1, 2, 3, 4, 5, 6].map((x) => 3 * r + x)));
  if (us) {
    for (const g of [[0, 1], [0, 2], [0, ZZ], [ZZ, 2], [ZZ, 3]]) gruppi[2].add(chiave(g));
    for (const g of [[0, 1, 2], [0, 2, ZZ], [2, 3, ZZ]]) gruppi[3].add(chiave(g));
  } else {
    for (const g of [[0, 1], [0, 2], [0, 3]]) gruppi[2].add(chiave(g));
    for (const g of [[0, 1, 2], [0, 2, 3]]) gruppi[3].add(chiave(g));
    gruppi[4].add(chiave([0, 1, 2, 3]));
  }

  const suffisso = us ? t(" (37 = 00)", " (37 = 00)") : t("", "");
  const conSuffisso = (it, en) => t(it + suffisso.it, en + suffisso.en);
  const multi = (id, it, en, k) => ({ id, nome: conSuffisso(it, en), numeri: { min: 0, max: maxNum, quanti: { min: k, max: k } } });
  const scommesse = [
    { id: "pieno", nome: conSuffisso("Numero pieno", "Straight up"), numero: { min: 0, max: maxNum } },
    multi("cavallo", "Cavallo (2 numeri vicini)", "Split (2 adjacent numbers)", 2),
    multi("terzina", "Terzina (una riga di 3)", "Street (row of 3)", 3),
    multi("carre", "Carré (4 numeri in quadrato)", "Corner (4 numbers)", 4),
    multi("sestina", "Sestina (due righe)", "Six line (two rows)", 6),
  ];
  if (us) scommesse.push({ id: "linea_alta", nome: t("Linea alta 0-00-1-2-3", "Top line 0-00-1-2-3") });
  scommesse.push(
    { id: "dozzina", nome: t("Dozzina", "Dozen"), scelte: [
      { id: "d1", nome: t("1-12", "1-12") }, { id: "d2", nome: t("13-24", "13-24") }, { id: "d3", nome: t("25-36", "25-36") }] },
    { id: "colonna", nome: t("Colonna", "Column"), scelte: [
      { id: "c1", nome: t("1ª colonna (1, 4, 7...)", "1st column (1, 4, 7...)") },
      { id: "c2", nome: t("2ª colonna (2, 5, 8...)", "2nd column (2, 5, 8...)") },
      { id: "c3", nome: t("3ª colonna (3, 6, 9...)", "3rd column (3, 6, 9...)") }] },
    { id: "colore", nome: t("Colore", "Colour"), scelte: [{ id: "rosso", nome: t("Rosso", "Red") }, { id: "nero", nome: t("Nero", "Black") }] },
    { id: "parita", nome: t("Pari o dispari", "Even or odd"), scelte: [{ id: "pari", nome: t("Pari", "Even") }, { id: "dispari", nome: t("Dispari", "Odd") }] },
    { id: "meta", nome: t("Basso o alto", "Low or high"), scelte: [{ id: "basso", nome: t("1-18 (manque)", "1-18 (low)") }, { id: "alto", nome: t("19-36 (passe)", "19-36 (high)") }] },
  );
  const SCELTE = Object.fromEntries(scommesse.filter((s) => s.scelte).map((s) => [s.id, s.scelte.map((c) => c.id)]));
  const MOLTI = { cavallo: 2, terzina: 3, carre: 4, sestina: 6 };

  // solo interi veri o stringhe di sole cifre senza zeri iniziali ("00" solo nell'americana)
  const leggiNumero = (v) => {
    if (us && v === "00") return ZZ;
    const n = typeof v === "number" ? v : typeof v === "string" && /^(0|[1-9]\d*)$/.test(v) ? Number(v) : NaN;
    if (!Number.isInteger(n) || n < 0 || n > maxNum) throw new Error("Numero non valido: " + JSON.stringify(v));
    return n;
  };

  function controlla(puntate, min, max) {
    if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata");
    return puntate.map((p) => {
      const imp = p && p.importo;
      if (!Number.isInteger(imp) || imp < min || imp > max) throw new Error(`Importo non valido (da ${min} a ${max})`);
      const tipo = p.tipo;
      if (tipo === "pieno") return { tipo, importo: imp, valore: leggiNumero(p.valore) };
      if (MOLTI[tipo]) {
        const k = MOLTI[tipo];
        if (!Array.isArray(p.valore) || p.valore.length !== k) throw new Error(`Servono ${k} numeri per la puntata ${tipo}`);
        const nums = p.valore.map(leggiNumero).sort((a, b) => a - b);
        if (!gruppi[k].has(nums.join("-"))) throw new Error(`Numeri non vicini sul tappeto per ${tipo}: ${nums.map(nomeNum).join(", ")}`);
        return { tipo, importo: imp, valore: nums };
      }
      if (tipo === "linea_alta" && us) return { tipo, importo: imp };
      if (SCELTE[tipo]) {
        if (!SCELTE[tipo].includes(p.valore)) throw new Error(`Scelta non valida per ${tipo}: ${p.valore}`);
        return { tipo, importo: imp, valore: p.valore };
      }
      throw new Error("Tipo di puntata sconosciuto: " + tipo);
    });
  }

  // vincita (puntata compresa) di una puntata con il numero uscito
  function reso(p, n) {
    const zero = n === 0 || n === ZZ;
    const vince = (q) => p.importo * (q + 1);
    switch (p.tipo) {
      case "pieno": return p.valore === n ? vince(35) : 0;
      case "cavallo": case "terzina": case "carre": case "sestina":
        return p.valore.includes(n) ? vince(36 / p.valore.length - 1) : 0;
      case "linea_alta": return [0, ZZ, 1, 2, 3].includes(n) ? vince(6) : 0;
      case "dozzina": return !zero && Math.ceil(n / 12) === Number(p.valore[1]) ? vince(2) : 0;
      case "colonna": return !zero && ((n - 1) % 3) + 1 === Number(p.valore[1]) ? vince(2) : 0;
    }
    // puntate semplici: con lo zero perdono, nella francese torna metà puntata (la partage)
    if (zero) return fr ? Math.floor(p.importo / 2) : 0;
    let ok = false;
    if (p.tipo === "colore") ok = ROSSI.has(n) === (p.valore === "rosso");
    if (p.tipo === "parita") ok = (n % 2 === 0) === (p.valore === "pari");
    if (p.tipo === "meta") ok = (n <= 18) === (p.valore === "basso");
    return ok ? vince(1) : 0;
  }

  const coloreDi = (n) => (n === 0 || n === ZZ ? t("verde", "green") : ROSSI.has(n) ? t("rosso", "red") : t("nero", "black"));
  const nomePuntata = (p, g) => {
    const s = scommesse.find((x) => x.id === p.tipo);
    let v = "";
    if (p.tipo === "pieno") v = " " + nomeNum(p.valore);
    else if (Array.isArray(p.valore)) v = " " + p.valore.map(nomeNum).join("-");
    else if (p.valore !== undefined) v = " " + s.scelte.find((c) => c.id === p.valore).nome[g];
    return s.nome[g].replace(suffisso[g], "") + v;
  };

  const modello = "roulette-" + variante;
  const nomi = {
    eu: t("Roulette europea", "European roulette"),
    fr: t("Roulette francese", "French roulette"),
    us: t("Roulette americana", "American roulette"),
  };
  const regoleComuni = t(
    "Punta su numeri o gruppi di numeri; la pallina sceglie un numero. Pagamenti: pieno 35 a 1, cavallo 17 a 1, terzina 11 a 1, carré 8 a 1, sestina 5 a 1, dozzina e colonna 2 a 1, rosso/nero, pari/dispari e 1-18/19-36 1 a 1.",
    "Bet on numbers or groups of numbers; the ball picks one number. Payouts: straight 35 to 1, split 17 to 1, street 11 to 1, corner 8 to 1, six line 5 to 1, dozen and column 2 to 1, red/black, even/odd and 1-18/19-36 1 to 1.",
  );
  const regoleExtra = {
    eu: t(" Ruota con 37 caselle (0-36): con lo zero perdono tutte le puntate che non lo comprendono.",
          " Wheel with 37 pockets (0-36): on zero every bet not covering it loses."),
    fr: t(" Ruota con 37 caselle (0-36). La partage: se esce lo zero le puntate semplici (colore, pari/dispari, 1-18/19-36) restituiscono metà puntata, arrotondata per difetto.",
          " Wheel with 37 pockets (0-36). La partage: on zero the even-money bets (colour, even/odd, 1-18/19-36) give back half the stake, rounded down."),
    us: t(" Ruota con 38 caselle: 0, 00 e 1-36. Il doppio zero si indica con 37 (o \"00\"). Linea alta 0-00-1-2-3 pagata 6 a 1. Con 0 o 00 perdono le puntate semplici.",
          " Wheel with 38 pockets: 0, 00 and 1-36. Double zero is entered as 37 (or \"00\"). Top line 0-00-1-2-3 pays 6 to 1. On 0 or 00 even-money bets lose."),
  };

  return {
    id: "roulette_" + variante,
    famiglia: "ruote",
    nome: nomi[variante],
    regole: t(regoleComuni.it + regoleExtra[variante].it, regoleComuni.en + regoleExtra[variante].en),
    min: 1,
    max: 500,
    scommesse,

    nuova(rng, puntate) {
      const lista = controlla(puntate, 1, 500);
      const n = rng.int(quantiNumeri);
      const giocate = lista.map((p) => ({ ...p, reso: reso(p, n) }));
      return {
        variante,
        numero: n,
        puntate: giocate,
        puntato: giocate.reduce((s, p) => s + p.importo, 0),
        restituito: giocate.reduce((s, p) => s + p.reso, 0),
        finito: true,
      };
    },
    azioni() { return []; },
    agisci() { throw new Error("Nella roulette non ci sono azioni: la partita è già finita"); },
    vista(stato) {
      const n = stato.numero;
      const c = coloreDi(n);
      const righe = (g) => stato.puntate.map((p) => `${nomePuntata(p, g)}: ${p.importo} → ${p.reso}`).join("; ");
      return {
        zone: [
          { tipo: "ruota", modello, risultato: nomeNum(n) },
          { tipo: "testo", testo: t("Puntate: " + righe("it"), "Bets: " + righe("en")) },
        ],
        messaggio: t(`Uscito ${nomeNum(n)} ${c.it}: restituiti ${stato.restituito} crediti su ${stato.puntato}.`,
                     `${nomeNum(n)} ${c.en}: ${stato.restituito} credits returned out of ${stato.puntato}.`),
      };
    },
    esito(stato) {
      const vinte = stato.puntate.filter((p) => p.reso > p.importo).length;
      const n = nomeNum(stato.numero);
      return {
        puntato: stato.puntato,
        restituito: stato.restituito,
        dettaglio: t(`Uscito ${n}: vinte ${vinte} puntate su ${stato.puntate.length}.`,
                     `Number ${n}: ${vinte} of ${stato.puntate.length} bets won.`),
      };
    },
    strategia() { return null; }, // nessuna decisione da prendere
    rtpTeorico: us ? 36 / 38 : fr ? 36.5 / 37 : 36 / 37,
    puntateProva: [[{ tipo: "colore", importo: 10, valore: "rosso" }]],
  };
}

export default creaRoulette("eu");

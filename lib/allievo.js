// L'allievo AI: un profilo di capacità (modificabile solo dall'editor, entro limiti fissi) e le funzioni
// che decidono le mosse. L'allievo non vede mai più di quello che vedrebbe un giocatore al suo posto:
// riceve solo infoDecisione() dei giochi.
import { rango, seme, nuovoMazzo } from "./carte.js?v=mxp4ajd0";
import { migliore, miglioreOmaha, valuta5 } from "./valutatore.js?v=mxp4ajd0";

// ---------------------------------------------------------------------------------------------
// Lezioni del vecchio baro: si sbloccano con l'esperienza (xp) fatta in palestra e nei tornei
// ---------------------------------------------------------------------------------------------
export const LEZIONI = [
  { id: "strategia_base", xp: 0,
    nome: { it: "La strategia di base", en: "Basic strategy" },
    testo: { it: "Al blackjack ogni mano ha una mossa giusta. Imparala a memoria e smetti di regalare soldi al banco.",
             en: "At blackjack every hand has a right move. Learn it by heart and stop giving money to the house." } },
  { id: "gestione_capitale", xp: 150,
    nome: { it: "Gestire il capitale", en: "Bankroll management" },
    testo: { it: "Mai puntare tutto. Decidi quanta parte del patrimonio rischiare in ogni mano: chi resta al tavolo vince.",
             en: "Never bet it all. Decide how much of your bankroll to risk each hand: whoever stays at the table wins." } },
  { id: "posizione", xp: 400,
    nome: { it: "La posizione al tavolo", en: "Table position" },
    testo: { it: "Al poker chi parla per ultimo sa di più. Gioca poche mani all'inizio e più mani quando sei vicino al mazziere.",
             en: "At poker whoever acts last knows more. Play few hands early and more hands near the dealer button." } },
  { id: "conteggio", xp: 800,
    nome: { it: "Contare le carte", en: "Card counting" },
    testo: { it: "Carte basse uscite +1, carte alte uscite -1. Quando il conto è alto il sabot è ricco di dieci e assi: punta di più.",
             en: "Low cards out +1, high cards out -1. When the count is high the shoe is rich in tens and aces: bet more." } },
  { id: "lettura", xp: 1500,
    nome: { it: "Leggere gli avversari", en: "Reading opponents" },
    testo: { it: "Ricorda chi rilancia sempre e chi molla subito. Contro chi bluffa chiama di più, contro chi è prudente passa.",
             en: "Remember who always raises and who folds at once. Call more against bluffers, fold against tight players." } },
  { id: "bluff", xp: 2500,
    nome: { it: "L'arte del bluff", en: "The art of bluffing" },
    testo: { it: "Un bluff misurato vale più di cento carte buone. Bluffa con pochi avversari e quando nessuno ha mostrato forza.",
             en: "A measured bluff is worth more than a hundred good cards. Bluff against few opponents when nobody showed strength." } },
];
export const lezioniSbloccate = (xp) => LEZIONI.filter((l) => xp >= l.xp).map((l) => l.id);

// ---------------------------------------------------------------------------------------------
// Profilo: struttura, valori di partenza e controllo (il server rifiuta tutto quello che non è qui)
// ---------------------------------------------------------------------------------------------
export const BANCO_CARTE = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "A"]; // carta del banco (T = 10/J/Q/K)
export const MOSSE_BJ = ["C", "S", "D", "X", "P"]; // Carta, Sto, Raddoppio (o carta), raddoppio o sto (X), dividi (P)
export const DURI = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
export const MORBIDI = [13, 14, 15, 16, 17, 18, 19, 20];
export const COPPIE = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "A"];

function riga(fn) { const o = {}; for (const b of BANCO_CARTE) o[b] = fn(b === "T" ? 10 : b === "A" ? 11 : Number(b)); return o; }

// Strategia di base: 6 mazzi, banco fermo su 17, raddoppio dopo split ammesso
export function tabellaBase() {
  const duri = {}, morbidi = {}, coppie = {};
  for (const t of DURI) duri[t] = riga((d) => {
    if (t <= 8) return "C";
    if (t === 9) return d >= 3 && d <= 6 ? "D" : "C";
    if (t === 10) return d <= 9 ? "D" : "C";
    if (t === 11) return "D";
    if (t === 12) return d >= 4 && d <= 6 ? "S" : "C";
    if (t <= 16) return d <= 6 ? "S" : "C";
    return "S";
  });
  for (const t of MORBIDI) morbidi[t] = riga((d) => {
    if (t <= 14) return d >= 5 && d <= 6 ? "D" : "C";
    if (t <= 16) return d >= 4 && d <= 6 ? "D" : "C";
    if (t === 17) return d >= 3 && d <= 6 ? "D" : "C";
    if (t === 18) return d >= 3 && d <= 6 ? "X" : d <= 8 ? "S" : "C";
    return "S";
  });
  for (const c of COPPIE) coppie[c] = riga((d) => {
    if (c === "A" || c === "8") return "P";
    if (c === "T") return "S";
    if (c === "9") return d === 7 || d >= 10 ? "S" : "P";
    if (c === "7") return d <= 7 ? "P" : "C";
    if (c === "6") return d <= 6 ? "P" : "C";
    if (c === "5") return d <= 9 ? "D" : "C";
    if (c === "4") return d === 5 || d === 6 ? "P" : "C";
    return d <= 7 ? "P" : "C"; // 2 e 3
  });
  return { duri, morbidi, coppie };
}

export const CONDIZIONI = ["conteggio_vero", "gettoni_bui", "forza_mano", "avversari_attivi", "piatto_bui", "aggressivita_avversari"];
export const OPERATORI = [">", "<", "="];
export const AZIONI_REGOLA = ["rilancia", "chiama", "passa", "punta_doppio", "punta_minimo", "bluff", "tutto"];

export function profiloBase(nome = "Versione 1") {
  return {
    nome,
    carattere: { aggressivita: 50, bluff: 15, prudenza: 50, capitale: 3 },
    blackjack: { tabella: tabellaBase(), conteggio: false, scalaPuntate: 4 },
    poker: { soglie: { presto: 15, medio: 22, tardi: 35, bui: 28 }, rilancioForte: 70 },
    regole: [],
    appunti: "",
  };
}

const intero = (v, min, max, campo) => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error("valore_non_valido:" + campo);
  return Math.max(min, Math.min(max, Math.round(n)));
};
function soloChiavi(obj, ammesse, dove) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("struttura_non_valida:" + dove);
  for (const k of Object.keys(obj)) if (!ammesse.includes(k)) throw new Error("campo_non_ammesso:" + dove + "." + k);
}

// Controlla un profilo arrivato dall'editor e ne restituisce una copia pulita. Lancia Error se c'è qualcosa di non ammesso.
export function validaProfilo(p) {
  soloChiavi(p, ["nome", "carattere", "blackjack", "poker", "regole", "appunti"], "profilo");
  const nome = String(p.nome || "").trim().slice(0, 30);
  if (!nome) throw new Error("valore_non_valido:nome");
  soloChiavi(p.carattere, ["aggressivita", "bluff", "prudenza", "capitale"], "carattere");
  const carattere = {
    aggressivita: intero(p.carattere.aggressivita, 0, 100, "aggressivita"),
    bluff: intero(p.carattere.bluff, 0, 100, "bluff"),
    prudenza: intero(p.carattere.prudenza, 0, 100, "prudenza"),
    capitale: intero(p.carattere.capitale, 1, 20, "capitale"),
  };
  soloChiavi(p.blackjack, ["tabella", "conteggio", "scalaPuntate"], "blackjack");
  soloChiavi(p.blackjack.tabella, ["duri", "morbidi", "coppie"], "tabella");
  const tab = { duri: {}, morbidi: {}, coppie: {} };
  for (const [parte, righe] of [["duri", DURI], ["morbidi", MORBIDI], ["coppie", COPPIE]]) {
    const src = p.blackjack.tabella[parte];
    soloChiavi(src, righe.map(String), "tabella." + parte);
    for (const r of righe) {
      soloChiavi(src[r], BANCO_CARTE, `tabella.${parte}.${r}`);
      tab[parte][r] = {};
      for (const b of BANCO_CARTE) {
        const m = src[r][b];
        if (!MOSSE_BJ.includes(m) || (m === "P" && parte !== "coppie")) throw new Error(`valore_non_valido:tabella.${parte}.${r}.${b}`);
        tab[parte][r][b] = m;
      }
    }
  }
  const blackjack = { tabella: tab, conteggio: !!p.blackjack.conteggio, scalaPuntate: intero(p.blackjack.scalaPuntate, 1, 8, "scalaPuntate") };
  soloChiavi(p.poker, ["soglie", "rilancioForte"], "poker");
  soloChiavi(p.poker.soglie, ["presto", "medio", "tardi", "bui"], "soglie");
  const poker = {
    soglie: Object.fromEntries(["presto", "medio", "tardi", "bui"].map((k) => [k, intero(p.poker.soglie[k], 1, 100, "soglie." + k)])),
    rilancioForte: intero(p.poker.rilancioForte, 30, 100, "rilancioForte"),
  };
  if (!Array.isArray(p.regole) || p.regole.length > 12) throw new Error("valore_non_valido:regole");
  const regole = p.regole.map((r, i) => {
    soloChiavi(r, ["se", "allora"], "regole." + i);
    soloChiavi(r.se, ["cosa", "op", "valore"], "regole." + i + ".se");
    if (!CONDIZIONI.includes(r.se.cosa) || !OPERATORI.includes(r.se.op) || !AZIONI_REGOLA.includes(r.allora))
      throw new Error("valore_non_valido:regole." + i);
    return { se: { cosa: r.se.cosa, op: r.se.op, valore: intero(r.se.valore, -100, 1000, "regole") }, allora: r.allora };
  });
  // appunti: le lezioni scritte dal maestro o dalla sua IA (solo testo, non cambiano le regole dei giochi)
  const appunti = String(p.appunti || "").slice(0, 3000);
  return { nome, carattere, blackjack, poker, regole, appunti };
}

// ---------------------------------------------------------------------------------------------
// Regole "se... allora..."
// ---------------------------------------------------------------------------------------------
function applicaRegole(profilo, valori, ammesse) {
  for (const r of profilo.regole || []) {
    const v = valori[r.se.cosa];
    if (v === undefined || v === null) continue;
    const ok = r.se.op === ">" ? v > r.se.valore : r.se.op === "<" ? v < r.se.valore : Math.round(v) === r.se.valore;
    if (ok && (!ammesse || ammesse.includes(r.allora))) return r.allora;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Blackjack
// ---------------------------------------------------------------------------------------------
const valoreHiLo = (c) => ("23456".includes(c[0]) ? 1 : "TJQKA".includes(c[0]) ? -1 : 0);
export function conteggio(carteUscite, mazziTotali = 6) {
  const corrente = (carteUscite || []).reduce((s, c) => s + (c === "??" ? 0 : valoreHiLo(c)), 0);
  const rimasti = Math.max(0.5, mazziTotali - (carteUscite || []).length / 52);
  return { corrente, vero: corrente / rimasti };
}

const cartaBanco = (c) => ("TJQK".includes(c[0]) ? "T" : c[0]);

// Mossa dell'allievo al blackjack. info = infoDecisione(stato) del gioco.
export function mossaBlackjack(profilo, info) {
  const tab = profilo.blackjack.tabella;
  const b = cartaBanco(info.cartaBanco);
  let m;
  if (info.coppia && info.azioni.includes("divido")) m = tab.coppie[cartaBanco(info.mie[0])]?.[b];
  if (!m || (m === "P" && !info.azioni.includes("divido"))) {
    if (info.morbido && info.totale >= 13 && info.totale <= 20) m = tab.morbidi[info.totale]?.[b];
    else if (info.totale <= 17) m = tab.duri[Math.max(5, info.totale)]?.[b];
    else m = "S";
  }
  if (m === "P") return "divido";
  if (m === "D") return info.azioni.includes("raddoppio") ? "raddoppio" : "carta";
  if (m === "X") return info.azioni.includes("raddoppio") ? "raddoppio" : "sto";
  if (m === "C") return info.totale >= 21 ? "sto" : "carta";
  return "sto";
}

// Quanto punta l'allievo (blackjack e giochi senza decisioni). lezioni = id sbloccati.
export function puntata(profilo, saldo, lezioni, opzioni = {}) {
  const { min = 1, max = 500, carteUscite = null, mazzi = 6 } = opzioni;
  const quota = lezioni.includes("gestione_capitale") ? profilo.carattere.capitale : 2;
  let unita = Math.max(min, Math.floor((saldo * quota) / 100));
  let fattore = 1;
  let vero = null;
  if (carteUscite && profilo.blackjack.conteggio && lezioni.includes("conteggio")) {
    vero = conteggio(carteUscite, mazzi).vero;
    fattore = Math.max(1, Math.min(profilo.blackjack.scalaPuntate, Math.floor(vero)));
  }
  const r = applicaRegole(profilo, { conteggio_vero: vero }, ["punta_doppio", "punta_minimo"]);
  if (r === "punta_doppio") fattore *= 2;
  if (r === "punta_minimo") { unita = min; fattore = 1; }
  return Math.max(min, Math.min(max, saldo, unita * fattore));
}

// ---------------------------------------------------------------------------------------------
// Poker (e giochi tra giocatori)
// ---------------------------------------------------------------------------------------------
// Forza preflop Texas Hold'em: formula di Chen riportata a 0..100
function chen(c1, c2) {
  const p = (r) => (r === 14 ? 10 : r === 13 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r / 2);
  let [a, b] = [rango(c1), rango(c2)].sort((x, y) => y - x);
  let pt = p(a);
  if (a === b) pt = Math.max(5, pt * 2);
  if (seme(c1) === seme(c2)) pt += 2;
  const gap = a - b - 1;
  if (a !== b) {
    pt -= gap <= 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
    if (gap <= 1 && a < 12) pt += 1;
  }
  return Math.max(0, Math.min(100, ((pt + 1.5) / 21.5) * 100));
}

// Probabilità di vincere stimata con simulazioni (Hold'em e Omaha) contro "avversari" mani a caso
export function equita(mie, tavolo, avversari, variante, rng, prove = 250) {
  const usate = new Set([...mie, ...tavolo]);
  const resto = nuovoMazzo(1).filter((c) => !usate.has(c));
  const quante = variante === "poker_omaha" ? 4 : 2;
  let vinte = 0;
  for (let i = 0; i < prove; i++) {
    const m = resto.slice();
    // estrazioni parziali di Fisher-Yates
    const pesca = () => { const j = Math.floor(rng.num() * m.length); const c = m[j]; m[j] = m[m.length - 1]; m.pop(); return c; };
    const board = tavolo.slice();
    while (board.length < 5) board.push(pesca());
    const mio = variante === "poker_omaha" ? miglioreOmaha(mie, board).punteggio : migliore([...mie, ...board]).punteggio;
    let meglio = true, pari = 0;
    for (let a = 0; a < avversari && meglio; a++) {
      const loro = [];
      for (let k = 0; k < quante; k++) loro.push(pesca());
      const s = variante === "poker_omaha" ? miglioreOmaha(loro, board).punteggio : migliore([...loro, ...board]).punteggio;
      if (s > mio) meglio = false; else if (s === mio) pari++;
    }
    if (meglio) vinte += pari ? 1 / (pari + 1) : 1;
  }
  return (vinte / prove) * 100;
}

// Forza della mano 0..100 per ogni variante
export function forzaMano(info, rng) {
  const avv = Math.max(1, (info.attivi || 2) - 1);
  const v = info.variante;
  if (v === "poker_holdem" || v === "poker_omaha") {
    if (info.tavolo.length === 0) {
      if (v === "poker_holdem") return chen(info.mie[0], info.mie[1]);
      // Omaha preflop: coppie alte, stesso seme, carte vicine
      const r = info.mie.map(rango).sort((a, b) => b - a);
      let pt = r.reduce((s, x) => s + x, 0) - 20;
      if (new Set(r).size < 4) pt += 8;
      const semi = info.mie.map(seme);
      if (new Set(semi).size <= 2) pt += 6;
      if (r[0] - r[3] <= 4) pt += 6;
      return Math.max(0, Math.min(100, pt * 2));
    }
    return equita(info.mie, info.tavolo, Math.min(avv, 4), v, rng, 200);
  }
  // 5 carte coperte e stud: categoria della mano attuale
  const proprie = info.mie || [];
  if (proprie.length >= 5) {
    const m = migliore(proprie);
    const base = [20, 45, 62, 75, 82, 86, 92, 97, 99, 100][m.categoria];
    const assoAlto = m.categoria === 0 && proprie.some((c) => rango(c) === 14) ? 6 : 0;
    return Math.max(0, base - (avv - 1) * 4 + assoAlto);
  }
  // poche carte (stud all'inizio): coppie e carte alte
  const r = proprie.map(rango).sort((a, b) => b - a);
  const coppia = new Set(r).size < r.length;
  return Math.max(0, Math.min(100, (coppia ? 55 + r[0] : r[0] * 3) - (avv - 1) * 3));
}

// Scelta delle carte da cambiare nel poker a 5 carte
export function carteDaCambiare(mie) {
  const r = mie.map(rango);
  const cont = {};
  for (const x of r) cont[x] = (cont[x] || 0) + 1;
  const m = valuta5(mie);
  if (m.categoria >= 4) return []; // scala, colore o meglio: servito
  const multiple = mie.filter((c) => cont[rango(c)] >= 2);
  if (multiple.length) return mie.filter((c) => cont[rango(c)] < 2);
  for (const s of ["S", "H", "D", "C"]) {
    const stesso = mie.filter((c) => seme(c) === s);
    if (stesso.length === 4) return mie.filter((c) => seme(c) !== s);
  }
  // tiene le due carte più alte (o l'asso con un'altra alta)
  const ord = [...mie].sort((a, b) => rango(b) - rango(a));
  return ord.slice(2);
}

// memoria: { [idAvversario]: { mani, giocate, rilanci } } (solo con la lezione "lettura")
export function mossaTavolo(profilo, info, lezioni, rng, memoria = {}) {
  const az = info.azioni || [];
  const has = (x) => az.includes(x);
  const car = profilo.carattere;
  // baccarat tra giocatori e chemin de fer: poche scelte
  if (info.variante === "chemin_de_fer" || info.variante === "baccarat_banque") {
    if (has("carta") && has("stai")) {
      const tot = info.punti ?? 5;
      if (tot <= 4) return { id: "carta" };
      if (tot >= 6) return { id: "stai" };
      return { id: car.prudenza >= 50 ? "stai" : "carta" };
    }
    if (has("banco") && has("passa")) return { id: car.prudenza > 70 ? "passa" : "banco" };
    const primo = az.find((x) => !["passa", "fold"].includes(x)) || az[0];
    return { id: primo };
  }
  if (has("cambia")) return { id: "cambia", carte: carteDaCambiare(info.mie) };

  const forza = forzaMano(info, rng);
  const bui = Math.max(1, info.buioGrande || info.rilancioMin || 1);
  const preflop = (info.tavolo || []).length === 0 && info.variante !== "poker_draw5" && info.variante !== "poker_stud7";
  // lettura degli avversari
  let aggressivitaAvv = 50;
  if (lezioni.includes("lettura")) {
    const vals = (info.avversari || []).map((a) => memoria[a.id]).filter((x) => x && x.mani >= 5);
    if (vals.length) aggressivitaAvv = (vals.reduce((s, x) => s + x.rilanci / Math.max(1, x.giocate), 0) / vals.length) * 100;
  }
  const valori = {
    forza_mano: forza, gettoni_bui: info.gettoni / bui, avversari_attivi: (info.attivi || 2) - 1,
    piatto_bui: info.piatto / bui, aggressivita_avversari: aggressivitaAvv,
  };
  const regola = applicaRegole(profilo, valori, AZIONI_REGOLA);

  const daChiamare = info.daChiamare || 0;
  const oddsPiatto = daChiamare > 0 ? (daChiamare / (info.piatto + daChiamare)) * 100 : 0;
  // soglia preflop per posizione (senza la lezione la posizione non conta)
  const pos = lezioni.includes("posizione") ? info.posizione || "medio" : "medio";
  const sogliaGioco = 100 - (profilo.poker.soglie[pos] ?? 22) * 1.6;
  const margine = (car.prudenza - 50) / 5 - (aggressivitaAvv - 50) / 10;

  const rilancia = (molt) => {
    const id = has("raise") ? "raise" : has("bet") ? "bet" : null;
    if (!id) return has("call") ? { id: "call" } : { id: "check" };
    const a = (info.limiti || {})[id] || {};
    const min = a.min ?? info.rilancioMin ?? bui;
    const max = a.max ?? info.gettoni;
    const voluto = Math.round(Math.max(min, (info.piatto + daChiamare) * molt * (0.5 + car.aggressivita / 100)));
    if (voluto >= max && has("allin")) return { id: "allin" };
    return { id, importo: Math.min(max, voluto) };
  };
  const chiamaOPassa = () => (daChiamare === 0 ? (has("check") ? { id: "check" } : { id: "call" }) : has("call") ? { id: "call" } : { id: "fold" });
  const lascia = () => (daChiamare === 0 && has("check") ? { id: "check" } : { id: "fold" });

  if (regola === "passa") return lascia();
  if (regola === "chiama") return chiamaOPassa();
  if (regola === "rilancia") return rilancia(0.75);
  if (regola === "tutto" && has("allin")) return { id: "allin" };
  if (regola === "bluff" && lezioni.includes("bluff")) return rilancia(0.6);

  if (preflop) {
    if (forza < sogliaGioco - margine) return lascia();
    if (forza >= profilo.poker.rilancioForte) return rilancia(1);
    return chiamaOPassa();
  }
  // dopo il flop: equità contro odds del piatto
  if (forza >= profilo.poker.rilancioForte + 10 - car.aggressivita / 10) return rilancia(0.7);
  // bluff misurato
  if (lezioni.includes("bluff") && daChiamare === 0 && (info.attivi || 2) <= 3 && rng.num() * 100 < car.bluff * 0.5) return rilancia(0.5);
  if (daChiamare === 0) return has("check") ? { id: "check" } : chiamaOPassa();
  if (forza > oddsPiatto + margine) return chiamaOPassa();
  return lascia();
}

// Aggiorna la memoria sugli avversari a partire dalla storia della mano
export function ricordaMano(memoria, azioniMano) {
  const visti = new Set();
  for (const a of azioniMano || []) {
    const m = (memoria[a.id] ||= { mani: 0, giocate: 0, rilanci: 0 });
    if (!visti.has(a.id)) { m.mani++; visti.add(a.id); }
    if (["call", "bet", "raise", "allin"].includes(a.azione)) m.giocate++;
    if (["bet", "raise", "allin"].includes(a.azione)) m.rilanci++;
  }
  return memoria;
}

// Profili dei bot (tornei e tavoli liberi), usati se il tavolo non ha una sua strategiaBot
export function profiloBot(livello) {
  const p = profiloBase("bot");
  if (livello === "principiante") Object.assign(p.carattere, { aggressivita: 25, bluff: 5, prudenza: 15 }), (p.poker.soglie = { presto: 45, medio: 50, tardi: 55, bui: 55 });
  if (livello === "esperto") Object.assign(p.carattere, { aggressivita: 55, bluff: 15, prudenza: 55 });
  if (livello === "squalo") Object.assign(p.carattere, { aggressivita: 75, bluff: 30, prudenza: 45 }), (p.poker.soglie = { presto: 12, medio: 20, tardi: 40, bui: 30 });
  return p;
}
export const LEZIONI_BOT = { principiante: ["strategia_base"], esperto: ["strategia_base", "gestione_capitale", "posizione"], squalo: LEZIONI.map((l) => l.id) };

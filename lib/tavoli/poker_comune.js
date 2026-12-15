// Motore comune dei quattro poker tra giocatori (Texas Hold'em, Omaha, 5 carte coperte, Stud a 7 carte).
// Ogni file di gioco (poker_holdem.js, ...) chiama creaPoker(config) e esporta l'oggetto del contratto.
// I gettoni si spostano solo tra i giocatori: niente commissioni, la somma resta sempre uguale.
// Distribuzione (utile per le prove con carte decise): il mazzo si usa dalla cima (indice 0);
// le carte iniziali vanno a blocchi, giocatore per giocatore, a partire dal primo dopo il mazziere;
// poi le carte comuni (o le carte delle strade dello stud, una per giocatore nello stesso ordine).
import { mazzoMescolato, rango, seme } from "../carte.js?v=mxp4n2ul";
import { valuta5, migliore, miglioreOmaha } from "../valutatore.js?v=mxp4n2ul";

const T = (it, en) => ({ it, en });
const NOMI = {
  fold: T("Lascia", "Fold"), check: T("Passo", "Check"), call: T("Vedo", "Call"), bet: T("Punto", "Bet"),
  raise: T("Rilancio", "Raise"), allin: T("Tutti i gettoni", "All-in"), cambia: T("Cambia carte", "Draw"),
  stai: T("Servito", "Stand pat"), sb: T("Buio piccolo", "Small blind"), bb: T("Buio grande", "Big blind"),
  ante: T("Ante", "Ante"), bringin: T("Bring-in", "Bring-in"),
};
const FASI_NOME = {
  preflop: T("Prima del flop", "Preflop"), flop: T("Flop", "Flop"), turn: T("Turn", "Turn"), river: T("River", "River"),
  apertura: T("Primo giro di puntate", "First betting round"), cambio: T("Cambio delle carte", "Draw"),
  finale: T("Secondo giro di puntate", "Second betting round"), terza: T("Terza carta", "Third street"),
  quarta: T("Quarta carta", "Fourth street"), quinta: T("Quinta carta", "Fifth street"), sesta: T("Sesta carta", "Sixth street"),
  settima: T("Settima carta", "Seventh street"),
};
const ORDINE_SEMI_STUD = { C: 0, D: 1, H: 2, S: 3 }; // bring-in: a parità di valore paga il seme più basso

const clona = (x) => structuredClone(x);
const intero = (n, nome) => {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0 || Math.floor(v) !== v) throw new Error(nome + " deve essere un numero intero non negativo");
  return v;
};

// ---------------------------------------------------------------- forza delle mani (per i bot)
function chen(a, b) {
  const va = (r) => (r === 14 ? 10 : r === 13 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r / 2);
  const ra = rango(a), rb = rango(b);
  const hi = Math.max(ra, rb), lo = Math.min(ra, rb);
  let p = va(hi);
  if (ra === rb) return Math.max(5, p * 2);
  if (seme(a) === seme(b)) p += 2;
  const gap = hi - lo - 1;
  p -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
  if (gap <= 1 && hi < 12) p += 1;
  return Math.ceil(p);
}
const BASE_CAT = [14, 40, 60, 72, 80, 85, 92, 97, 99, 100];

function progetti(proprie, comuni) {
  // bonus per progetti di colore o scala (contano solo se usano almeno una carta propria)
  const tutte = [...proprie, ...comuni];
  let bonus = 0;
  for (const s of "SHDC") {
    const n = tutte.filter((c) => seme(c) === s).length;
    if (n === 4 && proprie.some((c) => seme(c) === s)) { bonus += 14; break; }
  }
  const r = new Set(tutte.map(rango));
  if (r.has(14)) r.add(1);
  for (let lo = 1; lo <= 10; lo++) {
    let n = 0;
    for (let k = 0; k < 5; k++) if (r.has(lo + k)) n++;
    if (n === 4) { bonus += 8; break; }
  }
  return bonus;
}

// Forza 0..100 della mano di chi decide (solo con le informazioni di infoDecisione)
export function forzaPoker(info) {
  const v = info.variante, mie = info.mie || [], tav = info.tavolo || [];
  const avv = Math.max(1, (info.attivi || 2) - 1);
  let f;
  if (v === "poker_holdem" && tav.length === 0) f = Math.max(0, chen(mie[0], mie[1])) * 5 + 5;
  else if (v === "poker_omaha" && tav.length === 0) {
    const r = mie.map(rango).sort((a, b) => b - a);
    let pt = r.reduce((s, x) => s + x, 0) - 22;
    const coppie = r.length - new Set(r).size;
    pt += coppie * 6 + (r[0] === r[1] && r[0] >= 11 ? 10 : 0);
    const semi = {};
    for (const c of mie) semi[seme(c)] = (semi[seme(c)] || 0) + 1;
    pt += Object.values(semi).filter((n) => n >= 2).length * 4;
    if (r[0] - r[3] <= 4) pt += 5;
    f = Math.max(0, Math.min(100, pt * 2.2));
  } else if (v === "poker_holdem" || v === "poker_omaha") {
    const m = v === "poker_omaha" ? miglioreOmaha(mie, tav) : migliore([...mie, ...tav]);
    f = BASE_CAT[m.categoria];
    // la mano la fa il tavolo da solo?
    const soloTavolo = tav.length >= 5 ? migliore(tav).categoria : categoriaParziale(tav);
    if (v === "poker_holdem" && m.categoria <= soloTavolo) f = 18;
    else if (m.categoria === 1) {
      const altaTavolo = Math.max(...tav.map(rango));
      const conteggi = {};
      for (const c of [...mie, ...tav]) conteggi[rango(c)] = (conteggi[rango(c)] || 0) + 1;
      const rc = Number(Object.keys(conteggi).find((k) => conteggi[k] === 2));
      if (rc >= altaTavolo) f += 10;
      else if (rc < altaTavolo - 3) f -= 8;
    }
    if (tav.length < 5) f += progetti(v === "poker_omaha" ? mie.slice(0, 4) : mie, tav) * (m.categoria <= 1 ? 1 : 0.4);
  } else {
    // draw5 e stud: carte proprie (più eventuale carta comune dello stud)
    const tutte = [...mie, ...tav];
    if (tutte.length >= 5) {
      const m = migliore(tutte);
      f = BASE_CAT[m.categoria];
      if (m.categoria === 0 && tutte.some((c) => rango(c) === 14)) f += 6;
      if (m.categoria === 1 && Number(Object.entries(contaRanghi(tutte)).find((x) => x[1] === 2)?.[0]) >= 11) f += 8;
      if (v === "poker_draw5" && info.fase === "apertura") f += progetti(mie, []) * 0.8;
      if (v === "poker_stud7" && tutte.length < 7) f += progetti(mie, []) * 0.6;
    } else {
      const r = tutte.map(rango).sort((a, b) => b - a);
      const cop = new Set(r).size < r.length;
      const stessoSeme = new Set(tutte.map(seme)).size === 1;
      f = cop ? 50 + r[0] * 2 : r[0] * 2.6 + (stessoSeme ? 10 : 0) + (r[0] - r[r.length - 1] <= 4 ? 6 : 0);
    }
    // stud: carte scoperte minacciose degli avversari
    if (v === "poker_stud7") {
      for (const vis of Object.values(info.visibili || {})) if (categoriaParziale(vis) >= 1 && categoriaParziale(vis) >= categoriaParziale(tutte)) f -= 6;
    }
  }
  f -= (avv - 1) * 4;
  return Math.max(0, Math.min(100, f));
}
const contaRanghi = (carte) => { const c = {}; for (const x of carte) c[rango(x)] = (c[rango(x)] || 0) + 1; return c; };
// categoria con meno di 5 carte: 0 carta alta, 1 coppia, 2 doppia coppia, 3 tris, 7 poker
function categoriaParziale(carte) {
  const n = Object.values(contaRanghi(carte)).sort((a, b) => b - a);
  if (!n.length) return 0;
  if (n[0] >= 4) return 7;
  if (n[0] === 3) return n[1] >= 2 ? 6 : 3;
  if (n[0] === 2) return n[1] === 2 ? 2 : 1;
  return 0;
}
// punteggio delle carte scoperte nello stud (chi parla per primo): gruppi e poi valori
function punteggioScoperte(carte) {
  const g = Object.entries(contaRanghi(carte)).map(([k, n]) => [Number(k), n]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  let p = categoriaParziale(carte);
  for (const [k] of g) p = p * 15 + k;
  for (let i = g.length; i < 4; i++) p *= 15;
  return p;
}

// Carte da scartare nel poker a 5 carte
export function scartiDraw(mie, livello = "esperto", rng = null) {
  const m = valuta5(mie);
  const cont = contaRanghi(mie);
  if (m.categoria >= 4 && m.categoria !== 7) return [];
  if (m.categoria === 7 || m.categoria === 6) return [];
  if (m.categoria >= 1) return mie.filter((c) => cont[rango(c)] < 2).slice(0, 3)
    .filter((c) => !(livello === "principiante" && rango(c) === 14 && m.categoria === 1)); // il principiante tiene l'asso
  for (const s of "SHDC") {
    const stesso = mie.filter((c) => seme(c) === s);
    if (stesso.length === 4) return mie.filter((c) => seme(c) !== s);
  }
  // quattro carte di scala aperta
  const ord = [...mie].sort((a, b) => rango(a) - rango(b));
  for (const fuori of ord) {
    const resto = ord.filter((c) => c !== fuori).map(rango);
    if (new Set(resto).size === 4 && resto[3] - resto[0] === 3 && livello !== "principiante") return [fuori];
  }
  if (livello === "squalo" && rng && rng.num() < 0.06) return []; // finto servito (bluff)
  const alte = [...mie].sort((a, b) => rango(b) - rango(a));
  if (rango(alte[0]) === 14 && livello !== "principiante") return alte.slice(1); // tiene l'asso e ne cambia 4
  return alte.slice(2);
}

// Decisione di un bot. principiante: gioca molte mani e chiama troppo; esperto: mani buone, rilancia le forti;
// squalo: aggressivo, attento alla posizione, bluff misurati.
export function strategiaPoker(info, livello, rng) {
  const az = info.azioni || [];
  const has = (x) => az.includes(x);
  if (has("cambia")) return { id: "cambia", carte: scartiDraw(info.mie, livello, rng) };
  const r = () => (rng ? rng.num() : Math.random());
  let f = forzaPoker(info);
  const rumore = livello === "principiante" ? 18 : livello === "squalo" ? 7 : 5;
  f += (r() * 2 - 1) * rumore;
  const pos = info.posizione;
  if (livello === "squalo") f += pos === "tardi" ? 8 : pos === "presto" ? -6 : 0;
  if (livello === "esperto") f += pos === "tardi" ? 3 : pos === "presto" ? -3 : 0;
  const bb = Math.max(1, info.buioGrande || 1);
  const daCh = info.daChiamare || 0;
  const piatto = info.piatto || 0;
  const odds = daCh > 0 ? (daCh / (piatto + daCh)) * 100 : 0;
  const inizio = ["preflop", "apertura", "terza"].includes(info.fase);
  const lascia = () => (daCh === 0 && has("check") ? { id: "check" } : has("fold") ? { id: "fold" } : { id: has("check") ? "check" : "call" });
  const chiama = () => (daCh === 0 ? (has("check") ? { id: "check" } : { id: "call" }) : has("call") ? { id: "call" } : lascia());
  const punta = (frazione) => {
    const id = has("raise") ? "raise" : has("bet") ? "bet" : null;
    if (!id) return has("allin") && f > 90 ? { id: "allin" } : chiama();
    const lim = (info.limiti || {})[id] || {};
    const min = lim.min ?? bb, max = lim.max ?? info.gettoni;
    // importo = totale del giro: il minimo più una parte del piatto
    const voluto = Math.round(min + frazione * (piatto + daCh) * 0.6);
    if (voluto >= max) return has("allin") ? { id: "allin" } : { id, importo: max };
    return { id, importo: Math.max(min, voluto) };
  };
  if (livello === "principiante") {
    if (f > 88 && r() < 0.6) return punta(0.5);
    if (daCh === 0) return r() < 0.12 ? punta(0.3) : chiama();
    if (f > 22 || r() < 0.45 || daCh <= bb) return chiama();
    return lascia();
  }
  if (livello === "esperto") {
    if (inizio) {
      if (f >= 72) return punta(inizio && info.variante !== "poker_stud7" ? 1 : 0.7);
      if (f >= 45 || (daCh <= bb && f >= 35) || daCh === 0) return chiama();
      return lascia();
    }
    if (f >= 78) return punta(0.66);
    if (daCh === 0) return chiama();
    if (f >= odds + 12) return chiama();
    return lascia();
  }
  // squalo
  const pochi = (info.attivi || 2) <= 3;
  if (inizio) {
    if (f >= 66) return punta(1.1);
    if (pos === "tardi" && daCh <= bb && r() < 0.35) return punta(0.8); // furto dei bui
    if (f >= 42 || daCh === 0) return chiama();
    return lascia();
  }
  if (f >= 90 && info.gettoni <= piatto * 1.5 && has("allin")) return { id: "allin" };
  if (f >= 74) return punta(0.75);
  if (daCh === 0 && pochi && r() < 0.2) return punta(0.5); // bluff misurato
  if (daCh === 0) return chiama();
  if (f >= odds + 6) return chiama();
  return lascia();
}

// ---------------------------------------------------------------- motore
export function creaPoker(conf) {
  // conf: { id, nome, regole, carte, tipo: "comuni"|"draw"|"stud", limite: "no"|"pot", forzate: "bui"|"bringin", valuta, maxScarto }
  const STRADE = conf.tipo === "comuni" ? ["preflop", "flop", "turn", "river"] : conf.tipo === "draw" ? ["apertura", "cambio", "finale"] : ["terza", "quarta", "quinta", "sesta", "settima"];

  const idx = (t, id) => t.giocatori.findIndex((g) => g.id === id);
  const inGioco = (g) => g.inMano && !g.fold;
  const puoAgire = (g) => inGioco(g) && !g.allin;
  const deveAgire = (t, g) => puoAgire(g) && (!g.haAgito || g.giro < t.corrente);
  const piatto = (t) => t.giocatori.reduce((s, g) => s + g.investito, 0);
  const n = (t) => t.giocatori.length;
  const pesca = (t, rng) => {
    if (!t.mazzo.length) { // poker a 5 carte con molti giocatori: si rimescolano gli scarti
      t.mazzo = t.scarti.splice(0);
      if (rng) rng.mescola(t.mazzo);
    }
    return t.mazzo.shift();
  };
  // indici dei giocatori in mano a partire dal primo dopo il mazziere (il mazziere per ultimo)
  const ordine = (t, filtro = (g) => g.inMano) => {
    const out = [];
    const b = Math.max(0, idx(t, t.bottone));
    for (let k = 1; k <= n(t); k++) { const i = (b + k) % n(t); if (filtro(t.giocatori[i])) out.push(i); }
    return out;
  };
  const prossimo = (t, da) => {
    for (let k = 0; k < n(t); k++) { const i = (da + k) % n(t); if (deveAgire(t, t.giocatori[i])) return i; }
    return -1;
  };
  const registra = (t, g, azione, importo) => { g.ultima = azione; t.azioniMano.push({ id: g.id, azione, importo }); };
  const metti = (t, g, q) => {
    q = Math.max(0, Math.min(q, g.gettoni));
    g.gettoni -= q; g.giro += q; g.investito += q;
    if (g.gettoni === 0 && g.inMano) g.allin = true;
    return q;
  };

  function nuovoGiro(t) {
    for (const g of t.giocatori) { g.giro = 0; g.haAgito = false; g.visto = 0; }
    t.corrente = 0; t.dim = t.opz.buioGrande; t.livelloCompleto = 0;
  }

  function limiti(t, g) {
    const tot = g.giro + g.gettoni;
    const puoRil = !g.haAgito || g.visto < t.livelloCompleto;
    let maxTo = tot;
    if (conf.limite === "pot") maxTo = Math.min(tot, t.corrente + piatto(t) + (t.corrente - g.giro));
    const minTo = t.corrente === 0 ? Math.max(1, t.opz.buioGrande) : t.corrente + Math.max(1, t.dim);
    return { tot, puoRil, maxTo, minTo };
  }

  function azioniGiocatore(t, id) {
    if (t.finita || turno(t) !== id) return [];
    const g = t.giocatori[idx(t, id)];
    if (t.fase === "cambio") {
      return [{ id: "cambia", nome: NOMI.cambia, carte: true, max: maxScarto(g.carte) }, { id: "stai", nome: NOMI.stai }];
    }
    const out = [];
    const daCh = t.corrente - g.giro;
    if (daCh > 0) out.push({ id: "fold", nome: NOMI.fold }, { id: "call", nome: NOMI.call, min: Math.min(daCh, g.gettoni), max: Math.min(daCh, g.gettoni) });
    else out.push({ id: "check", nome: NOMI.check });
    const L = limiti(t, g);
    if (L.puoRil && L.tot > t.corrente) {
      if (L.minTo < L.tot && L.minTo <= L.maxTo) out.push({ id: t.corrente === 0 ? "bet" : "raise", nome: t.corrente === 0 ? NOMI.bet : NOMI.raise, min: L.minTo, max: L.maxTo });
      if (L.tot <= L.maxTo) out.push({ id: "allin", nome: NOMI.allin, min: L.tot, max: L.tot });
    } else if (daCh > 0 && g.gettoni <= daCh) out.push({ id: "allin", nome: NOMI.allin, min: L.tot, max: L.tot });
    return out;
  }
  const maxScarto = (carte) => conf.maxScarto ? conf.maxScarto(carte) : 3;

  function turno(t) {
    if (t.finita || t.turnoIdx < 0 || t.turnoIdx >= n(t)) return null;
    return t.giocatori[t.turnoIdx].id;
  }

  // -------------------------------------------------- avanzamento della mano
  function dopoAzione(t, i, rng) {
    const vivi = t.giocatori.filter(inGioco);
    if (vivi.length === 1) return chiudiSenzaShowdown(t, vivi[0]);
    const p = prossimo(t, i + 1);
    if (p >= 0) { t.turnoIdx = p; return; }
    fineGiro(t, rng);
  }

  function apriGiro(t, primo, rng) {
    // primo = indice da cui cercare chi parla per primo
    const capaci = t.giocatori.filter(puoAgire).length;
    const p = prossimo(t, primo);
    if (p < 0 || (capaci <= 1 && !t.giocatori.some((g) => deveAgire(t, g) && g.giro < t.corrente))) return fineGiro(t, rng);
    t.turnoIdx = p;
  }

  function fineGiro(t, rng) {
    for (const g of t.giocatori) { g.giro = 0; }
    const k = STRADE.indexOf(t.fase);
    if (k === STRADE.length - 1) return showdown(t);
    const prossima = STRADE[k + 1];
    t.fase = prossima;
    nuovoGiro(t);
    const ord = ordine(t, inGioco);
    if (conf.tipo === "comuni") {
      const quante = prossima === "flop" ? 3 : 1;
      for (let q = 0; q < quante; q++) t.tavolo.push(pesca(t, rng));
      return apriGiro(t, (Math.max(0, idx(t, t.bottone)) + 1) % n(t), rng);
    }
    if (conf.tipo === "draw") {
      if (prossima === "cambio") {
        for (const g of t.giocatori) g.cambiate = inGioco(g) ? null : 0;
        t.turnoIdx = ord[0];
        // se nessuno può più puntare il cambio si fa lo stesso (le carte contano allo showdown)
        return;
      }
      return apriGiro(t, (Math.max(0, idx(t, t.bottone)) + 1) % n(t), rng);
    }
    // stud
    const scoperta = prossima !== "settima";
    if (prossima === "settima" && t.mazzo.length < ord.length) {
      t.tavolo.push(pesca(t, rng)); // mazzo finito: una carta comune scoperta per tutti
    } else {
      for (const i of ord) { const g = t.giocatori[i]; g.carte.push(pesca(t, rng)); g.su.push(scoperta); }
    }
    // parla per primo chi mostra le carte scoperte migliori
    let best = -1, bestP = -1;
    for (const i of ord) {
      const g = t.giocatori[i];
      const p = punteggioScoperte(g.carte.filter((c, j) => g.su[j]));
      if (p > bestP) { bestP = p; best = i; }
    }
    return apriGiro(t, best < 0 ? 0 : best, rng);
  }

  function chiudiSenzaShowdown(t, vincitore) {
    const tot = piatto(t);
    vincitore.gettoni += tot;
    t.vincite = [{ id: vincitore.id, importo: tot }];
    t.messaggio = T(`${vincitore.nome} vince ${tot} gettoni: gli altri hanno lasciato.`, `${vincitore.nome} wins ${tot} chips: everyone else folded.`);
    termina(t);
  }

  function valutaGiocatore(t, g) { return conf.valuta(g.carte, t.tavolo); }

  function showdown(t) {
    const contendenti = t.giocatori.filter(inGioco);
    const val = {};
    for (const g of contendenti) { val[g.id] = valutaGiocatore(t, g); g.mostra = true; }
    const ordineDistrib = ordine(t, inGioco).map((i) => t.giocatori[i]);
    const livelli = [...new Set(contendenti.map((g) => g.investito))].sort((a, b) => a - b);
    const vinti = {};
    let prec = 0, distribuito = 0;
    for (const L of livelli) {
      let fetta = 0;
      for (const g of t.giocatori) fetta += Math.max(0, Math.min(g.investito, L) - Math.min(g.investito, prec));
      prec = L;
      if (!fetta) continue;
      const aventi = ordineDistrib.filter((g) => g.investito >= L);
      const top = Math.max(...aventi.map((g) => val[g.id].punteggio));
      const vinc = aventi.filter((g) => val[g.id].punteggio === top);
      const quota = Math.floor(fetta / vinc.length);
      let resto = fetta - quota * vinc.length;
      for (const g of vinc) { const q = quota + (resto > 0 ? 1 : 0); if (resto > 0) resto--; vinti[g.id] = (vinti[g.id] || 0) + q; }
      distribuito += fetta;
    }
    const totale = piatto(t);
    if (distribuito < totale) { // gettoni di chi ha lasciato oltre l'ultimo livello (caso raro): al migliore
      const top = Math.max(...contendenti.map((g) => val[g.id].punteggio));
      const g = ordineDistrib.find((x) => val[x.id].punteggio === top);
      vinti[g.id] = (vinti[g.id] || 0) + totale - distribuito;
    }
    t.vincite = [];
    for (const g of t.giocatori) if (vinti[g.id]) { g.gettoni += vinti[g.id]; t.vincite.push({ id: g.id, importo: vinti[g.id] }); }
    t.mani = {};
    for (const g of contendenti) t.mani[g.id] = val[g.id].nome;
    const testo = t.vincite.map((v) => {
      const g = t.giocatori[idx(t, v.id)];
      return [`${g.nome} ${v.importo} (${val[g.id].nome.it})`, `${g.nome} ${v.importo} (${val[g.id].nome.en})`];
    });
    t.messaggio = T("Showdown. Vincono: " + testo.map((x) => x[0]).join(", ") + ".", "Showdown. Winners: " + testo.map((x) => x[1]).join(", ") + ".");
    termina(t);
  }

  function termina(t) {
    t.finita = true;
    t.turnoIdx = -1;
    t.risultato = t.giocatori.filter((g) => g.id in t.inizio).map((g) => {
      const r = { id: g.id, vinto: g.gettoni + (g.esce ? g.uscitoCon || 0 : 0) - t.inizio[g.id] };
      if (t.mani && t.mani[g.id]) r.mano = t.mani[g.id];
      return r;
    });
    // chi è uscito durante la mano (i gettoni rimasti sono già in usciti) lascia il tavolo adesso
    for (const g of t.giocatori.filter((x) => x.esce)) togli(t, g.id);
  }

  function togli(t, id) {
    const i = idx(t, id);
    if (t.bottone === id) t.bottone = n(t) > 1 ? t.giocatori[(i - 1 + n(t)) % n(t)].id : null;
    t.giocatori.splice(i, 1);
  }

  // -------------------------------------------------- funzioni del contratto
  function crea(opzioni = {}) {
    const bb = intero(opzioni.buioGrande ?? 10, "buioGrande");
    return {
      variante: conf.id,
      opz: { buioPiccolo: intero(opzioni.buioPiccolo ?? Math.floor(bb / 2), "buioPiccolo"), buioGrande: Math.max(1, bb), ante: intero(opzioni.ante ?? 0, "ante"), puntataMin: opzioni.puntataMin ?? bb },
      giocatori: [], bottone: null, mano: 0, finita: true, fase: null, mazzo: [], scarti: [], tavolo: [],
      corrente: 0, dim: bb, livelloCompleto: 0, turnoIdx: -1, azioniMano: [], risultato: [], inizio: {}, usciti: {},
      vincite: [], mani: {}, messaggio: T("In attesa della prima mano.", "Waiting for the first hand."),
    };
  }

  function siedi(tav, p) {
    const t = clona(tav);
    if (!p || p.id === undefined || p.id === null) throw new Error("Serve l'id del giocatore");
    if (idx(t, p.id) >= 0) throw new Error("Giocatore già seduto: " + p.id);
    if (n(t) >= oggetto.posti.max) throw new Error("Tavolo pieno");
    t.giocatori.push({
      id: p.id, nome: p.nome || String(p.id), gettoni: intero(p.gettoni ?? 0, "gettoni"), bot: !!p.bot, livello: p.livello || null,
      carte: [], su: [], giro: 0, investito: 0, fold: false, allin: false, inMano: false, haAgito: false, visto: 0,
      ultima: null, mostra: false, esce: false, uscitoCon: 0, cambiate: null,
    });
    if (t.usciti && p.id in t.usciti) delete t.usciti[p.id];
    return t;
  }

  function alzati(tav, id) {
    const t = clona(tav);
    const i = idx(t, id);
    if (i < 0) throw new Error("Giocatore non seduto: " + id);
    const g = t.giocatori[i];
    if (g.esce) return t; // già uscito durante questa mano: lascia il tavolo alla fine della mano
    if (!t.finita && g.inMano) {
      // durante la mano: lascia le carte, i gettoni già nel piatto restano lì
      t.usciti[id] = g.gettoni;
      g.uscitoCon = g.gettoni;
      g.gettoni = 0;
      g.esce = true;
      const eraTurno = turno(t) === id;
      if (inGioco(g)) {
        g.fold = true;
        registra(t, g, "fold", 0);
        if (t.fase === "cambio") g.cambiate = 0;
        if (eraTurno || t.giocatori.filter(inGioco).length === 1) {
          if (t.fase === "cambio") prossimoCambio(t, i, null);
          else dopoAzione(t, i, null);
        }
      }
      return t;
    }
    t.usciti[id] = g.gettoni;
    togli(t, id);
    return t;
  }

  function aggiornaGettoni(tav, id, gettoni) {
    if (!tav.finita) throw new Error("I gettoni si aggiornano solo tra una mano e l'altra");
    const t = clona(tav);
    const i = idx(t, id);
    if (i < 0) throw new Error("Giocatore non seduto: " + id);
    t.giocatori[i].gettoni = intero(gettoni, "gettoni");
    return t;
  }

  function imposta(tav, o = {}) {
    const t = clona(tav);
    if (o.buioGrande !== undefined) t.opz.buioGrande = Math.max(1, intero(o.buioGrande, "buioGrande"));
    if (o.buioPiccolo !== undefined) t.opz.buioPiccolo = intero(o.buioPiccolo, "buioPiccolo");
    if (o.ante !== undefined) t.opz.ante = intero(o.ante || 0, "ante");
    if (o.puntataMin !== undefined) t.opz.puntataMin = intero(o.puntataMin, "puntataMin");
    return t;
  }

  function nuovaMano(tav, rng) {
    if (!tav.finita) throw new Error("C'è già una mano in corso");
    if (!rng) throw new Error("Serve un generatore casuale");
    const t = clona(tav);
    const conGettoni = t.giocatori.filter((g) => g.gettoni > 0);
    if (conGettoni.length < 2) throw new Error("Servono almeno 2 giocatori con gettoni");
    // il bottone del mazziere ruota
    let b = t.bottone === null ? -1 : idx(t, t.bottone);
    for (let k = 1; k <= n(t); k++) { const i = (b + k + n(t)) % n(t); if (t.giocatori[i].gettoni > 0) { b = i; break; } }
    t.bottone = t.giocatori[b].id;
    t.mano++;
    t.finita = false; t.tavolo = []; t.scarti = []; t.azioniMano = []; t.risultato = []; t.vincite = []; t.mani = {};
    t.inizio = {};
    for (const g of t.giocatori) {
      Object.assign(g, { carte: [], su: [], giro: 0, investito: 0, fold: false, allin: false, inMano: g.gettoni > 0, haAgito: false, visto: 0, ultima: null, mostra: false, cambiate: null });
      if (g.inMano) t.inizio[g.id] = g.gettoni;
    }
    t.mazzo = mazzoMescolato(rng, 1);
    const ord = ordine(t);
    const iniziali = conf.tipo === "stud" ? 3 : conf.carte;
    for (const i of ord) {
      const g = t.giocatori[i];
      for (let q = 0; q < iniziali; q++) g.carte.push(pesca(t, rng));
      g.su = g.carte.map((_, q) => conf.tipo === "stud" && q === 2);
    }
    t.fase = STRADE[0];
    nuovoGiro(t);
    // ante: soldi morti, non contano nel giro
    if (t.opz.ante > 0) for (const i of ord) {
      const g = t.giocatori[i];
      const q = metti(t, g, t.opz.ante);
      g.giro = 0;
      registra(t, g, "ante", q);
    }
    const bb = t.opz.buioGrande;
    if (conf.forzate === "bui") {
      const sb = ord.length === 2 ? b : ord[0];
      const bbI = ord.length === 2 ? ord[0] : ord[1];
      const gs = t.giocatori[sb], gb = t.giocatori[bbI];
      registra(t, gs, "sb", metti(t, gs, Math.min(t.opz.buioPiccolo, bb)));
      registra(t, gb, "bb", metti(t, gb, bb));
      t.corrente = bb; t.dim = bb; t.livelloCompleto = bb;
      t.sb = gs.id; t.bb = gb.id;
      t.messaggio = T(`Mano ${t.mano}: ${gs.nome} mette il buio piccolo, ${gb.nome} il buio grande.`, `Hand ${t.mano}: ${gs.nome} posts the small blind, ${gb.nome} the big blind.`);
      apriGiro(t, (bbI + 1) % n(t), rng);
    } else {
      // stud: bring-in della carta scoperta più bassa
      let bi = -1, low = Infinity;
      for (const i of ord) {
        const c = t.giocatori[i].carte[2];
        const v = rango(c) * 4 + ORDINE_SEMI_STUD[seme(c)];
        if (v < low) { low = v; bi = i; }
      }
      const g = t.giocatori[bi];
      const bring = Math.max(1, Math.min(t.opz.buioPiccolo || Math.floor(bb / 2) || 1, bb));
      const messo = metti(t, g, bring);
      registra(t, g, "bringin", messo);
      g.haAgito = !g.allin; g.visto = bring;
      t.corrente = bring; t.livelloCompleto = bring; t.dim = Math.max(1, bb - bring);
      t.sb = g.id; t.bb = null;
      t.messaggio = T(`Mano ${t.mano}: ${g.nome} ha la carta scoperta più bassa e apre con il bring-in.`, `Hand ${t.mano}: ${g.nome} has the lowest upcard and posts the bring-in.`);
      apriGiro(t, (bi + 1) % n(t), rng);
    }
    return t;
  }

  function prossimoCambio(t, i, rng) {
    if (t.giocatori.filter(inGioco).length === 1) return chiudiSenzaShowdown(t, t.giocatori.find(inGioco));
    for (let k = 1; k <= n(t); k++) {
      const j = (i + k) % n(t);
      const g = t.giocatori[j];
      if (inGioco(g) && g.cambiate === null) { t.turnoIdx = j; return; }
    }
    fineGiro(t, rng);
  }

  function agisci(tav, id, azione, rng) {
    if (tav.finita) throw new Error("La mano è finita");
    if (turno(tav) !== id) throw new Error("Non è il turno di " + id);
    const t = clona(tav);
    const i = idx(t, id);
    const g = t.giocatori[i];
    const a = azione && azione.id;
    const ammesse = azioniGiocatore(t, id);
    const def = ammesse.find((x) => x.id === a);
    if (!def) throw new Error(`Azione non ammessa: ${a} (ammesse: ${ammesse.map((x) => x.id).join(", ")})`);
    if (t.fase === "cambio") {
      const via = a === "stai" ? [] : azione.carte || [];
      if (!Array.isArray(via)) throw new Error("carte deve essere una lista");
      if (new Set(via).size !== via.length || via.some((c) => !g.carte.includes(c))) throw new Error("Puoi scartare solo carte che hai in mano");
      if (via.length > maxScarto(g.carte) || (via.length === 4 && !g.carte.some((c) => !via.includes(c) && rango(c) === 14)))
        throw new Error("Puoi cambiare al massimo 3 carte (4 se tieni un asso)");
      g.carte = g.carte.filter((c) => !via.includes(c));
      for (let q = 0; q < via.length; q++) g.carte.push(pesca(t, rng));
      t.scarti.push(...via);
      g.cambiate = via.length;
      registra(t, g, via.length ? "cambia" : "stai", via.length);
      prossimoCambio(t, i, rng);
      return t;
    }
    const L = limiti(t, g);
    if (a === "fold") { g.fold = true; registra(t, g, "fold", 0); }
    else if (a === "check") { registra(t, g, "check", 0); }
    else if (a === "call") { metti(t, g, t.corrente - g.giro); registra(t, g, g.allin ? "allin" : "call", g.giro); }
    else {
      let verso;
      if (a === "allin") verso = L.tot;
      else {
        verso = azione.importo === undefined ? def.min : Number(azione.importo);
        if (!Number.isFinite(verso) || Math.floor(verso) !== verso) throw new Error("Importo non valido");
        if (verso < def.min || verso > def.max) throw new Error(`Importo fuori dai limiti: da ${def.min} a ${def.max}`);
      }
      metti(t, g, verso - g.giro);
      const aumento = g.giro - t.corrente;
      if (aumento > 0) {
        if (g.giro >= L.minTo) { // rilancio completo: riapre le puntate
          t.dim = Math.max(aumento, t.opz.buioGrande);
          t.livelloCompleto = g.giro;
        }
        t.corrente = g.giro;
      }
      registra(t, g, g.allin ? "allin" : a, g.giro);
    }
    g.haAgito = true;
    g.visto = t.corrente;
    dopoAzione(t, i, rng);
    return t;
  }

  function posizione(t, i) {
    if (conf.forzate === "bui" && (t.giocatori[i].id === t.sb || t.giocatori[i].id === t.bb)) return "bui";
    const ord = ordine(t);
    const k = ord.indexOf(i);
    if (k < 0) return "medio";
    const m = ord.length;
    if (i === idx(t, t.bottone) || k >= m - 2) return "tardi";
    if (k < m / 3 + (conf.forzate === "bui" ? 2 : 0)) return "presto";
    return "medio";
  }

  function infoDecisione(t, id) {
    const i = idx(t, id);
    if (i < 0) throw new Error("Giocatore non seduto: " + id);
    const g = t.giocatori[i];
    const az = azioniGiocatore(t, id);
    const lim = {};
    for (const x of az) if (x.id === "bet" || x.id === "raise") lim[x.id] = { min: x.min, max: x.max };
    const visibili = {};
    if (conf.tipo === "stud") for (const o of t.giocatori) if (o.id !== id && inGioco(o)) visibili[o.id] = o.carte.filter((c, j) => o.su[j]);
    const L = g.inMano && !t.finita ? limiti(t, g) : null;
    return {
      variante: conf.id, fase: t.fase || "preflop",
      mie: [...g.carte], tavolo: [...t.tavolo], visibili,
      piatto: piatto(t), daChiamare: g.inMano && !t.finita ? Math.max(0, Math.min(t.corrente - g.giro, g.gettoni)) : 0,
      rilancioMin: L ? L.minTo : t.opz.buioGrande, gettoni: g.gettoni, puntataMia: g.giro,
      posizione: posizione(t, i), attivi: t.giocatori.filter(inGioco).length,
      avversari: t.giocatori.filter((o) => o.id !== id && inGioco(o)).map((o) => ({ id: o.id, gettoni: o.gettoni, ultimaAzione: o.ultima, bot: o.bot })),
      azioniMano: t.azioniMano.map((x) => ({ ...x })),
      azioni: az.map((x) => x.id), limiti: lim, buioGrande: t.opz.buioGrande,
      maxScarto: t.fase === "cambio" ? maxScarto(g.carte) : undefined,
    };
  }

  function nomeAzione(a) { return a ? NOMI[a] || T(a, a) : null; }

  function vista(t, chi) {
    const posti = t.giocatori.map((g, i) => {
      let carte;
      if (!g.inMano) carte = [];
      else if (g.id === chi) carte = [...g.carte];
      else if (g.fold) carte = [];
      else if (t.finita && g.mostra) carte = [...g.carte];
      else carte = g.carte.map((c, j) => (g.su[j] ? c : "??"));
      return {
        id: g.id, nome: g.nome, gettoni: g.gettoni, puntata: g.giro, carte, bot: g.bot, livello: g.livello,
        attivo: inGioco(g), turno: turno(t) === g.id, mazziere: t.bottone === g.id,
        ultimaAzione: nomeAzione(g.ultima), allin: g.allin, investito: g.investito, uscito: g.esce || undefined, posto: i,
      };
    });
    const zone = [{ tipo: "posti", posti }];
    if (conf.tipo === "comuni" || t.tavolo.length) zone.push({ tipo: "carte", titolo: T("Carte comuni", "Board"), carte: [...t.tavolo] });
    const fase = FASI_NOME[t.fase] || T("", "");
    zone.push({ tipo: "testo", testo: T(`Piatto: ${piatto(t)} · ${fase.it} · Bui ${t.opz.buioPiccolo}/${t.opz.buioGrande}${t.opz.ante ? " ante " + t.opz.ante : ""}`, `Pot: ${piatto(t)} · ${fase.en} · Blinds ${t.opz.buioPiccolo}/${t.opz.buioGrande}${t.opz.ante ? " ante " + t.opz.ante : ""}`) });
    let messaggio = t.messaggio;
    if (!t.finita) {
      const tu = turno(t);
      const g = tu !== null ? t.giocatori[idx(t, tu)] : null;
      if (g) messaggio = T(`${fase.it}: tocca a ${g.nome}.`, `${fase.en}: ${g.nome} to act.`);
    }
    return { zone, messaggio };
  }

  const oggetto = {
    id: conf.id, nome: conf.nome, regole: conf.regole, posti: { min: 2, max: conf.maxPosti || 8 }, torneo: true,
    crea, siedi, alzati, aggiornaGettoni, imposta, nuovaMano,
    turno: (t) => turno(t),
    azioni: (t, id) => azioniGiocatore(t, id),
    agisci, manoFinita: (t) => !!t.finita,
    risultato: (t) => (t.finita ? t.risultato.map((r) => ({ ...r })) : []),
    infoDecisione, vista,
    strategiaBot: (info, livello, rng) => strategiaPoker(info, livello || "esperto", rng),
  };
  return oggetto;
}

export const VALUTA = {
  holdem: (mie, tavolo) => migliore([...mie, ...tavolo]),
  omaha: (mie, tavolo) => miglioreOmaha(mie, tavolo),
  draw5: (mie) => valuta5(mie),
  stud7: (mie, tavolo) => migliore([...mie, ...tavolo]),
};

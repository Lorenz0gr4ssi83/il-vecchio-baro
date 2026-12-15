// Baccarat banque (baccarat à deux tableaux): un banchiere fisso, il primo seduto, contro due lati di puntatori.
// Distribuzione (per le prove con carte decise): dalla cima del sabot sinistra, destra, banco, sinistra, destra, banco,
// poi le terze carte nell'ordine in cui vengono chieste (sinistra, destra, banco).
import { mazzoMescolato } from "../carte.js?v=mxp4ajd0";
import { T, clona, punti, NOMI, intero, bancoPescaTabella, nuovoPosto, sceltaCartaSul5, quota, importoBot } from "./baccarat_comune.js?v=mxp4ajd0";

const LATI = ["sinistra", "destra"];
const NOME_LATO = { sinistra: T("Sinistra", "Left"), destra: T("Destra", "Right") };
const idx = (t, id) => t.giocatori.findIndex((g) => g.id === id);
const n = (t) => t.giocatori.length;

function crea(opzioni = {}) {
  const min = Math.max(1, intero(opzioni.puntataMin ?? opzioni.buioGrande ?? 10, "puntataMin"));
  return {
    variante: "baccarat_banque", opz: { puntataMin: min }, giocatori: [], bancoId: null, mano: 0, finita: true, fase: null,
    turnoIdx: -1, mazzo: [], mani: { sinistra: [], destra: [], banco: [] }, chiGioca: { sinistra: null, destra: null }, daDecidere: [],
    azioniMano: [], risultato: [], inizio: {}, usciti: {}, esiti: {}, messaggio: T("In attesa della prima mano.", "Waiting for the first hand."),
  };
}

function siedi(tav, p) {
  const t = clona(tav);
  if (idx(t, p && p.id) >= 0) throw new Error("Giocatore già seduto: " + p.id);
  if (n(t) >= 8) throw new Error("Tavolo pieno");
  t.giocatori.push(nuovoPosto(p));
  if (p.id in t.usciti) delete t.usciti[p.id];
  return t;
}

function registra(t, g, azione, importo) { g.ultima = azione; t.azioniMano.push({ id: g.id, azione, importo }); }

function alzati(tav, id) {
  const t = clona(tav);
  const i = idx(t, id);
  if (i < 0) throw new Error("Giocatore non seduto: " + id);
  const g = t.giocatori[i];
  if (g.esce) return t; // già uscito durante questa mano: lascia il tavolo alla fine della mano
  if (!t.finita && g.inMano) {
    if (g.id === t.bancoId) {
      // esce il banchiere: mano annullata
      t.usciti[id] = g.gettoni; g.uscitoCon = g.gettoni; g.gettoni = 0; g.esce = true;
      for (const x of t.giocatori) { x.puntata = 0; x.lato = null; }
      t.messaggio = T("Il banchiere si è alzato: mano annullata.", "The banker left: hand cancelled.");
      return chiudi(t);
    }
    const dopoCarte = t.fase !== "puntate";
    if (dopoCarte && g.puntata > 0) { // la puntata già in gioco va al banchiere
      const b = t.giocatori[idx(t, t.bancoId)];
      b.gettoni += g.puntata; g.gettoni -= g.puntata;
      registra(t, g, "esce", g.puntata);
    }
    g.puntata = 0; g.lato = null;
    t.usciti[id] = g.gettoni; g.uscitoCon = g.gettoni; g.gettoni = 0; g.esce = true;
    const eraTurno = turno(t) === id;
    for (const l of LATI) if (t.chiGioca[l] === id) t.chiGioca[l] = maggiore(t, l);
    if (eraTurno) {
      if (t.fase === "puntate") avantiPuntate(t, i);
      else avanti(t);
    }
    return t;
  }
  t.usciti[id] = g.gettoni;
  t.giocatori.splice(i, 1);
  if (t.bancoId === id) t.bancoId = null;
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
  const v = o.puntataMin ?? o.buioGrande;
  if (v !== undefined) t.opz.puntataMin = Math.max(1, intero(v, "puntataMin"));
  return t;
}

function nuovaMano(tav, rng) {
  if (!tav.finita) throw new Error("C'è già una mano in corso");
  if (!rng) throw new Error("Serve un generatore casuale");
  const t = clona(tav);
  for (const g of t.giocatori.filter((x) => x.esce)) t.giocatori.splice(idx(t, g.id), 1);
  // banchiere fisso: il primo seduto (se è senza gettoni, il primo che ne ha)
  const b = t.giocatori.findIndex((g) => g.gettoni > 0);
  if (b < 0 || t.giocatori.filter((g) => g.gettoni > 0).length < 2) throw new Error("Servono almeno 2 giocatori con gettoni (il banchiere e un puntatore)");
  t.bancoId = t.giocatori[b].id;
  t.mano++;
  Object.assign(t, { finita: false, fase: "puntate", turnoIdx: b, mani: { sinistra: [], destra: [], banco: [] }, chiGioca: { sinistra: null, destra: null },
    daDecidere: [], azioniMano: [], risultato: [], esiti: {} });
  t.inizio = {};
  for (const g of t.giocatori) {
    Object.assign(g, { puntata: 0, lato: null, ultima: null, inMano: g.gettoni > 0, agito: false });
    if (g.inMano) t.inizio[g.id] = g.gettoni;
  }
  t.mazzo = mazzoMescolato(rng, 6).slice(0, 9);
  t.messaggio = T(`Mano ${t.mano}: ${t.giocatori[b].nome} tiene il banco (${t.giocatori[b].gettoni}). Puntate a sinistra o a destra.`, `Hand ${t.mano}: ${t.giocatori[b].nome} is the banker (${t.giocatori[b].gettoni}). Bet on the left or right.`);
  avantiPuntate(t, b);
  return t;
}

function turno(t) {
  if (t.finita || t.turnoIdx < 0 || t.turnoIdx >= n(t)) return null;
  return t.giocatori[t.turnoIdx].id;
}

const banchiere = (t) => t.giocatori[idx(t, t.bancoId)];
const residuo = (t) => banchiere(t).gettoni - t.giocatori.reduce((s, g) => s + g.puntata, 0);

function azioni(t, id) {
  if (turno(t) !== id) return [];
  const g = t.giocatori[idx(t, id)];
  if (t.fase === "puntate") {
    const max = Math.min(g.gettoni, residuo(t));
    const out = [];
    if (max > 0) for (const l of LATI) out.push({ id: l, nome: NOMI[l], min: Math.min(t.opz.puntataMin, max), max });
    out.push({ id: "passa", nome: NOMI.passa });
    return out;
  }
  if (t.fase === "lato" || t.fase === "banco") return [{ id: "carta", nome: NOMI.carta }, { id: "stai", nome: NOMI.stai }];
  return [];
}

function avantiPuntate(t, i) {
  const b = idx(t, t.bancoId);
  if (residuo(t) > 0) {
    for (let k = 1; k < n(t); k++) {
      const j = (i + k) % n(t);
      if (j === b) break;
      const g = t.giocatori[j];
      if (g.inMano && !g.esce && !g.agito && g.gettoni > 0) { t.turnoIdx = j; return; }
    }
  }
  if (!t.giocatori.some((g) => g.puntata > 0)) {
    t.messaggio = T("Nessuno ha puntato: mano senza gioco.", "Nobody placed a bet: no game this hand.");
    return chiudi(t);
  }
  distribuisci(t);
}

function maggiore(t, lato) {
  const b = idx(t, t.bancoId);
  let best = null;
  for (let k = 1; k < n(t); k++) {
    const g = t.giocatori[(b + k) % n(t)];
    if (g.lato === lato && g.puntata > 0 && (!best || g.puntata > best.puntata)) best = g;
  }
  return best ? best.id : null;
}

function distribuisci(t) {
  const m = t.mani;
  for (let q = 0; q < 2; q++) { m.sinistra.push(t.mazzo.shift()); m.destra.push(t.mazzo.shift()); m.banco.push(t.mazzo.shift()); }
  for (const l of LATI) t.chiGioca[l] = maggiore(t, l);
  if (punti(m.banco) >= 8) return finisci(t); // naturale del banco: si scopre subito
  // ogni lato senza naturale: pesca con 0-4, sta con 6-7, sceglie sul 5 (se nessuno ci ha puntato, sta)
  t.daDecidere = [];
  for (const l of LATI) {
    const p = punti(m[l]);
    if (p >= 8 || p >= 6) continue;
    if (p <= 4) { m[l].push(t.mazzo.shift()); continue; }
    if (t.chiGioca[l]) t.daDecidere.push(l);
  }
  avanti(t);
}

function avanti(t) {
  // prossima decisione: un lato sul 5, poi il banchiere
  while (t.daDecidere.length) {
    const l = t.daDecidere[0];
    if (!t.chiGioca[l]) { t.daDecidere.shift(); continue; }
    t.fase = "lato";
    t.turnoIdx = idx(t, t.chiGioca[l]);
    t.messaggio = T(`Lato ${NOME_LATO[l].it.toLowerCase()}: ${t.giocatori[t.turnoIdx].nome} ha 5 e sceglie.`, `${NOME_LATO[l].en} side: ${t.giocatori[t.turnoIdx].nome} has 5 and chooses.`);
    return;
  }
  if (t.fase !== "banco" && t.fase !== "fine") {
    if (!t.giocatori.some((g) => g.puntata > 0)) return finisci(t);
    t.fase = "banco";
    t.turnoIdx = idx(t, t.bancoId);
    t.messaggio = T(`${banchiere(t).nome} (banco) sceglie: carta o sto.`, `${banchiere(t).nome} (bank) chooses: draw or stand.`);
    return;
  }
  finisci(t);
}

function finisci(t) {
  const pb = punti(t.mani.banco);
  const b = banchiere(t);
  const testo = [];
  for (const l of LATI) {
    const pl = punti(t.mani[l]);
    const esito = pl > pb ? "lato" : pl < pb ? "banco" : "pari";
    t.esiti[l] = esito;
    let somma = 0;
    for (const g of t.giocatori) {
      if (g.lato !== l || !g.puntata) continue;
      if (esito === "lato") { g.gettoni += g.puntata; b.gettoni -= g.puntata; }
      if (esito === "banco") { g.gettoni -= g.puntata; b.gettoni += g.puntata; }
      somma += g.puntata;
    }
    testo.push([`${NOME_LATO[l].it} ${pl}: ${esito === "lato" ? "vince" : esito === "banco" ? "perde" : "pari"}${somma ? " (" + somma + ")" : ""}`,
      `${NOME_LATO[l].en} ${pl}: ${esito === "lato" ? "wins" : esito === "banco" ? "loses" : "tie"}${somma ? " (" + somma + ")" : ""}`]);
  }
  t.messaggio = T(`Banco ${pb}. ` + testo.map((x) => x[0]).join(" · "), `Bank ${pb}. ` + testo.map((x) => x[1]).join(" · "));
  chiudi(t);
}

function chiudi(t) {
  t.finita = true;
  t.fase = "fine";
  t.turnoIdx = -1;
  t.risultato = t.giocatori.filter((g) => g.id in t.inizio).map((g) => {
    const r = { id: g.id, vinto: g.gettoni + (g.esce ? g.uscitoCon || 0 : 0) - t.inizio[g.id] };
    if (g.id === t.bancoId && t.mani.banco.length) r.mano = T(`Banco ${punti(t.mani.banco)}`, `Bank ${punti(t.mani.banco)}`);
    else if (g.lato && t.mani[g.lato].length) r.mano = T(`${NOME_LATO[g.lato].it} ${punti(t.mani[g.lato])}`, `${NOME_LATO[g.lato].en} ${punti(t.mani[g.lato])}`);
    return r;
  });
  // chi si è alzato durante la mano lascia il tavolo adesso (i suoi gettoni sono già in usciti)
  for (const g of t.giocatori.filter((x) => x.esce)) t.giocatori.splice(idx(t, g.id), 1);
  return t;
}

function agisci(tav, id, azione, rng) {
  void rng;
  if (tav.finita) throw new Error("La mano è finita");
  if (turno(tav) !== id) throw new Error("Non è il turno di " + id);
  const t = clona(tav);
  const i = idx(t, id);
  const g = t.giocatori[i];
  const a = azione && azione.id;
  const def = azioni(t, id).find((x) => x.id === a);
  if (!def) throw new Error(`Azione non ammessa: ${a}`);
  if (t.fase === "puntate") {
    g.agito = true;
    if (a === "passa") registra(t, g, "passa", 0);
    else {
      const v = azione.importo === undefined ? def.min : Number(azione.importo);
      if (!Number.isFinite(v) || Math.floor(v) !== v || v < def.min || v > def.max) throw new Error(`Importo non valido: da ${def.min} a ${def.max}`);
      g.puntata = v; g.lato = a;
      registra(t, g, a, v);
    }
    avantiPuntate(t, i);
    return t;
  }
  registra(t, g, a, 0);
  if (t.fase === "lato") {
    const l = t.daDecidere.shift();
    if (a === "carta") t.mani[l].push(t.mazzo.shift());
    avanti(t);
    return t;
  }
  // banco: libero di pescare o stare
  if (a === "carta") t.mani.banco.push(t.mazzo.shift());
  finisci(t);
  return t;
}

function infoDecisione(t, id) {
  const i = idx(t, id);
  if (i < 0) throw new Error("Giocatore non seduto: " + id);
  const g = t.giocatori[i];
  const az = azioni(t, id);
  const lim = {};
  for (const x of az) if (x.min !== undefined) lim[x.id] = { min: x.min, max: x.max };
  if (lim.sinistra) lim.bet = lim.sinistra;
  let mie = [];
  if (g.id === t.bancoId) mie = [...t.mani.banco];
  else if (t.fase === "lato" && t.daDecidere.length && t.chiGioca[t.daDecidere[0]] === id) mie = [...t.mani[t.daDecidere[0]]];
  else if (g.lato) mie = [...t.mani[g.lato]];
  // carte già scoperte dei due lati (le terze carte si danno scoperte); le prime due solo a fine mano
  const tavolo = [];
  const terze = {};
  for (const l of LATI) { terze[l] = t.mani[l][2] || null; if (t.mani[l][2]) tavolo.push(t.mani[l][2]); }
  const puntateLato = {};
  for (const l of LATI) puntateLato[l] = t.giocatori.filter((x) => x.lato === l).reduce((s, x) => s + x.puntata, 0);
  return {
    variante: "baccarat_banque", fase: "baccarat", sottofase: t.fase, ruolo: g.id === t.bancoId ? "banchiere" : "puntatore",
    mie, tavolo, visibili: {}, terze, puntateLato, punti: mie.length ? punti(mie) : undefined,
    piatto: t.giocatori.reduce((s, x) => s + x.puntata, 0), daChiamare: 0, rilancioMin: t.opz.puntataMin, gettoni: g.gettoni,
    posizione: "medio", attivi: t.giocatori.filter((x) => x.inMano && !x.esce).length,
    avversari: t.giocatori.filter((x) => x.id !== id && x.inMano).map((x) => ({ id: x.id, gettoni: x.gettoni, ultimaAzione: x.ultima, bot: x.bot })),
    azioniMano: t.azioniMano.map((x) => ({ ...x })), azioni: az.map((x) => x.id), limiti: lim, buioGrande: t.opz.puntataMin,
  };
}

function vista(t, chi) {
  const nomeAz = (a) => (a ? NOMI[a] || T(a, a) : null);
  const posti = t.giocatori.map((g) => ({
    id: g.id, nome: g.nome, gettoni: g.gettoni, puntata: g.puntata, carte: [], bot: g.bot, livello: g.livello,
    attivo: g.inMano && !g.esce, turno: turno(t) === g.id, mazziere: g.id === t.bancoId, banchiere: g.id === t.bancoId,
    lato: g.lato ? NOME_LATO[g.lato] : null, ultimaAzione: nomeAz(g.ultima), uscito: g.esce || undefined,
  }));
  const zone = [{ tipo: "posti", posti }];
  const mostra = (mano, vede) => (vede ? [...mano] : mano.map((c, j) => (j === 2 ? c : "??")));
  for (const l of LATI) if (t.mani[l].length) {
    const vede = t.finita || t.chiGioca[l] === chi;
    const nomeChi = t.chiGioca[l] ? t.giocatori[idx(t, t.chiGioca[l])]?.nome || "" : "";
    zone.push({ tipo: "carte", titolo: T(`${NOME_LATO[l].it}${nomeChi ? " (" + nomeChi + ")" : ""}`, `${NOME_LATO[l].en}${nomeChi ? " (" + nomeChi + ")" : ""}`), carte: mostra(t.mani[l], vede), nota: vede ? T(String(punti(t.mani[l])), String(punti(t.mani[l]))) : undefined });
  }
  if (t.mani.banco.length) {
    const vede = t.finita || chi === t.bancoId;
    zone.push({ tipo: "carte", titolo: T("Banco", "Bank"), carte: mostra(t.mani.banco, vede), nota: vede ? T(String(punti(t.mani.banco)), String(punti(t.mani.banco))) : undefined });
  }
  const tot = { sinistra: 0, destra: 0 };
  for (const g of t.giocatori) if (g.lato) tot[g.lato] += g.puntata;
  zone.push({ tipo: "testo", testo: T(`Puntate: sinistra ${tot.sinistra} · destra ${tot.destra} · minimo ${t.opz.puntataMin}`, `Bets: left ${tot.sinistra} · right ${tot.destra} · minimum ${t.opz.puntataMin}`) });
  let messaggio = t.messaggio;
  if (!t.finita && t.fase === "puntate" && turno(t) !== null) messaggio = T(`Tocca a ${t.giocatori[t.turnoIdx].nome}: punta a sinistra, a destra o passa.`, `${t.giocatori[t.turnoIdx].nome} to act: bet left, right or pass.`);
  return { zone, messaggio };
}

function strategiaBot(info, livello, rng) {
  const has = (x) => (info.azioni || []).includes(x);
  livello = livello || "esperto";
  if (has("carta") && has("stai")) {
    const p = info.punti ?? 5;
    if (info.ruolo !== "banchiere") {
      if (p <= 4) return { id: "carta" };
      if (p >= 6) return { id: "stai" };
      return { id: sceltaCartaSul5(livello, rng) };
    }
    // banchiere: libero di scegliere
    if (livello === "principiante") return { id: p <= 4 ? "carta" : "stai" };
    // esperto e squalo: tabella classica contro ciascun lato, pesata con le puntate dei lati
    let pro = 0, contro = 0;
    for (const l of ["sinistra", "destra"]) {
      const peso = (info.puntateLato || {})[l] || 0;
      if (!peso) continue;
      if (bancoPescaTabella(p, info.terze ? info.terze[l] : null)) pro += peso; else contro += peso;
    }
    if (pro === contro) return { id: p <= 5 ? "carta" : "stai" };
    return { id: pro > contro ? "carta" : "stai" };
  }
  const pGioca = livello === "principiante" ? 0.9 : livello === "squalo" ? 0.75 : 0.65;
  if ((has("sinistra") || has("destra")) && rng.num() < pGioca) {
    const lato = has("sinistra") && has("destra") ? (rng.num() < 0.5 ? "sinistra" : "destra") : has("sinistra") ? "sinistra" : "destra";
    return { id: lato, importo: importoBot(info.limiti[lato], info.gettoni, quota(livello), rng) };
  }
  return { id: "passa" };
}

export default {
  id: "baccarat_banque",
  nome: { it: "Baccarat banque", en: "Baccarat banque" },
  regole: {
    it: "Baccarat a due tavoli: il banchiere è fisso (il primo seduto) e mette in banca tutti i suoi gettoni; gli altri, a turno, puntano sul lato sinistro o destro finché la banca è coperta. Si danno due carte a ciascun lato e al banco: conta l'unità della somma (figure e dieci 0, asso 1), 8 o 9 è naturale. Ogni lato è giocato dalla sua puntata più alta: pesca con 0-4, sta con 6-7 e sul 5 sceglie «carta» o «sto»; il banchiere invece è libero di pescare o stare. Ciascun lato vince o perde contro il banco e le puntate sono pagate 1:1; pareggio: la puntata resta. Nessuna commissione.",
    en: "Baccarat with two tables: the banker is fixed (the first player seated) and puts all their chips in the bank; the others in turn bet on the left or right side until the bank is covered. Two cards go to each side and to the bank: only the last digit counts (tens and faces 0, ace 1), 8 or 9 is a natural. Each side is played by its largest bet: draw on 0-4, stand on 6-7 and on 5 choose «draw» or «stand»; the banker is free to draw or stand. Each side wins or loses against the bank and bets are paid 1:1; a tie is a push. No commission.",
  },
  posti: { min: 2, max: 8 },
  crea, siedi, alzati, aggiornaGettoni, imposta, nuovaMano, turno, azioni, agisci,
  manoFinita: (t) => !!t.finita,
  risultato: (t) => (t.finita ? t.risultato.map((r) => ({ ...r })) : []),
  infoDecisione, vista, strategiaBot,
};

// Chemin de fer: baccarat tra giocatori, il banco passa da un giocatore all'altro.
// Distribuzione (per le prove con carte decise): dalla cima del sabot punto, banco, punto, banco, poi le terze carte (prima il punto).
import { mazzoMescolato } from "../carte.js?v=mxp4n2ul";
import { T, clona, punti, NOMI, intero, bancoPescaTabella, nuovoPosto, sceltaCartaSul5, quota, importoBot } from "./baccarat_comune.js?v=mxp4n2ul";

const idx = (t, id) => t.giocatori.findIndex((g) => g.id === id);
const n = (t) => t.giocatori.length;

function crea(opzioni = {}) {
  const min = Math.max(1, intero(opzioni.puntataMin ?? opzioni.buioGrande ?? 10, "puntataMin"));
  return {
    variante: "chemin_de_fer", opz: { puntataMin: min }, giocatori: [], bancoId: null, mano: 0, finita: true, fase: null,
    banca: 0, passaggi: 0, turnoIdx: -1, mazzo: [], punto: [], banco: [], giocaPunto: null, chiamaBanco: null,
    azioniMano: [], risultato: [], inizio: {}, usciti: {}, esitoMano: null, messaggio: T("In attesa della prima mano.", "Waiting for the first hand."),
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

// prossimo giocatore con gettoni dopo l'indice i (escluso se stesso)
function seguente(t, i, filtro = (g) => g.gettoni > 0 && !g.esce) {
  for (let k = 1; k <= n(t); k++) { const j = (i + k + n(t)) % n(t); if (filtro(t.giocatori[j])) return j; }
  return -1;
}

function alzati(tav, id) {
  const t = clona(tav);
  const i = idx(t, id);
  if (i < 0) throw new Error("Giocatore non seduto: " + id);
  const g = t.giocatori[i];
  if (g.esce) return t; // già uscito durante questa mano: lascia il tavolo alla fine della mano
  if (!t.finita && g.inMano) {
    if (g.id === t.bancoId) {
      // esce il banchiere: la mano è annullata, nessuno perde niente
      t.usciti[id] = g.gettoni; g.uscitoCon = g.gettoni; g.gettoni = 0; g.esce = true;
      for (const x of t.giocatori) x.puntata = 0;
      t.esitoMano = "annullata";
      t.messaggio = T("Il banchiere si è alzato: mano annullata.", "The banker left: hand cancelled.");
      t.bancoId = null;
      return chiudi(t);
    }
    // un puntatore che se ne va: prima delle carte la puntata è annullata, dopo è persa (va al banchiere)
    if (t.fase === "punto" && g.puntata > 0) {
      const b = t.giocatori[idx(t, t.bancoId)];
      b.gettoni += g.puntata; g.gettoni -= g.puntata;
      registra(t, g, "esce", g.puntata);
    }
    g.puntata = 0;
    t.usciti[id] = g.gettoni; g.uscitoCon = g.gettoni; g.gettoni = 0; g.esce = true;
    const eraTurno = turno(t) === id;
    if (t.giocaPunto === id) t.giocaPunto = maggiore(t);
    if (eraTurno) {
      if (t.fase === "puntate") avantiPuntate(t, i);
      else if (t.fase === "punto") { if (t.giocaPunto) { t.turnoIdx = idx(t, t.giocaPunto); } else { pescaPunto(t, false); finisci(t); } }
      else if (t.fase === "banca") passaBanca(t);
    } else if (t.fase === "punto" && !t.giocatori.some((x) => x.puntata > 0)) finisci(t);
    return t;
  }
  t.usciti[id] = g.gettoni;
  if (t.bancoId === id) { const j = seguente(t, i); t.bancoId = j >= 0 && j !== i ? t.giocatori[j].id : null; }
  t.giocatori.splice(i, 1);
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
  if (t.giocatori.filter((g) => g.gettoni > 0).length < 2) throw new Error("Servono almeno 2 giocatori con gettoni");
  let b = idx(t, t.bancoId);
  if (b < 0 || t.giocatori[b].gettoni <= 0) b = seguente(t, b < 0 ? -1 : b);
  t.bancoId = t.giocatori[b].id;
  t.mano++;
  Object.assign(t, { finita: false, fase: "banca", banca: 0, passaggi: 0, turnoIdx: b, punto: [], banco: [], giocaPunto: null,
    chiamaBanco: null, azioniMano: [], risultato: [], esitoMano: null });
  t.inizio = {};
  for (const g of t.giocatori) {
    Object.assign(g, { puntata: 0, ultima: null, inMano: g.gettoni > 0, agito: false, puntataPersa: 0 });
    if (g.inMano) t.inizio[g.id] = g.gettoni;
  }
  t.mazzo = mazzoMescolato(rng, 6).slice(0, 6);
  t.messaggio = T(`Mano ${t.mano}: ${t.giocatori[b].nome} tiene il banco e decide la banca.`, `Hand ${t.mano}: ${t.giocatori[b].nome} holds the bank and sets the stake.`);
  return t;
}

function turno(t) {
  if (t.finita || t.turnoIdx < 0 || t.turnoIdx >= n(t)) return null;
  return t.giocatori[t.turnoIdx].id;
}

const residuo = (t) => t.banca - t.giocatori.reduce((s, g) => s + g.puntata, 0);

function azioni(t, id) {
  if (turno(t) !== id) return [];
  const g = t.giocatori[idx(t, id)];
  if (t.fase === "banca") {
    return [{ id: "bet", nome: NOMI.banca, min: Math.min(t.opz.puntataMin, g.gettoni), max: g.gettoni }, { id: "passa", nome: T("Passo la mano", "Pass the shoe") }];
  }
  if (t.fase === "puntate") {
    const out = [];
    const r = residuo(t);
    if (!t.giocatori.some((x) => x.puntata > 0) && g.gettoni >= t.banca) out.push({ id: "banco", nome: NOMI.banco, min: t.banca, max: t.banca });
    const max = Math.min(g.gettoni, r);
    if (max > 0) out.push({ id: "bet", nome: NOMI.bet, min: Math.min(t.opz.puntataMin, max), max });
    out.push({ id: "passa", nome: NOMI.passa });
    return out;
  }
  if (t.fase === "punto") return [{ id: "carta", nome: NOMI.carta }, { id: "stai", nome: NOMI.stai }];
  return [];
}

function registra(t, g, azione, importo) { g.ultima = azione; t.azioniMano.push({ id: g.id, azione, importo }); }

function passaBanca(t) {
  const att = t.giocatori.filter((g) => g.inMano && !g.esce).length;
  t.passaggi++;
  const i = idx(t, t.bancoId);
  const j = seguente(t, i, (g) => g.inMano && !g.esce && g.gettoni > 0);
  if (t.passaggi >= att || j < 0 || j === i) {
    t.esitoMano = "nessuno";
    t.messaggio = T("Nessuno ha voluto tenere il banco: mano senza gioco.", "Nobody wanted the bank: no game this hand.");
    if (j >= 0) t.bancoId = t.giocatori[j].id;
    return chiudi(t);
  }
  t.bancoId = t.giocatori[j].id;
  t.turnoIdx = j;
}

function avantiPuntate(t, i) {
  if (residuo(t) > 0) {
    const b = idx(t, t.bancoId);
    for (let k = 1; k < n(t); k++) {
      const j = (i + k) % n(t);
      if (j === b) break; // giro completo
      const g = t.giocatori[j];
      if (g.inMano && !g.esce && !g.agito && g.gettoni > 0) { t.turnoIdx = j; return; }
    }
  }
  if (!t.giocatori.some((g) => g.puntata > 0)) {
    t.esitoMano = "nessuno";
    t.messaggio = T("Nessuno ha puntato contro il banco: mano senza gioco.", "Nobody bet against the bank: no game this hand.");
    return chiudi(t);
  }
  distribuisci(t);
}

function maggiore(t) {
  // gioca il punto chi ha detto banco o chi ha la puntata più alta (a parità, il primo dopo il banchiere)
  if (t.chiamaBanco && t.giocatori[idx(t, t.chiamaBanco)]?.puntata > 0) return t.chiamaBanco;
  const b = idx(t, t.bancoId);
  let best = null;
  for (let k = 1; k < n(t); k++) {
    const g = t.giocatori[(b + k) % n(t)];
    if (g.puntata > 0 && (!best || g.puntata > best.puntata)) best = g;
  }
  return best ? best.id : null;
}

function distribuisci(t) {
  t.punto = [t.mazzo.shift()];
  t.banco = [t.mazzo.shift()];
  t.punto.push(t.mazzo.shift());
  t.banco.push(t.mazzo.shift());
  t.giocaPunto = maggiore(t);
  const pp = punti(t.punto), pb = punti(t.banco);
  if (pp >= 8 || pb >= 8) return finisci(t);
  if (pp <= 4) { pescaPunto(t, true); return finisci(t); }
  if (pp >= 6) return finisci(t);
  t.fase = "punto";
  t.turnoIdx = idx(t, t.giocaPunto);
  const g = t.giocatori[t.turnoIdx];
  t.messaggio = T(`${g.nome} ha 5 e sceglie: carta o sto.`, `${g.nome} has 5 and chooses: draw or stand.`);
}

function pescaPunto(t, si) { if (si) t.punto.push(t.mazzo.shift()); }

function finisci(t) {
  const naturale = punti(t.punto.slice(0, 2)) >= 8 || punti(t.banco.slice(0, 2)) >= 8;
  if (!naturale) {
    const terza = t.punto.length === 3 ? t.punto[2] : null;
    if (bancoPescaTabella(punti(t.banco), terza)) t.banco.push(t.mazzo.shift());
  }
  const pp = punti(t.punto), pb = punti(t.banco);
  const b = t.giocatori[idx(t, t.bancoId)];
  let totale = 0;
  for (const g of t.giocatori) {
    if (!g.puntata) continue;
    if (pp > pb) { g.gettoni += g.puntata; b.gettoni -= g.puntata; totale += g.puntata; }
    else if (pb > pp) { g.gettoni -= g.puntata; b.gettoni += g.puntata; totale += g.puntata; }
  }
  if (pp > pb) {
    t.esitoMano = "punto";
    const j = seguente(t, idx(t, t.bancoId), (g) => !g.esce);
    if (j >= 0) t.bancoId = t.giocatori[j].id;
    t.messaggio = T(`Punto ${pp} contro banco ${pb}: vincono i puntatori (${totale}), il banco passa a destra.`, `Punto ${pp} against banco ${pb}: the punters win (${totale}), the bank passes on.`);
  } else if (pb > pp) {
    t.esitoMano = "banco";
    t.messaggio = T(`Banco ${pb} contro punto ${pp}: ${b.nome} incassa ${totale} e tiene il banco.`, `Banco ${pb} against punto ${pp}: ${b.nome} collects ${totale} and keeps the bank.`);
  } else {
    t.esitoMano = "pari";
    t.messaggio = T(`Pareggio a ${pp}: le puntate restano ai giocatori.`, `Tie at ${pp}: bets are returned.`);
  }
  chiudi(t);
}

function chiudi(t) {
  t.finita = true;
  t.fase = "fine";
  t.turnoIdx = -1;
  t.risultato = t.giocatori.filter((g) => g.id in t.inizio).map((g) => {
    const r = { id: g.id, vinto: g.gettoni + (g.esce ? g.uscitoCon || 0 : 0) - t.inizio[g.id] };
    if (t.punto.length && g.id === t.giocaPunto) r.mano = T(`Punto ${punti(t.punto)}`, `Punto ${punti(t.punto)}`);
    if (t.banco.length && g.id === t.bancoId) r.mano = T(`Banco ${punti(t.banco)}`, `Banco ${punti(t.banco)}`);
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
  const importo = () => {
    const v = azione.importo === undefined ? def.min : Number(azione.importo);
    if (!Number.isFinite(v) || Math.floor(v) !== v || v < def.min || v > def.max) throw new Error(`Importo non valido: da ${def.min} a ${def.max}`);
    return v;
  };
  if (t.fase === "banca") {
    if (a === "passa") { registra(t, g, "passa", 0); passaBanca(t); return t; }
    t.banca = importo();
    registra(t, g, "banca", t.banca);
    t.fase = "puntate";
    t.messaggio = T(`${g.nome} mette in banca ${t.banca}.`, `${g.nome} puts ${t.banca} in the bank.`);
    avantiPuntate(t, i);
    return t;
  }
  if (t.fase === "puntate") {
    g.agito = true;
    if (a === "banco") { g.puntata = t.banca; t.chiamaBanco = id; registra(t, g, "banco", g.puntata); distribuisci(t); return t; }
    if (a === "bet") { g.puntata = importo(); registra(t, g, "bet", g.puntata); }
    else registra(t, g, "passa", 0);
    avantiPuntate(t, i);
    return t;
  }
  // fase punto: scelta sul 5
  registra(t, g, a, 0);
  pescaPunto(t, a === "carta");
  finisci(t);
  return t;
}

function infoDecisione(t, id) {
  const i = idx(t, id);
  if (i < 0) throw new Error("Giocatore non seduto: " + id);
  const g = t.giocatori[i];
  const az = azioni(t, id);
  const lim = {};
  const bet = az.find((x) => x.id === "bet");
  if (bet) lim.bet = { min: bet.min, max: bet.max };
  let mie = [];
  if (g.id === t.giocaPunto) mie = [...t.punto];
  else if (g.id === t.bancoId) mie = [...t.banco];
  return {
    variante: "chemin_de_fer", fase: "baccarat", sottofase: t.fase, ruolo: g.id === t.bancoId ? "banchiere" : "puntatore",
    mie, tavolo: [], visibili: {}, punti: mie.length ? punti(mie) : undefined,
    piatto: t.giocatori.reduce((s, x) => s + x.puntata, 0), banca: t.banca, daChiamare: 0, rilancioMin: t.opz.puntataMin,
    gettoni: g.gettoni, posizione: "medio", attivi: t.giocatori.filter((x) => x.inMano && !x.esce).length,
    avversari: t.giocatori.filter((x) => x.id !== id && x.inMano).map((x) => ({ id: x.id, gettoni: x.gettoni, ultimaAzione: x.ultima, bot: x.bot })),
    azioniMano: t.azioniMano.map((x) => ({ ...x })), azioni: az.map((x) => x.id), limiti: lim, buioGrande: t.opz.puntataMin,
  };
}

function vista(t, chi) {
  const nomeAz = (a) => (a ? NOMI[a] || T(a, a) : null);
  const posti = t.giocatori.map((g) => ({
    id: g.id, nome: g.nome, gettoni: g.gettoni, puntata: g.id === t.bancoId ? t.banca : g.puntata, carte: [], bot: g.bot, livello: g.livello,
    attivo: g.inMano && !g.esce, turno: turno(t) === g.id, mazziere: g.id === t.bancoId, banchiere: g.id === t.bancoId,
    ultimaAzione: nomeAz(g.ultima), uscito: g.esce || undefined,
  }));
  const vede = (chiTiene) => t.finita || chi === chiTiene;
  const nomeDi = (id) => (idx(t, id) >= 0 ? t.giocatori[idx(t, id)].nome : "");
  const zone = [{ tipo: "posti", posti }];
  if (t.punto.length) zone.push({ tipo: "carte", titolo: T(`Punto (${nomeDi(t.giocaPunto)})`, `Punto (${nomeDi(t.giocaPunto)})`), carte: vede(t.giocaPunto) ? [...t.punto] : t.punto.map(() => "??"), nota: vede(t.giocaPunto) ? T(String(punti(t.punto)), String(punti(t.punto))) : undefined });
  if (t.banco.length) zone.push({ tipo: "carte", titolo: T(`Banco (${nomeDi(t.bancoId)})`, `Banco (${nomeDi(t.bancoId)})`), carte: vede(t.bancoId) ? [...t.banco] : t.banco.map(() => "??"), nota: vede(t.bancoId) ? T(String(punti(t.banco)), String(punti(t.banco))) : undefined });
  zone.push({ tipo: "testo", testo: T(`Banca: ${t.banca} · Puntate contro il banco: ${t.giocatori.reduce((s, x) => s + x.puntata, 0)} · Puntata minima ${t.opz.puntataMin}`, `Bank: ${t.banca} · Bets against the bank: ${t.giocatori.reduce((s, x) => s + x.puntata, 0)} · Minimum bet ${t.opz.puntataMin}`) });
  let messaggio = t.messaggio;
  if (!t.finita && turno(t) !== null) {
    const g = t.giocatori[t.turnoIdx];
    if (t.fase === "banca") messaggio = T(`${g.nome} decide la banca o passa la mano.`, `${g.nome} sets the bank or passes the shoe.`);
    else if (t.fase === "puntate") messaggio = T(`Banca ${t.banca}, ne restano da coprire ${residuo(t)}: tocca a ${g.nome}.`, `Bank ${t.banca}, ${residuo(t)} still open: ${g.nome} to act.`);
  }
  return { zone, messaggio };
}

function strategiaBot(info, livello, rng) {
  const has = (x) => (info.azioni || []).includes(x);
  livello = livello || "esperto";
  if (has("carta") && has("stai")) {
    const p = info.punti ?? 5;
    if (p <= 4) return { id: "carta" };
    if (p >= 6) return { id: "stai" };
    return { id: sceltaCartaSul5(livello, rng) };
  }
  if (info.ruolo === "banchiere" && has("passa") && info.limiti.bet) {
    if (rng.num() < (livello === "principiante" ? 0.05 : 0.12)) return { id: "passa" };
    const fr = livello === "principiante" ? 0.3 : livello === "squalo" ? 0.15 : 0.1;
    return { id: "bet", importo: importoBot(info.limiti.bet, info.gettoni, fr, rng) };
  }
  if (info.ruolo === "banchiere") return { id: "passa" };
  const pBanco = livello === "principiante" ? 0.25 : livello === "squalo" ? 0.15 : 0.05;
  if (has("banco") && info.banca <= info.gettoni * (livello === "principiante" ? 0.6 : 0.25) && rng.num() < pBanco) return { id: "banco" };
  const pGioca = livello === "principiante" ? 0.85 : livello === "squalo" ? 0.7 : 0.6;
  if (has("bet") && rng.num() < pGioca) return { id: "bet", importo: importoBot(info.limiti.bet, info.gettoni, quota(livello), rng) };
  return { id: "passa" };
}

export default {
  id: "chemin_de_fer",
  nome: { it: "Chemin de fer", en: "Chemin de fer" },
  regole: {
    it: "Baccarat tra giocatori: chi tiene il banco decide la banca (o passa la mano al vicino); gli altri, a turno, puntano contro il banco fino a coprire la banca, oppure dicono «Banco!» e la coprono da soli. Si danno due carte al punto (giocato da chi ha detto banco o dalla puntata più alta) e due al banco: conta l'unità della somma (figure e dieci valgono 0, l'asso 1); 8 o 9 è naturale. Il punto pesca con 0-4, sta con 6-7 e sul 5 sceglie «carta» o «sto»; il banco segue la tabella classica del punto banco. Se vince il banco incassa le puntate e tiene la mano; se vince il punto paga 1:1 e il banco passa a destra; pareggio: tutto resta com'era. Nessuna commissione.",
    en: "Baccarat between players: the banker sets the bank (or passes the shoe to the next player); the others in turn bet against the bank until it is covered, or call «Banco!» to cover it alone. Two cards go to the punto (played by whoever called banco or by the largest bet) and two to the banker: only the last digit of the total counts (tens and faces 0, ace 1); 8 or 9 is a natural. The punto draws on 0-4, stands on 6-7 and on 5 chooses «draw» or «stand»; the banker follows the classic punto banco table. If the bank wins it collects the bets and keeps the shoe; if the punto wins the bank pays 1:1 and passes to the right; a tie returns everything. No commission.",
  },
  posti: { min: 2, max: 8 },
  crea, siedi, alzati, aggiornaGettoni, imposta, nuovaMano, turno, azioni, agisci,
  manoFinita: (t) => !!t.finita,
  risultato: (t) => (t.finita ? t.risultato.map((r) => ({ ...r })) : []),
  infoDecisione, vista, strategiaBot,
};

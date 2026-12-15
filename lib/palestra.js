// Palestra: l'allievo gioca migliaia di mani simulate (crediti finti) per vedere se una modifica funziona.
// Non tocca i crediti veri. Restituisce la curva dei gettoni, i numeri principali e gli errori tipici.
import { rngSeme } from "./rng.js?v=mxp4n2ul";
import { mossaBlackjack, mossaTavolo, tabellaBase, ricordaMano, profiloBase } from "./allievo.js?v=mxp4n2ul";
import { creaBot, decisioneBot } from "./bot.js?v=mxp4n2ul";

export const MANI_MAX = 20000;
const PUNTI_CURVA = 120;

function campiona(curva) {
  if (curva.length <= PUNTI_CURVA) return curva;
  const passo = curva.length / PUNTI_CURVA;
  const out = [];
  for (let i = 0; i < PUNTI_CURVA; i++) out.push(curva[Math.floor(i * passo)]);
  out.push(curva[curva.length - 1]);
  return out;
}

// --------------------------------------------------------------- blackjack
export function palestraBlackjack(mod, profilo, lezioni, mani, seme) {
  const rng = rngSeme(seme);
  const base = { ...profiloBase(), blackjack: { ...profiloBase().blackjack, tabella: tabellaBase() } };
  let gettoni = 1000, sabot = null, puntato = 0, restituito = 0;
  const curva = [gettoni];
  const n = { vinte: 0, perse: 0, pari: 0, blackjack: 0, errori: 0, mosse: 0, ricariche: 0 };
  const erroriTipici = {};
  for (let k = 0; k < mani; k++) {
    if (gettoni < 10) { gettoni += 1000; n.ricariche++; }
    // puntata: unità per gestione capitale, moltiplicata dal conteggio se c'è la lezione
    const quota = lezioni.includes("gestione_capitale") ? profilo.carattere.capitale : 2;
    let imp = Math.max(mod.min || 1, Math.floor((gettoni * quota) / 100));
    if (sabot && profilo.blackjack.conteggio && lezioni.includes("conteggio")) {
      const vero = -sabot.reduce((s, x) => s + ("23456".includes(x[0]) ? 1 : "TJQKA".includes(x[0]) ? -1 : 0), 0) / Math.max(0.5, sabot.length / 52);
      imp *= Math.max(1, Math.min(profilo.blackjack.scalaPuntate, Math.floor(vero)));
    }
    imp = Math.min(imp, mod.max || 500, gettoni);
    let st = mod.nuova(rng, [{ tipo: mod.scommesse[0].id, importo: imp }], sabot ? { sabot } : {});
    let pagato = imp, giri = 0;
    while (!st.finito && giri++ < 40) {
      const info = mod.infoDecisione(st);
      const a = mossaBlackjack(profilo, info);
      const giusta = mossaBlackjack(base, info);
      n.mosse++;
      if (a !== giusta) {
        n.errori++;
        const chiave = `${info.morbido ? "morbido" : info.coppia ? "coppia" : "duro"} ${info.totale} vs ${info.cartaBanco[0] === "T" || "JQK".includes(info.cartaBanco[0]) ? "10" : info.cartaBanco[0]}: ${a} / ${giusta}`;
        erroriTipici[chiave] = (erroriTipici[chiave] || 0) + 1;
      }
      const az = mod.azioni(st);
      let scelta = az.find((x) => x.id === a) || az[0];
      if ((scelta.costo || 0) > gettoni - pagato) scelta = az.find((x) => !x.costo) || scelta;
      pagato += scelta.costo || 0;
      st = mod.agisci(st, scelta.id, rng);
    }
    const e = mod.esito(st);
    const r = Math.floor(e.restituito || 0);
    puntato += pagato; restituito += r;
    if (r > pagato) n.vinte++; else if (r < pagato) n.perse++; else n.pari++;
    if (r === Math.floor(pagato * 2.5) && pagato === imp) n.blackjack++;
    gettoni += r - pagato;
    if (st.sabot) sabot = st.sabot;
    curva.push(gettoni);
  }
  const top = Object.entries(erroriTipici).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => ({ situazione: k, volte: v }));
  return {
    gioco: "blackjack", mani, curva: campiona(curva), finale: gettoni - n.ricariche * 1000,
    ritorno: puntato ? restituito / puntato : 0, ...n, erroriTipici: top,
  };
}

// --------------------------------------------------------------- poker e tavoli
export function palestraTavolo(mod, profilo, lezioni, mani, livello, avversari, seme) {
  const rng = rngSeme(seme);
  avversari = Math.max(1, Math.min(7, avversari || 5));
  const bui = { buioPiccolo: 5, buioGrande: 10, ante: mod.id === "poker_stud7" || mod.id === "poker_draw5" ? 2 : 0, puntataMin: 10 };
  let tav = mod.crea(bui);
  tav = mod.siedi(tav, { id: "allievo", nome: profilo.nome, gettoni: 1000, bot: false });
  const bots = creaBot(avversari, rng);
  bots.forEach((b, i) => { tav = mod.siedi(tav, { id: "b" + i, nome: b.nome, gettoni: 1000, bot: true, livello: livello || b.livello }); });
  const memoria = {};
  let netto = 0;
  const curva = [0];
  const n = { giocate: 0, vinte: 0, rilanci: 0, ricariche: 0, mosse: 0 };
  for (let k = 0; k < mani; k++) {
    tav = mod.nuovaMano(tav, rng);
    let giri = 0, haGiocato = false;
    while (!mod.manoFinita(tav) && mod.turno(tav) != null && giri++ < 400) {
      const chi = mod.turno(tav);
      const info = mod.infoDecisione(tav, chi);
      let d;
      if (chi === "allievo") {
        d = mossaTavolo(profilo, info, lezioni, rng, memoria);
        n.mosse++;
        if (["call", "bet", "raise", "allin"].includes(d.id)) haGiocato = true;
        if (["bet", "raise", "allin"].includes(d.id)) n.rilanci++;
      } else d = decisioneBot(mod, info, livello || "esperto", rng, memoria);
      const az = mod.azioni(tav, chi);
      const a = az.find((x) => x.id === d.id);
      if (!a) d = az.find((x) => ["check", "stai", "call", "fold"].includes(x.id)) ? { id: az.find((x) => ["check", "stai", "call", "fold"].includes(x.id)).id } : { id: az[0].id, importo: az[0].min };
      else if (["bet", "raise"].includes(a.id)) d.importo = Math.max(a.min ?? 0, Math.min(a.max ?? Infinity, Math.round(d.importo ?? a.min ?? 0)));
      tav = mod.agisci(tav, chi, d, rng);
    }
    try { ricordaMano(memoria, mod.infoDecisione(tav, "allievo").azioniMano); } catch {}
    const ris = mod.risultato(tav);
    const mio = ris.find((r) => r.id === "allievo");
    if (haGiocato) n.giocate++;
    if (mio && mio.vinto > 0) n.vinte++;
    netto += mio ? mio.vinto : 0;
    curva.push(netto);
    // ricariche: chi resta senza gettoni riparte da 1000 (i conti dell'allievo restano nel netto)
    const v = mod.vista(tav, null).zone.find((z) => z.tipo === "posti");
    for (const p of v ? v.posti : []) if (p.gettoni <= 0) {
      tav = mod.aggiornaGettoni(tav, p.id, 1000);
      if (p.id === "allievo") n.ricariche++;
    }
  }
  return {
    gioco: mod.id, mani, curva: campiona(curva), finale: netto, livello: livello || "misto", avversari,
    maniGiocatePct: mani ? n.giocate / mani : 0, maniVintePct: mani ? n.vinte / mani : 0,
    aggressivitaPct: n.mosse ? n.rilanci / n.mosse : 0, ricariche: n.ricariche,
  };
}

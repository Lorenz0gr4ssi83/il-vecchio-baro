// Partite ai giochi contro il banco: il server tiene lo stato, toglie e paga i crediti.
import { mossaBlackjack, puntata, lezioniSbloccate } from "./allievo.js?v=mxp4ajd0";
import { inChiaro } from "./testi.js?v=mxp4ajd0";

export function creaPartite(archivio, giochi, rngFn) {
  // le partite aperte stanno nel giocatore (g.sessioni) e quindi sono salvate su disco:
  // se il PC si spegne a metà mano, la puntata non va persa
  const sess = (g) => (g.sessioni ||= {});
  const gioco = (id) => { const x = giochi[id]; if (!x) throw new Error("gioco_inesistente"); return x; };

  function risposta(g, gid, stato, extra = {}) {
    const mod = gioco(gid);
    const r = { gioco: gid, vista: inChiaro(mod.vista(stato)), azioni: stato.finito ? [] : inChiaro(mod.azioni(stato)), finito: !!stato.finito, crediti: g.crediti, ...extra };
    if (stato.finito) r.esito = inChiaro(stato._esito);
    return r;
  }

  function chiudi(g, gid, stato) {
    const mod = gioco(gid);
    const e = mod.esito(stato);
    const restituito = Math.max(0, Math.floor(e.restituito || 0));
    if (restituito > 0) archivio.movimento(g, restituito, gid);
    // contesto da conservare (sabot del blackjack, jackpot)
    if (stato.sabot) g.contesto[gid] = { sabot: stato.sabot };
    if (gid === "slot_jackpot") {
      const s = archivio.stato;
      s.jackpot = Math.max(mod.jackpotIniziale || 0, (s.jackpot || mod.jackpotIniziale || 0) + (e.contributoJackpot || 0) - (e.jackpotVinto || 0));
      if (e.jackpotVinto) s.jackpot = mod.jackpotIniziale || 0;
    }
    stato._esito = { puntato: e.puntato, restituito, netto: restituito - stato._puntato, dettaglio: e.dettaglio };
    archivio.registraPartita(g, { gioco: gid, puntato: stato._puntato, restituito, allievo: !!stato._allievo });
    g.mani = (g.mani || 0) + 1;
    delete sess(g)[gid];
  }

  function contesto(g, gid) {
    const c = { ...(g.contesto[gid] || {}) };
    if (gid === "slot_jackpot") c.jackpot = archivio.stato.jackpot || gioco(gid).jackpotIniziale || 0;
    return c;
  }

  function controllaPuntate(mod, puntate) {
    if (!Array.isArray(puntate) || !puntate.length || puntate.length > 40) throw new Error("puntate_non_valide");
    let tot = 0;
    for (const p of puntate) {
      const imp = Number(p.importo);
      if (!Number.isInteger(imp) || imp < (mod.min || 1) || imp > (mod.max || 500)) throw new Error("importo_fuori_limiti");
      if (!mod.scommesse.some((s) => s.id === p.tipo)) throw new Error("puntata_non_valida");
      tot += imp;
    }
    return tot;
  }

  const p = {
    corrente(g, gid) {
      const st = sess(g)[gid];
      return st ? risposta(g, gid, st) : null;
    },
    nuova(g, gid, puntate, allievo = false) {
      const mod = gioco(gid);
      if (sess(g)[gid]) throw new Error("partita_in_corso");
      const pulite = puntate.map((x) => ({ tipo: x.tipo, importo: Number(x.importo), ...(x.valore !== undefined ? { valore: x.valore } : {}) }));
      const tot = controllaPuntate(mod, pulite);
      if (g.crediti < tot) throw new Error("crediti_insufficienti");
      archivio.movimento(g, -tot, gid);
      let stato;
      try { stato = mod.nuova(rngFn(), pulite, contesto(g, gid)); }
      catch (e) { archivio.movimento(g, tot, gid + ":annullata"); throw new Error("puntate_non_valide:" + e.message); }
      stato._puntato = tot;
      stato._allievo = allievo;
      sess(g)[gid] = stato;
      if (stato.finito) chiudi(g, gid, stato);
      return risposta(g, gid, stato);
    },
    agisci(g, gid, idAzione) {
      const mod = gioco(gid);
      const stato = sess(g)[gid];
      if (!stato) throw new Error("nessuna_partita");
      const az = mod.azioni(stato).find((a) => a.id === idAzione);
      if (!az) throw new Error("azione_non_ammessa");
      const costo = Math.max(0, Math.floor(az.costo || 0));
      if (costo > g.crediti) throw new Error("crediti_insufficienti");
      if (costo) archivio.movimento(g, -costo, gid);
      let nuovo;
      try { nuovo = mod.agisci(stato, idAzione, rngFn()); }
      catch (e) { if (costo) archivio.movimento(g, costo, gid + ":annullata"); throw new Error("azione_non_ammessa:" + e.message); }
      nuovo._puntato = stato._puntato + costo;
      nuovo._allievo = stato._allievo;
      sess(g)[gid] = nuovo;
      if (nuovo.finito) chiudi(g, gid, nuovo);
      return risposta(g, gid, nuovo);
    },
    // L'allievo (o l'IA del giocatore) inizia una partita: la puntata la decide l'allievo con le sue regole
    iniziaAllievo(g, gid, profilo) {
      const mod = gioco(gid);
      const lez = lezioniSbloccate(g.xp || 0);
      const c = contesto(g, gid);
      let importo = puntata(profilo, g.crediti, lez, { min: mod.min || 1, max: mod.max || 500, carteUscite: null, mazzi: 6 });
      if (c.sabot && profilo.blackjack.conteggio && lez.includes("conteggio")) {
        const hilo = c.sabot.reduce((s, x) => s + ("23456".includes(x[0]) ? 1 : "TJQKA".includes(x[0]) ? -1 : 0), 0);
        const vero = -hilo / Math.max(0.5, c.sabot.length / 52);
        importo = Math.min(mod.max || 500, g.crediti, importo * Math.max(1, Math.min(profilo.blackjack.scalaPuntate, Math.floor(vero))));
      }
      const base = (mod.puntateProva && mod.puntateProva[0]) || [{ tipo: mod.scommesse[0].id, importo }];
      const puntate = base.map((x) => ({ ...x, importo: Math.max(mod.min || 1, Math.min(mod.max || 500, Math.floor(importo / base.length) || 1)) }));
      return p.nuova(g, gid, puntate, true);
    },
    // Una sola mossa decisa dall'allievo con le regole della bottega (serve anche quando l'IA del giocatore non risponde)
    mossaAllievo(g, gid, profilo) {
      const mod = gioco(gid);
      const stato = sess(g)[gid];
      if (!stato) throw new Error("nessuna_partita");
      const a = typeof mod.infoDecisione === "function" ? mossaBlackjack(profilo, mod.infoDecisione(stato)) : mod.strategia(stato);
      const ammesse = mod.azioni(stato);
      let scelta = ammesse.find((x) => x.id === a) || ammesse.find((x) => x.id === mod.strategia(stato)) || ammesse[0];
      if ((scelta.costo || 0) > g.crediti) scelta = ammesse.find((x) => !x.costo) || scelta;
      const r = p.agisci(g, gid, scelta.id);
      r.mossa = inChiaro(scelta.nome);
      return r;
    },
    // Quello che serve all'IA del giocatore per decidere (solo ciò che il giocatore vede)
    situazione(g, gid) {
      const mod = gioco(gid);
      const stato = sess(g)[gid];
      if (!stato) return null;
      return { vista: inChiaro(mod.vista(stato)), info: typeof mod.infoDecisione === "function" ? mod.infoDecisione(stato) : null, regole: mod.regole };
    },
    // L'allievo gioca una partita intera al posto del giocatore e racconta le mosse
    allievo(g, gid, profilo) {
      const mod = gioco(gid);
      const lez = lezioniSbloccate(g.xp || 0);
      const c = contesto(g, gid);
      const imp = puntata(profilo, g.crediti, lez, { min: mod.min || 1, max: mod.max || 500,
        carteUscite: null, mazzi: 6 });
      // con il conteggio l'allievo guarda il sabot rimasto (equivale a contare tutte le carte uscite)
      let importo = imp;
      if (c.sabot && profilo.blackjack.conteggio && lez.includes("conteggio")) {
        const rimaste = c.sabot.length;
        const hilo = c.sabot.reduce((s, x) => s + ("23456".includes(x[0]) ? 1 : "TJQKA".includes(x[0]) ? -1 : 0), 0);
        const vero = -hilo / Math.max(0.5, rimaste / 52);
        importo = Math.min(mod.max || 500, g.crediti, imp * Math.max(1, Math.min(profilo.blackjack.scalaPuntate, Math.floor(vero))));
      }
      const base = (mod.puntateProva && mod.puntateProva[0]) || [{ tipo: mod.scommesse[0].id, importo }];
      const puntate = base.map((x) => ({ ...x, importo: Math.max(mod.min || 1, Math.min(mod.max || 500, Math.floor(importo / base.length) || 1)) }));
      let r = p.nuova(g, gid, puntate, true);
      const mosse = [];
      let giri = 0;
      while (!r.finito && giri++ < 60) {
        const stato = sess(g)[gid];
        let a;
        if (typeof mod.infoDecisione === "function") a = mossaBlackjack(profilo, mod.infoDecisione(stato));
        else a = mod.strategia(stato);
        const ammesse = mod.azioni(stato);
        let scelta = ammesse.find((x) => x.id === a) || ammesse.find((x) => x.id === mod.strategia(stato)) || ammesse[0];
        if ((scelta.costo || 0) > g.crediti) scelta = ammesse.find((x) => !x.costo) || scelta;
        mosse.push(inChiaro(scelta.nome));
        r = p.agisci(g, gid, scelta.id);
      }
      r.mosse = mosse;
      return r;
    },
  };
  return p;
}

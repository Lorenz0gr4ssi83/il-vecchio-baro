// Tavoli condivisi del free game (poker, chemin de fer, baccarat banque): amici, allievi e bot allo stesso tavolo.
// Gettoni: chi si siede cambia crediti in gettoni (i crediti vanno al banco) e quando si alza riceve i gettoni in crediti.
// I bot usano gettoni del banco. Così giocatori + banco restano sempre uguali.
import { creaBot, decisioneBot } from "./bot.js?v=mxp4n2ul";
import { mossaTavolo, lezioniSbloccate, ricordaMano } from "./allievo.js?v=mxp4n2ul";
import { inChiaro } from "./testi.js?v=mxp4n2ul";

const POSTI = 6;
const BOT_MINIMI = 3;          // giocatori minimi al tavolo: i posti mancanti li prendono i bot
const ATTESA_UMANO = 45000;    // ms: poi decide l'allievo al suo posto
const PAUSA_BOT = 900;         // ms tra una mossa e l'altra dei bot
const PAUSA_MANO = 3500;       // ms tra una mano e la successiva

export function creaStanze(archivio, tavoli, eventi, rngFn, profiloDi) {
  const stanze = {}; // id tavolo -> stanza

  function opzioniTavolo(id) {
    if (id === "chemin_de_fer" || id === "baccarat_banque") return { puntataMin: 10, buioPiccolo: 5, buioGrande: 10 };
    return { buioPiccolo: 5, buioGrande: 10, ante: id === "poker_stud7" || id === "poker_draw5" ? 2 : 0 };
  }

  function stanza(id) {
    if (!tavoli[id]) throw new Error("tavolo_inesistente");
    if (!stanze[id]) stanze[id] = { id, tav: tavoli[id].crea(opzioniTavolo(id)), posti: {}, timer: null, inMano: false, memoria: {}, scadenza: null };
    return stanze[id];
  }

  const umani = (st) => Object.values(st.posti).filter((p) => !p.bot);

  function pubblica(st) {
    const mod = tavoli[st.id];
    eventi.ognuno((c) => c.dove === "tavolo:" + st.id, "tavolo", (chi) => {
      const mio = Object.values(st.posti).find((p) => p.chi === chi);
      let vista;
      try { vista = inChiaro(mod.vista(st.tav, mio ? mio.id : null)); } catch (e) { vista = { zone: [], messaggio: { it: e.message, en: e.message } }; }
      const turno = st.inMano ? mod.turno(st.tav) : null;
      return {
        tavolo: st.id, vista, mioPosto: mio ? mio.id : null, mioTurno: !!mio && turno === mio.id,
        azioni: mio && turno === mio.id ? inChiaro(mod.azioni(st.tav, mio.id)) : [],
        // per "La mia IA": solo quello che questo giocatore può sapere
        info: mio && turno === mio.id ? (() => { try { return mod.infoDecisione(st.tav, mio.id); } catch { return null; } })() : null,
        allievoAttivo: mio ? !!mio.allievo : false, scadenza: mio && turno === mio.id ? st.scadenza : null,
        bot: Object.values(st.posti).filter((p) => p.bot).map((p) => p.id),
      };
    });
    eventi.onCambio?.();
  }

  function siediBot(st, quanti) {
    const mod = tavoli[st.id];
    const usati = Object.values(st.posti).map((p) => p.nome);
    for (const b of creaBot(quanti, rngFn(), usati)) {
      const id = "bot-" + Math.random().toString(36).slice(2, 8);
      const gettoni = 1000;
      archivio.stato.banco -= gettoni;
      st.tav = mod.siedi(st.tav, { id, nome: b.nome, gettoni, bot: true, livello: b.livello });
      st.posti[id] = { id, nome: b.nome, bot: true, livello: b.livello, gettoni };
    }
  }

  function chiudiMano(st) {
    const mod = tavoli[st.id];
    let ris = [];
    try { ris = mod.risultato(st.tav); } catch {}
    for (const r of ris) {
      const p = st.posti[r.id];
      if (p && !p.bot && r.vinto) {
        const g = archivio.giocatore(p.chi);
        if (g) archivio.registraPartita(g, { gioco: st.id, puntato: Math.max(0, -r.vinto), restituito: Math.max(0, r.vinto), netto: r.vinto, allievo: !!p.allievo });
      }
    }
    try { ricordaMano(st.memoria, mod.infoDecisione(st.tav, Object.keys(st.posti)[0])?.azioniMano); } catch {}
    st.inMano = false;
    // bot senza gettoni: escono e ne entra un altro
    for (const [id, p] of Object.entries(st.posti)) {
      const gettoni = gettoniDi(st, id);
      if (p.bot && gettoni <= 0) { st.tav = mod.alzati(st.tav, id); delete st.posti[id]; }
      if (!p.bot && (gettoni <= 0 || p.esce)) alzaUmano(st, id);
    }
    pubblica(st);
    programma(st, PAUSA_MANO);
  }

  function gettoniDi(st, id) {
    try {
      const v = tavoli[st.id].vista(st.tav, null);
      const z = v.zone.find((x) => x.tipo === "posti");
      const p = z && z.posti.find((x) => x.id === id);
      return p ? p.gettoni : 0;
    } catch { return 0; }
  }

  function alzaUmano(st, id) {
    const mod = tavoli[st.id];
    const p = st.posti[id];
    st.tav = mod.alzati(st.tav, id);
    const gettoni = (st.tav.usciti && st.tav.usciti[id]) ?? p.gettoni ?? 0;
    if (st.tav.usciti) delete st.tav.usciti[id];
    const g = archivio.giocatore(p.chi);
    if (g && gettoni > 0) archivio.movimento(g, gettoni, st.id + ":uscita");
    delete st.posti[id];
  }

  function svuota(st) {
    // nessun amico al tavolo: i bot si alzano e i loro gettoni tornano al banco
    const mod = tavoli[st.id];
    for (const [id, p] of Object.entries(st.posti)) {
      if (!p.bot) continue;
      st.tav = mod.alzati(st.tav, id);
      const gettoni = (st.tav.usciti && st.tav.usciti[id]) ?? 0;
      archivio.stato.banco += gettoni;
      if (st.tav.usciti) delete st.tav.usciti[id];
      delete st.posti[id];
    }
    archivio.salva();
  }

  function programma(st, ms) {
    clearTimeout(st.timer);
    st.timer = setTimeout(() => passo(st), ms);
  }

  // Un passo del tavolo: nuova mano, mossa di un bot/allievo, o attesa dell'amico
  function passo(st) {
    const mod = tavoli[st.id];
    try {
      if (!st.inMano) {
        if (!umani(st).length) { svuota(st); pubblica(st); return; }
        const mancano = Math.max(0, BOT_MINIMI - Object.keys(st.posti).length);
        if (mancano) siediBot(st, mancano);
        st.tav = mod.nuovaMano(st.tav, rngFn());
        st.inMano = true;
      }
      if (mod.manoFinita(st.tav)) return chiudiMano(st);
      const t = mod.turno(st.tav);
      if (t == null) return chiudiMano(st);
      const p = st.posti[t];
      const info = mod.infoDecisione(st.tav, t);
      if (!p || p.bot) {
        const d = decisioneBot(mod, info, p ? p.livello : "esperto", rngFn(), st.memoria);
        st.tav = mod.agisci(st.tav, t, valida(mod, st, t, d), rngFn());
        pubblica(st);
        return programma(st, PAUSA_BOT);
      }
      if (p.allievo || (st.scadenza && Date.now() >= st.scadenza)) {
        const g = archivio.giocatore(p.chi);
        const d = mossaTavolo(profiloDi(g), info, lezioniSbloccate(g?.xp || 0), rngFn(), st.memoria);
        st.scadenza = null;
        st.tav = mod.agisci(st.tav, t, valida(mod, st, t, d), rngFn());
        pubblica(st);
        return programma(st, PAUSA_BOT);
      }
      if (!st.scadenza) st.scadenza = Date.now() + ATTESA_UMANO;
      pubblica(st);
      programma(st, Math.max(200, st.scadenza - Date.now()));
    } catch (e) {
      // errore di un modulo: si chiude la mano senza bloccare il tavolo
      st.errore = e.message;
      st.inMano = false;
      pubblica(st);
      programma(st, PAUSA_MANO);
    }
  }

  // se una decisione non è ammessa si ripiega su check/call/fold
  function valida(mod, st, id, d) {
    const az = mod.azioni(st.tav, id);
    const a = az.find((x) => x.id === d?.id);
    if (a) {
      if (a.min !== undefined && d.importo !== undefined) d.importo = Math.max(a.min, Math.min(a.max ?? d.importo, Math.round(d.importo)));
      if (a.min !== undefined && d.importo === undefined && ["bet", "raise"].includes(a.id)) d.importo = a.min;
      return d;
    }
    for (const x of ["check", "stai", "passa", "call", "fold"]) if (az.find((y) => y.id === x)) return { id: x };
    return { id: az[0].id, importo: az[0].min };
  }

  return {
    elenco() {
      return Object.keys(tavoli).map((id) => {
        const st = stanze[id];
        return { id, nome: tavoli[id].nome, regole: tavoli[id].regole,
          seduti: st ? Object.values(st.posti).map((p) => ({ nome: p.nome, bot: !!p.bot, livello: p.livello })) : [], posti: POSTI };
      });
    },
    siedi(g, id, gettoni) {
      const st = stanza(id);
      const chi = archivio.chiave(g.nome);
      if (Object.values(st.posti).some((p) => p.chi === chi)) throw new Error("gia_seduto");
      if (Object.keys(st.posti).length >= POSTI) {
        // libera il posto di un bot fra una mano e l'altra
        const bot = Object.values(st.posti).find((p) => p.bot);
        if (!bot || st.inMano) throw new Error("tavolo_pieno");
        st.tav = tavoli[id].alzati(st.tav, bot.id);
        archivio.stato.banco += (st.tav.usciti && st.tav.usciti[bot.id]) ?? 0;
        delete st.posti[bot.id];
      }
      gettoni = Math.floor(Number(gettoni));
      if (!Number.isInteger(gettoni) || gettoni < 100 || gettoni > 5000) throw new Error("gettoni_fuori_limiti");
      if (g.crediti < gettoni) throw new Error("crediti_insufficienti");
      archivio.movimento(g, -gettoni, id + ":entrata");
      const pid = "u-" + chi.replace(/[^a-z0-9]/g, "").slice(0, 10) + "-" + Math.random().toString(36).slice(2, 5);
      st.tav = tavoli[id].siedi(st.tav, { id: pid, nome: g.nome, gettoni, bot: false });
      st.posti[pid] = { id: pid, chi, nome: g.nome, bot: false, gettoni, allievo: false };
      pubblica(st);
      if (!st.inMano) programma(st, 800);
      return { posto: pid };
    },
    alzati(g, id) {
      const st = stanza(id);
      const chi = archivio.chiave(g.nome);
      const p = Object.values(st.posti).find((x) => x.chi === chi);
      if (!p) return { ok: true };
      if (st.inMano) { p.esce = true; p.allievo = true; pubblica(st); return { ok: true, dopoLaMano: true }; }
      alzaUmano(st, p.id);
      pubblica(st);
      return { ok: true };
    },
    agisci(g, id, azione) {
      const st = stanza(id);
      const chi = archivio.chiave(g.nome);
      const p = Object.values(st.posti).find((x) => x.chi === chi);
      if (!p) throw new Error("non_seduto");
      const mod = tavoli[id];
      if (!st.inMano || mod.turno(st.tav) !== p.id) throw new Error("non_tocca_a_te");
      const d = { id: String(azione.id) };
      if (azione.importo !== undefined) d.importo = Math.floor(Number(azione.importo));
      if (Array.isArray(azione.carte)) d.carte = azione.carte.map(String).slice(0, 5);
      st.tav = mod.agisci(st.tav, p.id, d, rngFn());
      st.scadenza = null;
      pubblica(st);
      programma(st, 300);
      return { ok: true };
    },
    allievo(g, id, attivo) {
      const st = stanza(id);
      const p = Object.values(st.posti).find((x) => x.chi === archivio.chiave(g.nome));
      if (!p) throw new Error("non_seduto");
      p.allievo = !!attivo;
      pubblica(st);
      programma(st, 300);
      return { ok: true };
    },
    // l'IA del giocatore non ha risposto bene o in tempo: muove subito l'allievo con le regole della bottega
    mossaAllievo(g, id) {
      const st = stanza(id);
      const p = Object.values(st.posti).find((x) => x.chi === archivio.chiave(g.nome));
      if (!p) throw new Error("non_seduto");
      const mod = tavoli[id];
      if (!st.inMano || mod.turno(st.tav) !== p.id) throw new Error("non_tocca_a_te");
      const d = mossaTavolo(profiloDi(g), mod.infoDecisione(st.tav, p.id), lezioniSbloccate(g.xp || 0), rngFn(), st.memoria);
      st.tav = mod.agisci(st.tav, p.id, valida(mod, st, p.id, d), rngFn());
      st.scadenza = null;
      pubblica(st);
      programma(st, 300);
      return { ok: true };
    },
    guarda(id) { const st = stanza(id); pubblica(st); },
    _stanze: stanze,
  };
}

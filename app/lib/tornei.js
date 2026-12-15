// Tornei: solo poker (4 varianti) e blackjack, 8 posti fissi.
// Gli amici iscrivono i loro allievi pagando la quota; quando il torneo parte i posti liberi li prendono i bot,
// che pagano la stessa quota con i crediti del banco. Montepremi: 50% al primo, 30% al secondo, 20% al terzo.
// Le vincite dei bot tornano al banco. Somma di giocatori + banco + montepremi sempre uguale.
import { creaBot } from "./bot.js";
import { decisioneBot } from "./bot.js";
import { mossaTavolo, mossaBlackjack, profiloBot, lezioniSbloccate, ricordaMano } from "./allievo.js";
import { TORNEO_POKER } from "./tavoli/index.js";
import { inChiaro } from "./testi.js";

export const POSTI_TORNEO = 8;
export const GIOCHI_TORNEO = [...TORNEO_POKER, "blackjack"];
export const QUOTE = [50, 100, 200, 500];
const PREMI = [0.5, 0.3, 0.2];
const GETTONI_POKER = 1500;
const GETTONI_BJ = 1000;
const MANI_BJ = 25;
const MAX_MANI_POKER = 400;

export function creaTornei(archivio, giochi, tavoli, eventi, rngFn) {
  const s = archivio.stato;
  const inCorso = {}; // id torneo -> dati di gioco non salvati (tavolo, timer)

  const trova = (id) => { const t = s.tornei.find((x) => x.id === Number(id)); if (!t) throw new Error("torneo_inesistente"); return t; };
  const pubblico = (t) => ({
    id: t.id, gioco: t.gioco, quota: t.quota, posti: POSTI_TORNEO, stato: t.stato, creato: t.creato, creatore: t.creatore,
    iscritti: t.iscritti.map((i) => ({ nome: i.nome, maestro: i.maestro || null, bot: !!i.bot, livello: i.livello || null, versione: i.versione || null })),
    montepremi: t.montepremi, classifica: t.classifica || null, mano: t.mano || 0, livelloBui: t.livelloBui || 1,
  });
  const avvisa = (t) => { eventi.tutti("tornei", { torneo: pubblico(t) }); archivio.salva(); };

  function crea(g, gioco, quota) {
    if (!GIOCHI_TORNEO.includes(gioco)) throw new Error("gioco_non_da_torneo");
    if (gioco === "blackjack" ? !giochi.blackjack : !tavoli[gioco]) throw new Error("gioco_non_disponibile");
    quota = Number(quota);
    if (!QUOTE.includes(quota)) throw new Error("quota_non_valida");
    const t = { id: ++s.contatoreTornei, gioco, quota, stato: "iscrizioni", creato: Date.now(), creatore: g.nome, iscritti: [], montepremi: 0 };
    s.tornei.unshift(t);
    if (s.tornei.length > 60) s.tornei.length = 60;
    avvisa(t);
    return pubblico(t);
  }

  function iscrivi(g, id, versione) {
    const t = trova(id);
    if (t.stato !== "iscrizioni") throw new Error("iscrizioni_chiuse");
    if (t.iscritti.length >= POSTI_TORNEO) throw new Error("torneo_pieno");
    const profilo = (g.allievi || []).find((a) => a.nome === versione);
    if (!profilo) throw new Error("versione_inesistente");
    const chi = archivio.chiave(g.nome);
    if (t.iscritti.filter((i) => i.chi === chi).length >= 2) throw new Error("massimo_due_allievi");
    if (g.crediti < t.quota) throw new Error("crediti_insufficienti");
    // la quota esce dal giocatore (movimento la porta al banco) e dal banco passa nel montepremi
    archivio.movimento(g, -t.quota, "torneo " + t.id);
    archivio.stato.banco -= t.quota;
    t.montepremi += t.quota;
    t.iscritti.push({ chi, maestro: g.nome, nome: g.nome + " · " + profilo.nome, versione: profilo.nome, profilo: structuredClone(profilo), lezioni: lezioniSbloccate(g.xp || 0) });
    avvisa(t);
    return pubblico(t);
  }

  function ritira(g, id, versione) {
    const t = trova(id);
    if (t.stato !== "iscrizioni") throw new Error("iscrizioni_chiuse");
    const chi = archivio.chiave(g.nome);
    const i = t.iscritti.findIndex((x) => x.chi === chi && x.versione === versione);
    if (i < 0) throw new Error("non_iscritto");
    t.iscritti.splice(i, 1);
    t.montepremi -= t.quota;
    archivio.stato.banco += t.quota;
    archivio.movimento(g, t.quota, "torneo " + t.id + ":ritiro");
    avvisa(t);
    return pubblico(t);
  }

  // Riempie i posti liberi con i bot: pagano la quota con i crediti del banco
  function riempiConBot(t, rng) {
    const mancano = POSTI_TORNEO - t.iscritti.length;
    const usati = t.iscritti.map((i) => i.nome);
    for (const b of creaBot(mancano, rng, usati)) {
      archivio.stato.banco -= t.quota;
      t.montepremi += t.quota;
      t.iscritti.push({ chi: null, nome: b.nome, bot: true, livello: b.livello });
    }
  }

  function avvia(g, id, opzioni = {}) {
    const t = trova(id);
    if (t.stato !== "iscrizioni") throw new Error("torneo_gia_partito");
    if (!t.iscritti.some((i) => !i.bot)) throw new Error("nessun_allievo_iscritto");
    const rng = rngFn();
    riempiConBot(t, rng);
    t.iscritti.forEach((i, k) => (i.posto = "p" + (k + 1)));
    t.stato = "in_corso";
    t.avvio = Date.now();
    t.mano = 0;
    t.eliminati = [];
    t.livelloBui = 1;
    t.diario = [];
    const g0 = { rng, memoria: {} };
    if (t.gioco === "blackjack") preparaBlackjack(t, g0);
    else preparaPoker(t, g0);
    inCorso[t.id] = g0;
    avvisa(t);
    if (opzioni.subito) { while (t.stato === "in_corso") passo(t); }
    else programma(t, 1200);
    return pubblico(t);
  }

  // PAUSA_TORNEO (ms) serve solo alle prove automatiche per far correre il torneo
  const pausaProve = Number(process.env.PAUSA_TORNEO) || 0;
  function programma(t, ms) {
    const g0 = inCorso[t.id];
    if (!g0) return;
    clearTimeout(g0.timer);
    g0.timer = setTimeout(() => { passo(t); if (t.stato === "in_corso") programma(t, pausaProve || g0.pausa || 700); }, pausaProve || ms);
  }

  // ---------------------------------------------------------------- poker
  function preparaPoker(t, g0) {
    const mod = tavoli[t.gioco];
    const bui = buiPerLivello(1);
    let tav = mod.crea({ buioPiccolo: bui[0], buioGrande: bui[1], ante: bui[2] });
    for (const i of t.iscritti) tav = mod.siedi(tav, { id: i.posto, nome: i.nome + (i.bot ? " [BOT]" : ""), gettoni: GETTONI_POKER, bot: !!i.bot, livello: i.livello });
    g0.tav = tav;
    g0.inMano = false;
    g0.pausa = 600;
  }
  // buio grande 20, 40, 80, ... (raddoppia a ogni livello); dal livello 3 anche l'ante
  const buiPerLivello = (l) => { const bb = 20 * 2 ** (l - 1); return [bb / 2, bb, l >= 3 ? bb / 10 : 0]; };

  function gettoniPoker(t, g0) {
    const v = tavoli[t.gioco].vista(g0.tav, null);
    const z = v.zone.find((x) => x.tipo === "posti");
    const m = {};
    for (const p of z ? z.posti : []) m[p.id] = p.gettoni;
    return m;
  }

  function passoPoker(t, g0) {
    const mod = tavoli[t.gioco];
    if (!g0.inMano) {
      const gettoni = gettoniPoker(t, g0);
      // eliminati: chi è rimasto senza gettoni (in ordine di uscita)
      for (const i of t.iscritti) if (!t.eliminati.includes(i.posto) && (gettoni[i.posto] || 0) <= 0) {
        t.eliminati.push(i.posto);
        try { g0.tav = mod.alzati(g0.tav, i.posto); } catch {}
      }
      const vivi = t.iscritti.filter((i) => !t.eliminati.includes(i.posto));
      if (vivi.length <= 1 || t.mano >= MAX_MANI_POKER) return chiudi(t, g0, gettoni);
      // bui che salgono ogni 10 mani
      const liv = 1 + Math.floor(t.mano / 10);
      if (liv !== t.livelloBui) {
        t.livelloBui = liv;
        const b = buiPerLivello(liv);
        g0.tav = mod.imposta(g0.tav, { buioPiccolo: b[0], buioGrande: b[1], ante: b[2] });
      }
      g0.tav = mod.nuovaMano(g0.tav, g0.rng);
      g0.inMano = true;
      t.mano++;
      return;
    }
    if (mod.manoFinita(g0.tav) || mod.turno(g0.tav) == null) {
      try { ricordaMano(g0.memoria, mod.infoDecisione(g0.tav, t.iscritti[0].posto).azioniMano); } catch {}
      g0.inMano = false;
      return;
    }
    const chi = mod.turno(g0.tav);
    const isc = t.iscritti.find((i) => i.posto === chi);
    const info = mod.infoDecisione(g0.tav, chi);
    let d = isc && !isc.bot
      ? mossaTavolo(isc.profilo, info, isc.lezioni, g0.rng, g0.memoria)
      : decisioneBot(mod, info, isc ? isc.livello : "esperto", g0.rng, g0.memoria);
    d = validaAzione(mod.azioni(g0.tav, chi), d);
    g0.tav = mod.agisci(g0.tav, chi, d, g0.rng);
  }

  function validaAzione(az, d) {
    const a = az.find((x) => x.id === d?.id);
    if (a) {
      if (["bet", "raise"].includes(a.id)) d.importo = Math.max(a.min ?? 0, Math.min(a.max ?? Infinity, Math.round(d.importo ?? a.min ?? 0)));
      return d;
    }
    for (const x of ["check", "stai", "call", "fold"]) if (az.find((y) => y.id === x)) return { id: x };
    return { id: az[0].id, importo: az[0].min };
  }

  // ---------------------------------------------------------------- blackjack
  function preparaBlackjack(t, g0) {
    g0.gettoni = Object.fromEntries(t.iscritti.map((i) => [i.posto, GETTONI_BJ]));
    g0.sabot = null;
    g0.giro = 0;
    g0.prossimo = 0;
    g0.ultime = {};
    g0.pausa = 450;
  }

  function puntataBjTorneo(i, gettoni, sabot, rng) {
    if (i.bot) {
      if (i.livello === "principiante") return Math.min(gettoni, 10 * (1 + rng.int(10)));
      if (i.livello === "esperto") return Math.min(gettoni, Math.max(10, Math.floor(gettoni * 0.06)));
      // squalo: conta le carte
      const vero = sabot ? -sabot.reduce((s, x) => s + ("23456".includes(x[0]) ? 1 : "TJQKA".includes(x[0]) ? -1 : 0), 0) / Math.max(0.5, sabot.length / 52) : 0;
      return Math.min(gettoni, Math.max(10, Math.floor(gettoni * 0.05) * Math.max(1, Math.min(4, Math.floor(vero)))));
    }
    const p = i.profilo;
    const quota = i.lezioni.includes("gestione_capitale") ? p.carattere.capitale : 2;
    let unita = Math.max(10, Math.floor((gettoni * Math.max(quota, 3)) / 100));
    if (sabot && p.blackjack.conteggio && i.lezioni.includes("conteggio")) {
      const vero = -sabot.reduce((s, x) => s + ("23456".includes(x[0]) ? 1 : "TJQKA".includes(x[0]) ? -1 : 0), 0) / Math.max(0.5, sabot.length / 52);
      unita *= Math.max(1, Math.min(p.blackjack.scalaPuntate, Math.floor(vero)));
    }
    return Math.min(gettoni, unita);
  }

  function passoBlackjack(t, g0) {
    const mod = giochi.blackjack;
    if (g0.giro >= MANI_BJ) return chiudi(t, g0, g0.gettoni);
    const i = t.iscritti[g0.prossimo];
    const gettoni = g0.gettoni[i.posto];
    if (gettoni >= 10) {
      const imp = Math.max(mod.min || 1, Math.min(mod.max || 500, puntataBjTorneo(i, gettoni, g0.sabot, g0.rng)));
      let st = mod.nuova(g0.rng, [{ tipo: mod.scommesse[0].id, importo: imp }], g0.sabot ? { sabot: g0.sabot } : {});
      let pagato = imp;
      let giri = 0;
      while (!st.finito && giri++ < 40) {
        const az = mod.azioni(st);
        let a;
        const info = mod.infoDecisione(st);
        if (i.bot) {
          a = i.livello === "principiante" && g0.rng.num() < 0.3 ? g0.rng.scegli(az).id : mossaBlackjack(profiloBot(i.livello), info);
        } else a = mossaBlackjack(i.profilo, info);
        let scelta = az.find((x) => x.id === a) || az.find((x) => x.id === mod.strategia(st)) || az[0];
        if ((scelta.costo || 0) > gettoni - pagato) scelta = az.find((x) => !x.costo) || scelta;
        pagato += scelta.costo || 0;
        st = mod.agisci(st, scelta.id, g0.rng);
      }
      const e = mod.esito(st);
      g0.gettoni[i.posto] = gettoni - pagato + Math.floor(e.restituito || 0);
      if (st.sabot) g0.sabot = st.sabot;
      g0.ultime[i.posto] = { vista: mod.vista(st), netto: Math.floor(e.restituito || 0) - pagato };
    }
    g0.prossimo++;
    if (g0.prossimo >= t.iscritti.length) { g0.prossimo = 0; g0.giro++; t.mano = g0.giro; }
  }

  // ---------------------------------------------------------------- fine torneo e premi
  function chiudi(t, g0, gettoni) {
    // classifica: prima chi ha più gettoni, poi gli eliminati dall'ultimo al primo
    const vivi = t.iscritti.filter((i) => !(t.eliminati || []).includes(i.posto)).sort((a, b) => (gettoni[b.posto] || 0) - (gettoni[a.posto] || 0));
    const usciti = [...(t.eliminati || [])].reverse().map((p) => t.iscritti.find((i) => i.posto === p));
    const ordine = [...vivi, ...usciti];
    let resto = t.montepremi;
    const premi = PREMI.map((q) => Math.floor(t.montepremi * q));
    premi[0] += t.montepremi - premi.reduce((x, y) => x + y, 0);
    t.classifica = ordine.map((i, k) => ({ posizione: k + 1, nome: i.nome, maestro: i.maestro || null, bot: !!i.bot, livello: i.livello || null, gettoni: gettoni[i.posto] || 0, premio: premi[k] || 0 }));
    for (const [k, i] of ordine.entries()) {
      const premio = premi[k] || 0;
      if (!premio) continue;
      resto -= premio;
      if (i.bot) archivio.stato.banco += premio;
      else {
        // il premio esce dal montepremi e passa dal banco al giocatore (così i conti stanno in un posto solo)
        const g = archivio.giocatore(i.chi);
        archivio.stato.banco += premio;
        if (g) archivio.movimento(g, premio, "premio torneo " + t.id);
      }
    }
    t.montepremi = resto; // 0
    // esperienza per gli allievi degli amici
    for (const [k, i] of ordine.entries()) {
      if (i.bot) continue;
      const g = archivio.giocatore(i.chi);
      if (g) g.xp = (g.xp || 0) + 60 + (k === 0 ? 250 : k < 3 ? 100 : 0);
    }
    t.stato = "finito";
    t.fine = Date.now();
    const g = inCorso[t.id];
    if (g) clearTimeout(g.timer);
    delete inCorso[t.id];
    avvisa(t);
    eventi.tutti("torneo_vista", { id: t.id, finito: true, classifica: t.classifica });
  }

  function passo(t) {
    const g0 = inCorso[t.id];
    if (!g0 || t.stato !== "in_corso") return;
    try {
      if (t.gioco === "blackjack") passoBlackjack(t, g0);
      else passoPoker(t, g0);
    } catch (e) {
      // un errore di un modulo non deve bloccare i crediti: si chiude il torneo con i gettoni attuali
      t.errore = e.message;
      const gettoni = t.gioco === "blackjack" ? g0.gettoni : (() => { try { return gettoniPoker(t, g0); } catch { return {}; } })();
      return chiudi(t, g0, gettoni);
    }
    if (t.stato === "in_corso") trasmetti(t, g0);
  }

  function vistaTorneo(t, g0, chi) {
    if (t.gioco === "blackjack") {
      return { tipo: "blackjack", giro: g0.giro + 1, di: MANI_BJ,
        posti: t.iscritti.map((i) => ({ posto: i.posto, nome: i.nome, bot: !!i.bot, livello: i.livello, gettoni: g0.gettoni[i.posto], ultima: g0.ultime[i.posto] || null })) };
    }
    const mod = tavoli[t.gioco];
    const mio = chi && t.iscritti.find((i) => i.chi === chi);
    let vista;
    try { vista = mod.vista(g0.tav, mio ? mio.posto : null); } catch (e) { vista = { zone: [], messaggio: { it: e.message, en: e.message } }; }
    return { tipo: "poker", mano: t.mano, livelloBui: t.livelloBui, vista, eliminati: t.eliminati };
  }

  function trasmetti(t, g0) {
    eventi.ognuno((c) => c.dove === "torneo:" + t.id, "torneo_vista", (chi) => inChiaro({ id: t.id, ...vistaTorneo(t, g0, chi) }));
  }

  // al riavvio del server: i tornei rimasti "in corso" vengono chiusi restituendo le quote
  for (const t of s.tornei) if (t.stato === "in_corso") {
    for (const i of t.iscritti) {
      if (i.bot) archivio.stato.banco += t.quota;
      else { const g = archivio.giocatore(i.chi); archivio.stato.banco += t.quota; if (g) archivio.movimento(g, t.quota, "torneo " + t.id + ":rimborso"); }
    }
    t.montepremi = 0; t.stato = "annullato";
  }

  // Calendario: per ogni gioco da torneo (4 poker e blackjack) c'è sempre un torneo con le iscrizioni aperte,
  // aperto dal casinò con quota 100. Quando parte, se ne apre subito un altro uguale.
  function calendario() {
    for (const gioco of GIOCHI_TORNEO) {
      if (gioco === "blackjack" ? !giochi.blackjack : !tavoli[gioco]) continue;
      if (s.tornei.some((t) => t.gioco === gioco && t.stato === "iscrizioni")) continue;
      s.tornei.unshift({ id: ++s.contatoreTornei, gioco, quota: 100, stato: "iscrizioni", creato: Date.now(), creatore: "Casinò", iscritti: [], montepremi: 0 });
    }
    if (s.tornei.length > 60) s.tornei.length = 60;
    archivio.salva();
  }
  calendario();
  const avviaBase = avvia;
  const avvisaTutti = () => { for (const t of s.tornei) if (t.stato === "iscrizioni") eventi.tutti("tornei", { torneo: pubblico(t) }); };

  return {
    elenco: () => {
      const ordine = (t) => (t.stato === "in_corso" ? 0 : t.stato === "iscrizioni" ? 1 : 2);
      return [...s.tornei].sort((a, b) => ordine(a) - ordine(b) || b.id - a.id).map(pubblico);
    },
    crea, iscrivi, ritira,
    avvia(g, id, opzioni) { const r = avviaBase(g, id, opzioni); calendario(); avvisaTutti(); return r; },
    vista(id, chi) { const t = trova(id); const g0 = inCorso[t.id]; return g0 ? inChiaro({ id: t.id, ...vistaTorneo(t, g0, chi) }) : { id: t.id, finito: t.stato !== "iscrizioni", classifica: t.classifica }; },
    pubblico: (id) => pubblico(trova(id)),
  };
}

// Gioco con gli amici nella versione su GitHub Pages: collegamento diretto tra browser (WebRTC).
// Chi crea il tavolo fa da banco (il tavolo gira nel suo browser); gli amici entrano con un codice d'invito
// e rimandano un codice di risposta. I crediti di ognuno restano sul suo dispositivo: chi entra porta gettoni
// dal suo saldo e li riprende quando si alza.
import { LINGUA } from "./i18n.js?v=mxp4ajd0";
const T = (it, en) => (LINGUA === "it" ? it : en);

// server STUN pubblico: serve solo a trovare la strada tra i due browser, non vi passa nessun dato del gioco
const CONFIG = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

const codifica = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const decodifica = (s) => JSON.parse(decodeURIComponent(escape(atob(String(s).trim()))));

function attendiCandidati(pc, ms = 4000) {
  return new Promise((ok) => {
    if (pc.iceGatheringState === "complete") return ok();
    const t = setTimeout(ok, ms);
    pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); ok(); } });
  });
}

// ------------------------------------------------------------------ chi fa da banco
// locale = casino nel browser (locale.js); ogni amico ha il suo RTCPeerConnection
export function creaBancoAmici(locale) {
  const amici = new Map(); // id -> { pc, canale, ospite, idEventi }
  let prossimo = 1;
  return {
    async nuovoInvito(tavolo, nomeBanco) {
      const id = prossimo++;
      const pc = new RTCPeerConnection(CONFIG);
      const canale = pc.createDataChannel("baro");
      const a = { pc, canale, ospite: null, idEventi: null };
      amici.set(id, a);
      canale.onmessage = (e) => gestisciMessaggio(locale, a, tavolo, JSON.parse(e.data));
      canale.onclose = () => { if (a.idEventi) locale.eventi.rimuovi(a.idEventi); };
      await pc.setLocalDescription(await pc.createOffer());
      await attendiCandidati(pc);
      return { id, codice: codifica({ v: 1, tavolo, banco: nomeBanco, sdp: pc.localDescription }) };
    },
    async accettaRisposta(id, codiceRisposta) {
      const a = amici.get(id);
      if (!a) throw new Error(T("invito non trovato", "invite not found"));
      const r = decodifica(codiceRisposta);
      await a.pc.setRemoteDescription(r.sdp);
      return new Promise((ok, ko) => {
        const t = setTimeout(() => ko(new Error(T("l'amico non si è collegato", "the friend did not connect"))), 20000);
        if (a.canale.readyState === "open") { clearTimeout(t); return ok(r.nome); }
        a.canale.onopen = () => { clearTimeout(t); ok(r.nome); };
      });
    },
    numero: () => [...amici.values()].filter((a) => a.canale.readyState === "open").length,
  };
}

async function gestisciMessaggio(locale, a, tavolo, m) {
  const manda = (o) => { try { a.canale.send(JSON.stringify(o)); } catch {} };
  try {
    if (m.k === "entra") {
      // l'amico ha già tolto i gettoni dal suo saldo: qui diventa un ospite con quei gettoni
      a.ospite = locale.archivio.ospite(m.nome, Math.max(0, Math.floor(Number(m.gettoni) || 0)));
      a.idEventi = locale.eventi.aggiungi(locale.archivio.chiave(a.ospite.nome), (tipo, dati) => manda({ k: "ev", tipo, dati }), "tavolo:" + tavolo);
      return manda({ k: "ris", id: m.id, dati: { ok: true, tavolo } });
    }
    if (m.k === "saldo") {
      const seduto = locale.stanze.elenco().find((x) => x.id === tavolo)?.seduti.some((s) => !s.bot && s.nome === a.ospite?.nome) || false;
      return manda({ k: "ris", id: m.id, dati: { crediti: a.ospite?.crediti || 0, seduto } });
    }
    if (m.k === "api") {
      if (!a.ospite) throw new Error("non_entrato");
      if (!(m.percorso.startsWith("/api/tavolo/" + tavolo + "/") || m.percorso === "/api/dove" || m.percorso === "/api/chat")) throw new Error("percorso_non_ammesso");
      const dati = await locale.api(m.percorso, m.corpo, m.metodo, a.ospite.token);
      return manda({ k: "ris", id: m.id, dati });
    }
  } catch (e) { manda({ k: "ris", id: m.id, errore: e.message }); }
}

// ------------------------------------------------------------------ chi entra con un codice
export async function entraConCodice(codiceInvito, nome) {
  const inv = decodifica(codiceInvito);
  const pc = new RTCPeerConnection(CONFIG);
  let canale = null;
  const attese = new Map();
  let prossimo = 1;
  let suEvento = () => {};
  const aperto = new Promise((ok) => {
    pc.ondatachannel = (e) => {
      canale = e.channel;
      canale.onmessage = (ev) => {
        const m = JSON.parse(ev.data);
        if (m.k === "ris" && attese.has(m.id)) { const p = attese.get(m.id); attese.delete(m.id); m.errore ? p.ko(new Error(m.errore)) : p.ok(m.dati); }
        if (m.k === "ev") suEvento(m.tipo, m.dati);
      };
      if (canale.readyState === "open") ok(); else canale.onopen = () => ok();
    };
  });
  await pc.setRemoteDescription(inv.sdp);
  await pc.setLocalDescription(await pc.createAnswer());
  await attendiCandidati(pc);
  const chiedi = (o) => new Promise((ok, ko) => {
    const id = prossimo++;
    attese.set(id, { ok, ko });
    canale.send(JSON.stringify({ ...o, id }));
    setTimeout(() => { if (attese.has(id)) { attese.delete(id); ko(new Error(T("il banco non risponde", "the host is not answering"))); } }, 15000);
  });
  return {
    tavolo: inv.tavolo,
    banco: inv.banco,
    codiceRisposta: codifica({ v: 1, nome, sdp: pc.localDescription }),
    aperto,
    suEvento(f) { suEvento = f; },
    entra: (gettoni) => chiedi({ k: "entra", nome, gettoni }),
    saldo: () => chiedi({ k: "saldo" }),
    // stessa forma dell'api del casinò, per il tavolo dell'amico
    gestisce: (p) => p.startsWith("/api/tavolo/" + inv.tavolo + "/") || p === "/api/dove" || p === "/api/chat",
    api: (percorso, corpo, metodo) => chiedi({ k: "api", percorso, corpo, metodo: metodo || (corpo ? "POST" : "GET") }),
    chiudi() { try { pc.close(); } catch {} },
  };
}

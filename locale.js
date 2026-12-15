// Il banco nel browser (versione su GitHub Pages): le stesse regole del server (lib/api.js),
// con crediti, allievi e tornei salvati SOLO su questo dispositivo (localStorage).
import { creaCasino } from "./lib/api.js?v=mxp4ajd0";

const CHIAVE = "baro_casino_v1";
const CREDITI_INIZIALI = 1000;
const BANCO_INIZIALE = 10_000_000;

function token() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// stesso comportamento di lib/dati.js, ma in localStorage
export function archivioLocale() {
  let s = { versione: 1, banco: BANCO_INIZIALE, jackpot: 0, giocatori: {}, tornei: [], contatoreTornei: 0 };
  try { const v = JSON.parse(localStorage.getItem(CHIAVE) || "null"); if (v) s = { ...s, ...v }; } catch {}
  let timer = null;
  // gli ospiti dei tavoli tra amici esistono solo in memoria: non si salvano su questo dispositivo
  const salvaOra = () => {
    timer = null;
    const giocatori = Object.fromEntries(Object.entries(s.giocatori).filter(([, g]) => !g.ospite));
    try { localStorage.setItem(CHIAVE, JSON.stringify({ ...s, giocatori })); } catch {}
  };
  const a = {
    get stato() { return s; },
    salva() { if (!timer) timer = setTimeout(salvaOra, 300); },
    salvaSubito() { if (timer) clearTimeout(timer); salvaOra(); },
    chiave: (nome) => String(nome).trim().toLowerCase(),
    giocatore(nome) { return s.giocatori[a.chiave(nome)] || null; },
    perToken(t) { if (!t) return null; for (const g of Object.values(s.giocatori)) if (g.token === t) return g; return null; },
    entra(nome, avatar) {
      const n = String(nome || "").trim().replace(/\s+/g, " ");
      if (n.length < 2 || n.length > 20 || !/^[\p{L}\p{N} ._'-]+$/u.test(n)) throw new Error("nome_non_valido");
      const k = a.chiave(n);
      let g = s.giocatori[k];
      if (!g) {
        g = s.giocatori[k] = {
          nome: n, avatar: avatar || "cilindro", crediti: CREDITI_INIZIALI, creato: Date.now(), token: token(),
          storico: [{ t: Date.now(), crediti: CREDITI_INIZIALI, causa: "inizio" }],
          partite: [], allievi: [], allievoAttivo: null, xp: 0, mani: 0, personalizza: { sala: {}, profilo: {} }, contesto: {},
        };
      } else if (avatar) g.avatar = avatar;
      a.salva();
      return g;
    },
    // giocatore ospite di un tavolo tra amici: esiste solo in memoria sul browser di chi fa da banco
    ospite(nome, gettoni) {
      // nome riconoscibile e diverso dai giocatori di questo dispositivo: "Anna (ospite)"
      const n = String(nome).slice(0, 20) + " (" + (document.documentElement.lang === "it" ? "ospite" : "guest") + ")";
      const k = a.chiave(n);
      const g = { nome: n, avatar: "cilindro", crediti: gettoni, token: token(), ospite: true,
        storico: [], partite: [], allievi: [], allievoAttivo: null, xp: 0, mani: 0, personalizza: {}, contesto: {} };
      s.giocatori[k] = g;
      return g;
    },
    movimento(g, importo, causa) {
      importo = Math.trunc(importo);
      if (importo < 0 && g.crediti + importo < 0) throw new Error("crediti_insufficienti");
      g.crediti += importo;
      s.banco -= importo;
      g.storico.push({ t: Date.now(), crediti: g.crediti, causa });
      if (g.storico.length > 2000) g.storico.splice(0, g.storico.length - 2000);
      a.salva();
    },
    registraPartita(g, voce) { g.partite.unshift({ t: Date.now(), ...voce }); if (g.partite.length > 300) g.partite.length = 300; a.salva(); },
    totaleCrediti() { return Object.values(s.giocatori).reduce((x, g) => x + g.crediti, 0) + s.banco; },
  };
  return a;
}

// eventi in tempo reale dentro il browser (e verso gli amici collegati al tavolo, vedi amici.js)
export function eventiLocali() {
  const clienti = new Map();
  let prossimo = 1;
  const ev = {
    aggiungi(chi, invia, dove = "sala") { const id = prossimo++; clienti.set(id, { chi, invia, dove }); ev.onCambio?.(); return id; },
    rimuovi(id) { clienti.delete(id); ev.onCambio?.(); },
    tutti(tipo, dati) { for (const c of clienti.values()) c.invia(tipo, dati); },
    a(chi, tipo, dati) { for (const c of clienti.values()) if (c.chi === chi) c.invia(tipo, dati); },
    ognuno(filtro, tipo, calcola) { for (const c of clienti.values()) if (filtro(c)) c.invia(tipo, calcola(c.chi)); },
    imposta(chi, dove) { for (const c of clienti.values()) if (c.chi === chi) c.dove = dove; ev.onCambio?.(); },
    collegati() { const m = new Map(); for (const c of clienti.values()) m.set(c.chi, c.dove); return m; },
    numero: () => clienti.size,
    onCambio: null,
  };
  return ev;
}

// palestra in un worker del browser, così la pagina non si blocca
function eseguiPalestra(dati) {
  return new Promise((ok, ko) => {
    const w = new Worker(new URL("./palestra-web.js?v=mxp4ajd0", import.meta.url), { type: "module" });
    const t = setTimeout(() => { w.terminate(); ko(new Error("palestra_troppo_lunga")); }, 180000);
    w.onmessage = (e) => { clearTimeout(t); w.terminate(); e.data.ok ? ok(e.data.risultati) : ko(new Error(e.data.errore)); };
    w.onerror = (e) => { clearTimeout(t); w.terminate(); ko(new Error(e.message || "palestra")); };
    w.postMessage(dati);
  });
}

let casino = null;
export async function avviaLocale() {
  if (casino) return casino;
  const archivio = archivioLocale();
  const eventi = eventiLocali();
  const c = await creaCasino({ archivio, eventi, eseguiPalestra, classificaComune: false, info: () => ({ modo: "browser" }) });
  window.addEventListener("beforeunload", () => archivio.salvaSubito());
  casino = {
    ...c,
    // stessa forma di una chiamata al server: restituisce i dati o lancia Error(messaggio)
    async api(percorso, corpo, metodo, tok) {
      try {
        const dati = await c.gestisci(percorso, metodo || (corpo ? "POST" : "GET"), corpo ? JSON.parse(JSON.stringify(corpo)) : {}, tok);
        return JSON.parse(JSON.stringify(dati ?? {}));
      } catch (e) { const x = new Error(e.message); x.codice = e.codice; throw x; }
    },
    // gettoni portati al tavolo di un amico (negativo) e ripresi quando ci si alza (positivo)
    movimento(tok, importo, causa) { archivio.movimento(c.chiDaToken(tok), importo, causa); archivio.salvaSubito(); },
    // come EventSource, ma dentro il browser
    sorgente(tok) {
      const g = c.chiDaToken(tok);
      const ascoltatori = {};
      const id = eventi.aggiungi(archivio.chiave(g.nome), (tipo, dati) => {
        const testo = JSON.stringify(dati);
        setTimeout(() => (ascoltatori[tipo] || []).forEach((f) => f({ data: testo })), 0);
      });
      return {
        addEventListener(tipo, f) { (ascoltatori[tipo] ||= []).push(f); },
        close() { eventi.rimuovi(id); },
      };
    },
  };
  return casino;
}

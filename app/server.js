// Il Vecchio Baro - server del casinò tra amici.
// Gira sul PC di Lorenzo e ascolta sulla rete di casa o dell'ufficio (porta 8777).
// Nessun servizio esterno, nessun indirizzo internet: i browser degli amici si collegano a questo PC.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join, extname, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";

import { creaArchivio } from "./lib/dati.js";
import { creaEventi } from "./lib/eventi.js";
import { caricaGiochi } from "./lib/giochi/index.js";
import { caricaTavoli } from "./lib/tavoli/index.js";
import { creaPartite } from "./lib/partite.js";
import { creaStanze } from "./lib/stanze.js";
import { creaTornei, GIOCHI_TORNEO, QUOTE, POSTI_TORNEO } from "./lib/tornei.js";
import { rngSicuro } from "./lib/rng.js";
import {
  profiloBase, validaProfilo, LEZIONI, lezioniSbloccate, CONDIZIONI, OPERATORI, AZIONI_REGOLA,
  DURI, MORBIDI, COPPIE, BANCO_CARTE,
} from "./lib/allievo.js";
import { MANI_MAX } from "./lib/palestra.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.env.PORTA || 8777);
const HOST = process.env.HOST || "0.0.0.0";
const CARTELLA_DATI = process.env.CARTELLA_DATI || join(QUI, "dati");
const PUBBLICA = join(QUI, "public");

const archivio = creaArchivio(CARTELLA_DATI);
const eventi = creaEventi();
const { giochi, errori: erroriGiochi } = await caricaGiochi();
const { tavoli, errori: erroriTavoli } = await caricaTavoli();
const partite = creaPartite(archivio, giochi, rngSicuro);

function profiloAttivo(g) {
  if (!g) return profiloBase();
  if (!g.allievi || !g.allievi.length) { g.allievi = [profiloBase("Versione 1")]; g.allievoAttivo = "Versione 1"; archivio.salva(); }
  return g.allievi.find((a) => a.nome === g.allievoAttivo) || g.allievi[0];
}
const stanze = creaStanze(archivio, tavoli, eventi, rngSicuro, profiloAttivo);
const tornei = creaTornei(archivio, giochi, tavoli, eventi, rngSicuro);

// ---------------------------------------------------------------- sala: chi c'è e classifica
function classifica() {
  return Object.values(archivio.stato.giocatori)
    .map((g) => ({ nome: g.nome, avatar: g.avatar, crediti: g.crediti, crescita: g.crediti - 1000, xp: g.xp || 0 }))
    .sort((a, b) => b.crediti - a.crediti);
}
function presenze() {
  const m = eventi.collegati();
  const out = [];
  for (const [chi, dove] of m) { const g = archivio.giocatore(chi); if (g) out.push({ nome: g.nome, avatar: g.avatar, dove }); }
  return out;
}
let attesaSala = null;
eventi.onCambio = () => {
  if (attesaSala) return;
  attesaSala = setTimeout(() => { attesaSala = null; eventi.tutti("sala", { presenze: presenze(), classifica: classifica(), tavoli: stanze.elenco() }); }, 250);
};

// ---------------------------------------------------------------- utilità http
const TIPI = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json; charset=utf-8" };

function json(res, codice, dati, extra = {}) {
  res.writeHead(codice, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(dati));
}
function leggiCorpo(req) {
  return new Promise((ok, ko) => {
    let s = "";
    req.on("data", (c) => { s += c; if (s.length > 200_000) { ko(new Error("richiesta_troppo_grande")); req.destroy(); } });
    req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch { ko(new Error("richiesta_non_valida")); } });
  });
}
function chi(req, url) {
  const token = req.headers["x-token"] || url.searchParams.get("token");
  const g = archivio.perToken(token);
  if (!g) { const e = new Error("non_entrato"); e.codice = 401; throw e; }
  return g;
}
function indirizzi() {
  const out = [];
  for (const lista of Object.values(networkInterfaces())) for (const i of lista || [])
    if (i.family === "IPv4" && !i.internal) out.push(`http://${i.address}:${PORTA}`);
  return out;
}

function descrizioneGioco(x) {
  return { id: x.id, famiglia: x.famiglia, nome: x.nome, regole: x.regole, min: x.min || 1, max: x.max || 500, scommesse: x.scommesse,
    decisioni: !!(x.azioni && x.strategia) };
}

function datiGiocatore(g) {
  const lez = lezioniSbloccate(g.xp || 0);
  return {
    nome: g.nome, avatar: g.avatar, crediti: g.crediti, xp: g.xp || 0, mani: g.mani || 0,
    lezioni: lez, allievi: g.allievi || [], allievoAttivo: g.allievoAttivo, personalizza: g.personalizza || {},
    storico: g.storico.slice(-400).map((x) => ({ t: x.t, c: x.crediti })), partite: (g.partite || []).slice(0, 40),
    sessioni: Object.keys(g.sessioni || {}),
  };
}

// ---------------------------------------------------------------- palestra in un thread a parte
const palestreInCorso = new Set();
function eseguiPalestra(dati) {
  return new Promise((ok, ko) => {
    const w = new Worker(join(QUI, "lib", "palestra-worker.js"), { workerData: dati });
    const t = setTimeout(() => { w.terminate(); ko(new Error("palestra_troppo_lunga")); }, 120000);
    w.once("message", (m) => { clearTimeout(t); m.ok ? ok(m.risultati) : ko(new Error(m.errore)); });
    w.once("error", (e) => { clearTimeout(t); ko(e); });
  });
}

// ---------------------------------------------------------------- percorsi dell'api
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  const corpo = m === "POST" || m === "DELETE" ? await leggiCorpo(req) : {};

  // /api/info è leggibile anche dalla pagina d'ingresso su GitHub Pages (controlla che il casinò sia acceso)
  if (p === "/api/info" && m === "GET")
    return json(res, 200, { nome: "Il Vecchio Baro", indirizzi: indirizzi(), porta: PORTA, giochi: Object.keys(giochi).length, tavoli: Object.keys(tavoli).length,
      erroriGiochi, erroriTavoli }, { "Access-Control-Allow-Origin": "*" });

  if (p === "/api/entra" && m === "POST") {
    const g = archivio.entra(corpo.nome, corpo.avatar);
    profiloAttivo(g);
    eventi.onCambio();
    return json(res, 200, { token: g.token, io: datiGiocatore(g) });
  }
  if (p === "/api/eventi" && m === "GET") {
    const g = chi(req, url);
    eventi.collega(req, res, archivio.chiave(g.nome));
    return;
  }

  const g = chi(req, url);
  const k = archivio.chiave(g.nome);

  if (p === "/api/io" && m === "GET") return json(res, 200, datiGiocatore(g));
  if (p === "/api/dove" && m === "POST") {
    const dove = String(corpo.dove || "sala").slice(0, 40);
    eventi.imposta(k, dove);
    if (dove.startsWith("tavolo:")) { try { stanze.guarda(dove.slice(7)); } catch {} }
    return json(res, 200, { ok: true });
  }
  if (p === "/api/sala" && m === "GET")
    return json(res, 200, {
      giochi: Object.values(giochi).map(descrizioneGioco),
      tavoli: stanze.elenco(), classifica: classifica(), presenze: presenze(), tornei: tornei.elenco(),
      jackpot: archivio.stato.jackpot || (giochi.slot_jackpot && giochi.slot_jackpot.jackpotIniziale) || 0,
    });

  if (p === "/api/personalizza" && m === "POST") {
    const schermata = ["sala", "profilo"].includes(corpo.schermata) ? corpo.schermata : null;
    if (!schermata) throw new Error("schermata_non_valida");
    const pannelli = {};
    for (const [x, v] of Object.entries(corpo.pannelli || {})) if (/^[a-z_]{1,20}$/.test(x)) pannelli[x] = !!v;
    g.personalizza = { ...(g.personalizza || {}), [schermata]: pannelli };
    archivio.salva();
    return json(res, 200, { personalizza: g.personalizza });
  }

  if (p === "/api/chat" && m === "POST") {
    const testo = String(corpo.testo || "").replace(/\s+/g, " ").trim().slice(0, 200);
    const dove = String(corpo.dove || "sala").slice(0, 40);
    if (testo) eventi.tutti("chat", { da: g.nome, testo, dove, t: Date.now() });
    return json(res, 200, { ok: true });
  }

  // giochi contro il banco
  let r = p.match(/^\/api\/gioco\/([a-z0-9_]+)(?:\/(nuova|agisci|allievo|allievo-inizia|mossa-allievo|situazione))?$/);
  if (r) {
    const [, gid, cosa] = r;
    if (!giochi[gid]) throw new Error("gioco_inesistente");
    if (!cosa && m === "GET") return json(res, 200, { gioco: descrizioneGioco(giochi[gid]), corrente: partite.corrente(g, gid) });
    if (cosa === "nuova" && m === "POST") return json(res, 200, partite.nuova(g, gid, corpo.puntate || []));
    if (cosa === "agisci" && m === "POST") return json(res, 200, partite.agisci(g, gid, String(corpo.azione || "")));
    if (cosa === "allievo" && m === "POST") return json(res, 200, partite.allievo(g, gid, profiloAttivo(g)));
    // per "La mia IA": l'allievo punta, l'IA del giocatore (nel suo browser) sceglie le mosse; se non risponde muove l'allievo
    if (cosa === "allievo-inizia" && m === "POST") return json(res, 200, partite.iniziaAllievo(g, gid, profiloAttivo(g)));
    if (cosa === "mossa-allievo" && m === "POST") return json(res, 200, partite.mossaAllievo(g, gid, profiloAttivo(g)));
    if (cosa === "situazione" && m === "GET") return json(res, 200, partite.situazione(g, gid) || {});
  }

  // tavoli tra giocatori
  r = p.match(/^\/api\/tavolo\/([a-z0-9_]+)\/(siedi|alzati|agisci|allievo|mossa-allievo)$/);
  if (r && m === "POST") {
    const [, tid, cosa] = r;
    if (cosa === "mossa-allievo") return json(res, 200, stanze.mossaAllievo(g, tid));
    if (cosa === "siedi") return json(res, 200, stanze.siedi(g, tid, corpo.gettoni));
    if (cosa === "alzati") return json(res, 200, stanze.alzati(g, tid));
    if (cosa === "agisci") return json(res, 200, stanze.agisci(g, tid, corpo.azione || {}));
    if (cosa === "allievo") return json(res, 200, stanze.allievo(g, tid, corpo.attivo));
  }

  // allievo ed editor
  if (p === "/api/allievo/schema" && m === "GET")
    return json(res, 200, { base: profiloBase(), lezioni: LEZIONI, condizioni: CONDIZIONI, operatori: OPERATORI, azioni: AZIONI_REGOLA,
      duri: DURI, morbidi: MORBIDI, coppie: COPPIE, bancoCarte: BANCO_CARTE });
  if (p === "/api/allievo" && m === "POST") {
    const pulito = validaProfilo(corpo.profilo); // rifiuta qualsiasi campo non previsto: l'editor non può toccare i giochi
    g.allievi ||= [];
    const i = g.allievi.findIndex((a) => a.nome === pulito.nome);
    if (i >= 0) g.allievi[i] = pulito; else { if (g.allievi.length >= 10) throw new Error("massimo_dieci_versioni"); g.allievi.push(pulito); }
    if (corpo.attiva) g.allievoAttivo = pulito.nome;
    archivio.salva();
    return json(res, 200, datiGiocatore(g));
  }
  if (p === "/api/allievo/attivo" && m === "POST") {
    if (!(g.allievi || []).some((a) => a.nome === corpo.nome)) throw new Error("versione_inesistente");
    g.allievoAttivo = corpo.nome;
    archivio.salva();
    return json(res, 200, datiGiocatore(g));
  }
  if (p === "/api/allievo" && m === "DELETE") {
    if (corpo.conferma !== true) throw new Error("serve_conferma");
    if ((g.allievi || []).length <= 1) throw new Error("serve_almeno_una_versione");
    g.allievi = g.allievi.filter((a) => a.nome !== corpo.nome);
    if (g.allievoAttivo === corpo.nome) g.allievoAttivo = g.allievi[0].nome;
    archivio.salva();
    return json(res, 200, datiGiocatore(g));
  }

  // palestra
  if (p === "/api/palestra" && m === "POST") {
    const gioco = String(corpo.gioco || "blackjack");
    if (gioco !== "blackjack" && !tavoli[gioco]) throw new Error("gioco_non_disponibile");
    const nomi = (corpo.versioni || [g.allievoAttivo]).slice(0, 2);
    const profili = nomi.map((n) => (g.allievi || []).find((a) => a.nome === n)).filter(Boolean);
    if (!profili.length) throw new Error("versione_inesistente");
    const max = gioco === "blackjack" ? MANI_MAX : 3000;
    const mani = Math.max(100, Math.min(max, Math.floor(Number(corpo.mani) || 1000)));
    if (palestreInCorso.has(k)) throw new Error("palestra_gia_in_corso");
    palestreInCorso.add(k);
    try {
      const risultati = await eseguiPalestra({ gioco, profili, lezioni: lezioniSbloccate(g.xp || 0), mani,
        livello: ["principiante", "esperto", "squalo"].includes(corpo.livello) ? corpo.livello : null,
        avversari: Math.floor(Number(corpo.avversari) || 5), seme: Math.floor(Math.random() * 1e9) });
      // esperienza: 1 punto ogni 10 mani (blackjack) o ogni 2 mani (poker), al massimo 150 per allenamento
      const guadagno = Math.min(150, Math.floor(mani / (gioco === "blackjack" ? 10 : 2)));
      g.xp = (g.xp || 0) + guadagno;
      archivio.salva();
      return json(res, 200, { risultati, xp: g.xp, guadagno, lezioni: lezioniSbloccate(g.xp) });
    } finally { palestreInCorso.delete(k); }
  }

  // tornei
  if (p === "/api/tornei" && m === "GET") return json(res, 200, { tornei: tornei.elenco(), giochi: GIOCHI_TORNEO.filter((x) => (x === "blackjack" ? giochi.blackjack : tavoli[x])), quote: QUOTE, posti: POSTI_TORNEO });
  if (p === "/api/tornei" && m === "POST") return json(res, 200, tornei.crea(g, corpo.gioco, corpo.quota));
  r = p.match(/^\/api\/tornei\/(\d+)\/(iscrivi|ritira|avvia|vista|mossa)$/);
  if (r) {
    const [, id, cosa] = r;
    if (cosa === "iscrivi" && m === "POST") return json(res, 200, tornei.iscrivi(g, id, corpo.versione || g.allievoAttivo, !!corpo.ia));
    // risposta dell'IA del maestro (dal suo browser) alla richiesta di mossa del torneo
    if (cosa === "mossa" && m === "POST") return json(res, 200, tornei.rispostaIA(g, id, corpo.rid, corpo.mossa || {}));
    if (cosa === "ritira" && m === "POST") return json(res, 200, tornei.ritira(g, id, corpo.versione));
    if (cosa === "avvia" && m === "POST") return json(res, 200, tornei.avvia(g, id));
    if (cosa === "vista" && m === "GET") return json(res, 200, { torneo: tornei.pubblico(id), vista: tornei.vista(id, k) });
  }

  const e = new Error("percorso_inesistente"); e.codice = 404; throw e;
}

// ---------------------------------------------------------------- file dell'interfaccia
async function statico(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === "/") p = "/index.html";
  const f = normalize(join(PUBBLICA, p));
  if (!f.startsWith(PUBBLICA) || !existsSync(f)) { res.writeHead(404); return res.end("Non trovato"); }
  const dati = await readFile(f);
  res.writeHead(200, { "Content-Type": TIPI[extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" });
  res.end(dati);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname.startsWith("/api/")) await api(req, res, url);
    else await statico(req, res, url);
  } catch (e) {
    if (!res.headersSent) json(res, e.codice || 400, { errore: e.message });
  }
});

server.listen(PORTA, HOST, () => {
  const ind = indirizzi();
  console.log("");
  console.log("  IL VECCHIO BARO - casinò tra amici, crediti solo virtuali");
  console.log("  ---------------------------------------------------------");
  console.log(`  Su questo PC:       http://localhost:${PORTA}`);
  for (const i of ind) console.log(`  Per gli amici:      ${i}`);
  console.log(`  Giochi caricati:    ${Object.keys(giochi).length} contro il banco, ${Object.keys(tavoli).length} tavoli tra giocatori`);
  for (const e of [...erroriGiochi, ...erroriTavoli]) console.log("  ATTENZIONE: " + e);
  console.log("  Per chiudere il casinò chiudi questa finestra.");
  console.log("");
});

// salvataggio sicuro alla chiusura
for (const sig of ["SIGINT", "SIGTERM", "SIGBREAK"]) process.on(sig, () => { try { archivio.salvaSubito(); } catch {} process.exit(0); });
process.on("exit", () => { try { archivio.salvaSubito(); } catch {} });

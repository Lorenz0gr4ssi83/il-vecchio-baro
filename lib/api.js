// Le regole del casinò (tutti i percorsi /api/...), uguali per il server Node (Avvia Il Vecchio Baro.cmd)
// e per il banco nel browser (sito su GitHub Pages). Il trasporto (http o browser) lo sceglie chi lo usa.
import { caricaGiochi } from "./giochi/index.js?v=mxp4ajd0";
import { caricaTavoli } from "./tavoli/index.js?v=mxp4ajd0";
import { creaPartite } from "./partite.js?v=mxp4ajd0";
import { creaStanze } from "./stanze.js?v=mxp4ajd0";
import { creaTornei, GIOCHI_TORNEO, QUOTE, POSTI_TORNEO } from "./tornei.js?v=mxp4ajd0";
import { rngSicuro } from "./rng.js?v=mxp4ajd0";
import {
  profiloBase, validaProfilo, LEZIONI, lezioniSbloccate, CONDIZIONI, OPERATORI, AZIONI_REGOLA,
  DURI, MORBIDI, COPPIE, BANCO_CARTE,
} from "./allievo.js?v=mxp4ajd0";
import { MANI_MAX } from "./palestra.js?v=mxp4ajd0";

// opzioni: { archivio, eventi, eseguiPalestra(dati) -> Promise<risultati>, info() -> {...}, classificaComune: bool }
export async function creaCasino({ archivio, eventi, eseguiPalestra, info = () => ({}), classificaComune = true }) {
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

  const classifica = () => Object.values(archivio.stato.giocatori)
    .map((g) => ({ nome: g.nome, avatar: g.avatar, crediti: g.crediti, crescita: g.crediti - 1000, xp: g.xp || 0 }))
    .sort((a, b) => b.crediti - a.crediti);
  function presenze() {
    const out = [];
    for (const [chi, dove] of eventi.collegati()) { const g = archivio.giocatore(chi); if (g) out.push({ nome: g.nome, avatar: g.avatar, dove }); }
    return out;
  }
  let attesaSala = null;
  eventi.onCambio = () => {
    if (attesaSala) return;
    attesaSala = setTimeout(() => { attesaSala = null; eventi.tutti("sala", { presenze: presenze(), classifica: classifica(), tavoli: stanze.elenco() }); }, 250);
  };

  const descrizioneGioco = (x) => ({ id: x.id, famiglia: x.famiglia, nome: x.nome, regole: x.regole, min: x.min || 1, max: x.max || 500, scommesse: x.scommesse,
    decisioni: !!(x.azioni && x.strategia) });
  function datiGiocatore(g) {
    return {
      nome: g.nome, avatar: g.avatar, crediti: g.crediti, xp: g.xp || 0, mani: g.mani || 0,
      lezioni: lezioniSbloccate(g.xp || 0), allievi: g.allievi || [], allievoAttivo: g.allievoAttivo, personalizza: g.personalizza || {},
      storico: g.storico.slice(-400).map((x) => ({ t: x.t, c: x.crediti })), partite: (g.partite || []).slice(0, 40),
      sessioni: Object.keys(g.sessioni || {}),
    };
  }
  const errore = (msg, codice) => { const e = new Error(msg); if (codice) e.codice = codice; return e; };
  function chiDaToken(token) {
    const g = archivio.perToken(token);
    if (!g) throw errore("non_entrato", 401);
    return g;
  }
  const palestreInCorso = new Set();

  // Restituisce i dati della risposta; lancia Error (con .codice per 401/404) se qualcosa non va
  async function gestisci(p, m, corpo, token) {
    corpo = corpo || {};
    if (p === "/api/info" && m === "GET")
      return { nome: "Il Vecchio Baro", giochi: Object.keys(giochi).length, tavoli: Object.keys(tavoli).length, erroriGiochi, erroriTavoli, ...info() };
    if (p === "/api/entra" && m === "POST") {
      const g = archivio.entra(corpo.nome, corpo.avatar);
      profiloAttivo(g);
      eventi.onCambio();
      return { token: g.token, io: datiGiocatore(g) };
    }
    const g = chiDaToken(token);
    const k = archivio.chiave(g.nome);

    if (p === "/api/io" && m === "GET") return datiGiocatore(g);
    if (p === "/api/dove" && m === "POST") {
      const dove = String(corpo.dove || "sala").slice(0, 40);
      eventi.imposta(k, dove);
      if (dove.startsWith("tavolo:")) { try { stanze.guarda(dove.slice(7)); } catch {} }
      return { ok: true };
    }
    if (p === "/api/sala" && m === "GET")
      return {
        giochi: Object.values(giochi).map(descrizioneGioco),
        tavoli: stanze.elenco(), classifica: classificaComune ? classifica() : classifica().filter((c) => c.nome === g.nome),
        presenze: presenze(), tornei: tornei.elenco(),
        jackpot: archivio.stato.jackpot || (giochi.slot_jackpot && giochi.slot_jackpot.jackpotIniziale) || 0,
      };
    if (p === "/api/personalizza" && m === "POST") {
      const schermata = ["sala", "profilo"].includes(corpo.schermata) ? corpo.schermata : null;
      if (!schermata) throw errore("schermata_non_valida");
      const pannelli = {};
      for (const [x, v] of Object.entries(corpo.pannelli || {})) if (/^[a-z_]{1,20}$/.test(x)) pannelli[x] = !!v;
      g.personalizza = { ...(g.personalizza || {}), [schermata]: pannelli };
      archivio.salva();
      return { personalizza: g.personalizza };
    }
    if (p === "/api/chat" && m === "POST") {
      const testo = String(corpo.testo || "").replace(/\s+/g, " ").trim().slice(0, 200);
      const dove = String(corpo.dove || "sala").slice(0, 40);
      if (testo) eventi.tutti("chat", { da: g.nome, testo, dove, t: Date.now() });
      return { ok: true };
    }

    // giochi contro il banco
    let r = p.match(/^\/api\/gioco\/([a-z0-9_]+)(?:\/(nuova|agisci|allievo|allievo-inizia|mossa-allievo|situazione))?$/);
    if (r) {
      const [, gid, cosa] = r;
      if (!giochi[gid]) throw errore("gioco_inesistente");
      if (!cosa && m === "GET") return { gioco: descrizioneGioco(giochi[gid]), corrente: partite.corrente(g, gid) };
      if (cosa === "nuova" && m === "POST") return partite.nuova(g, gid, corpo.puntate || []);
      if (cosa === "agisci" && m === "POST") return partite.agisci(g, gid, String(corpo.azione || ""));
      if (cosa === "allievo" && m === "POST") return partite.allievo(g, gid, profiloAttivo(g));
      // per "La mia IA": l'allievo punta, l'IA del giocatore (nel suo browser) sceglie le mosse; se non risponde muove l'allievo
      if (cosa === "allievo-inizia" && m === "POST") return partite.iniziaAllievo(g, gid, profiloAttivo(g));
      if (cosa === "mossa-allievo" && m === "POST") return partite.mossaAllievo(g, gid, profiloAttivo(g));
      if (cosa === "situazione" && m === "GET") return partite.situazione(g, gid) || {};
    }

    // tavoli tra giocatori
    r = p.match(/^\/api\/tavolo\/([a-z0-9_]+)\/(siedi|alzati|agisci|allievo|mossa-allievo)$/);
    if (r && m === "POST") {
      const [, tid, cosa] = r;
      if (cosa === "mossa-allievo") return stanze.mossaAllievo(g, tid);
      if (cosa === "siedi") return stanze.siedi(g, tid, corpo.gettoni);
      if (cosa === "alzati") return stanze.alzati(g, tid);
      if (cosa === "agisci") return stanze.agisci(g, tid, corpo.azione || {});
      if (cosa === "allievo") return stanze.allievo(g, tid, corpo.attivo);
    }

    // allievo ed editor
    if (p === "/api/allievo/schema" && m === "GET")
      return { base: profiloBase(), lezioni: LEZIONI, condizioni: CONDIZIONI, operatori: OPERATORI, azioni: AZIONI_REGOLA,
        duri: DURI, morbidi: MORBIDI, coppie: COPPIE, bancoCarte: BANCO_CARTE };
    if (p === "/api/allievo" && m === "POST") {
      const pulito = validaProfilo(corpo.profilo); // rifiuta qualsiasi campo non previsto: l'editor non può toccare i giochi
      g.allievi ||= [];
      const i = g.allievi.findIndex((a) => a.nome === pulito.nome);
      if (i >= 0) g.allievi[i] = pulito; else { if (g.allievi.length >= 10) throw errore("massimo_dieci_versioni"); g.allievi.push(pulito); }
      if (corpo.attiva) g.allievoAttivo = pulito.nome;
      archivio.salva();
      return datiGiocatore(g);
    }
    if (p === "/api/allievo/attivo" && m === "POST") {
      if (!(g.allievi || []).some((a) => a.nome === corpo.nome)) throw errore("versione_inesistente");
      g.allievoAttivo = corpo.nome;
      archivio.salva();
      return datiGiocatore(g);
    }
    if (p === "/api/allievo" && m === "DELETE") {
      if (corpo.conferma !== true) throw errore("serve_conferma");
      if ((g.allievi || []).length <= 1) throw errore("serve_almeno_una_versione");
      g.allievi = g.allievi.filter((a) => a.nome !== corpo.nome);
      if (g.allievoAttivo === corpo.nome) g.allievoAttivo = g.allievi[0].nome;
      archivio.salva();
      return datiGiocatore(g);
    }

    // palestra
    if (p === "/api/palestra" && m === "POST") {
      const gioco = String(corpo.gioco || "blackjack");
      if (gioco !== "blackjack" && !tavoli[gioco]) throw errore("gioco_non_disponibile");
      const nomi = (corpo.versioni || [g.allievoAttivo]).slice(0, 2);
      const profili = nomi.map((n) => (g.allievi || []).find((a) => a.nome === n)).filter(Boolean);
      if (!profili.length) throw errore("versione_inesistente");
      const max = gioco === "blackjack" ? MANI_MAX : 3000;
      const mani = Math.max(100, Math.min(max, Math.floor(Number(corpo.mani) || 1000)));
      if (palestreInCorso.has(k)) throw errore("palestra_gia_in_corso");
      palestreInCorso.add(k);
      try {
        const risultati = await eseguiPalestra({ gioco, profili, lezioni: lezioniSbloccate(g.xp || 0), mani,
          livello: ["principiante", "esperto", "squalo"].includes(corpo.livello) ? corpo.livello : null,
          avversari: Math.floor(Number(corpo.avversari) || 5), seme: Math.floor(Math.random() * 1e9) });
        // esperienza: 1 punto ogni 10 mani (blackjack) o ogni 2 mani (poker), al massimo 150 per allenamento
        const guadagno = Math.min(150, Math.floor(mani / (gioco === "blackjack" ? 10 : 2)));
        g.xp = (g.xp || 0) + guadagno;
        archivio.salva();
        return { risultati, xp: g.xp, guadagno, lezioni: lezioniSbloccate(g.xp) };
      } finally { palestreInCorso.delete(k); }
    }

    // tornei
    if (p === "/api/tornei" && m === "GET") return { tornei: tornei.elenco(), giochi: GIOCHI_TORNEO.filter((x) => (x === "blackjack" ? giochi.blackjack : tavoli[x])), quote: QUOTE, posti: POSTI_TORNEO };
    if (p === "/api/tornei" && m === "POST") return tornei.crea(g, corpo.gioco, corpo.quota);
    r = p.match(/^\/api\/tornei\/(\d+)\/(iscrivi|ritira|avvia|vista|mossa)$/);
    if (r) {
      const [, id, cosa] = r;
      if (cosa === "iscrivi" && m === "POST") return tornei.iscrivi(g, id, corpo.versione || g.allievoAttivo, !!corpo.ia);
      // risposta dell'IA del maestro (dal suo browser) alla richiesta di mossa del torneo
      if (cosa === "mossa" && m === "POST") return tornei.rispostaIA(g, id, corpo.rid, corpo.mossa || {});
      if (cosa === "ritira" && m === "POST") return tornei.ritira(g, id, corpo.versione);
      if (cosa === "avvia" && m === "POST") return tornei.avvia(g, id);
      if (cosa === "vista" && m === "GET") return { torneo: tornei.pubblico(id), vista: tornei.vista(id, k) };
    }
    throw errore("percorso_inesistente", 404);
  }

  return { gestisci, chiDaToken, giochi, tavoli, stanze, tornei, partite, erroriGiochi, erroriTavoli, archivio, eventi, datiGiocatore };
}

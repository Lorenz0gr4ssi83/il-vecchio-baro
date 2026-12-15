// Schermate di "La mia IA": configurazione nel profilo, allenamento (API o copia-incolla), IA che gioca.
import { LINGUA, tt } from "./i18n.js?v=mxp4n2ul";
import { esc } from "./grafica.js?v=mxp4n2ul";
import { FORNITORI, leggiConfig, salvaConfig, cancellaConfig, attiva, chiedi, estraiJSON, SISTEMA_ALLENATORE, testoAllenamento, applicaModifiche, mossaIA } from "./ia.js?v=mxp4n2ul";

const T = (it, en) => (LINGUA === "it" ? it : en);
const $ = (s, el = document) => el.querySelector(s);

export const configIA = (io) => leggiConfig(io?.nome);
export const iaAttiva = (io) => attiva(leggiConfig(io?.nome));

// ------------------------------------------------------------------ profilo: scelta dell'IA
export function sezioneMiaIA(box, io, avviso) {
  const cfg = leggiConfig(io.nome) || { fornitore: "claude", modello: FORNITORI.claude.modello, url: FORNITORI.claude.url, chiave: "", gioca: false };
  const opz = Object.entries(FORNITORI).map(([k, f]) => `<option value="${k}" ${k === cfg.fornitore ? "selected" : ""}>${esc(f.nome)}</option>`).join("");
  box.innerHTML = `<h2>${T("La mia IA", "My AI")}</h2>
    <p class="spiega">${T(
      "Collega l'intelligenza artificiale che preferisci per allenare il tuo allievo e, se vuoi, per farlo giocare. Ci sono due modi.",
      "Connect the artificial intelligence you prefer to train your pupil and, if you wish, to let it play. There are two ways.")}</p>
    <p class="spiega"><b>${T("1. Con una chiave API", "1. With an API key")}</b> — ${T(
      "l'IA allena l'allievo e può decidere le mosse in partita (free game, tavoli, tornei di poker e blackjack). Se non risponde entro pochi secondi, gioca l'allievo con le regole della bottega. La chiave resta solo su questo dispositivo: non va al casinò, agli altri giocatori o su GitHub.",
      "the AI trains the pupil and can decide moves in play (free play, tables, poker and blackjack tournaments). If it does not answer within a few seconds, the pupil plays with the workshop rules. The key stays only on this device: it never goes to the casino, to other players or to GitHub.")}</p>
    <p class="spiega"><b>${T("2. Con il tuo account (gratuito o a pagamento, da PC o telefono)", "2. With your account (free or paid, on PC or phone)")}</b> — ${T(
      "in Palestra e in Bottega usa «Copia per la chat»: incolli il testo nella chat della tua IA (claude.ai, ChatGPT, Gemini, Grok…), poi incolli qui la risposta. Un abbonamento non si collega direttamente all'app: serve solo per allenare, non per giocare in partita.",
      "in Training and in the Workshop use \"Copy for the chat\": paste the text into your AI's chat (claude.ai, ChatGPT, Gemini, Grok…), then paste the answer here. A subscription cannot connect to the app directly: it works for training only, not for playing.")}</p>
    <label>${T("Fornitore", "Provider")}<select id="ia-forn">${opz}</select></label>
    <label>${T("Indirizzo (URL)", "Address (URL)")}<input id="ia-url" value="${esc(cfg.url || "")}"></label>
    <label>${T("Modello", "Model")}<input id="ia-mod" value="${esc(cfg.modello || "")}"></label>
    <label>${T("Chiave API (resta su questo dispositivo)", "API key (stays on this device)")}<input id="ia-chiave" type="password" autocomplete="off" value="${esc(cfg.chiave || "")}"></label>
    <label class="spunta"><input type="checkbox" id="ia-gioca" ${cfg.gioca ? "checked" : ""}> ${T("Lascia decidere le mosse alla mia IA quando gioca l'allievo", "Let my AI decide the moves when the pupil plays")}</label>
    <p class="spiega" id="ia-nota"></p>
    <div class="bottoni"><button id="ia-salva">${T("Salva", "Save")}</button><button class="secondario" id="ia-prova">${T("Prova collegamento", "Test connection")}</button>
      <button class="pericolo" id="ia-cancella">${T("Cancella", "Delete")}</button></div>
    <p id="ia-esito"></p>`;
  const nota = () => {
    const k = $("#ia-forn", box).value;
    $("#ia-nota", box).textContent = k === "locale"
      ? T("Per un'IA locale avvia Ollama con OLLAMA_ORIGINS=* (o abilita CORS in LM Studio) sul dispositivo da cui giochi.", "For a local AI start Ollama with OLLAMA_ORIGINS=* (or enable CORS in LM Studio) on the device you play from.")
      : ["grok", "compatibile"].includes(k) ? T("Alcuni fornitori potrebbero non accettare chiamate dal browser: «Prova collegamento» te lo dice subito.", "Some providers may not accept calls from a browser: \"Test connection\" tells you at once.") : "";
  };
  $("#ia-forn", box).onchange = () => { const f = FORNITORI[$("#ia-forn", box).value]; $("#ia-url", box).value = f.url; $("#ia-mod", box).value = f.modello; nota(); };
  nota();
  const leggi = () => ({ fornitore: $("#ia-forn", box).value, url: $("#ia-url", box).value.trim(), modello: $("#ia-mod", box).value.trim(), chiave: $("#ia-chiave", box).value.trim(), gioca: $("#ia-gioca", box).checked });
  $("#ia-salva", box).onclick = () => { salvaConfig(io.nome, leggi()); avviso(T("Salvato su questo dispositivo", "Saved on this device"), "info"); };
  $("#ia-cancella", box).onclick = () => { cancellaConfig(io.nome); sezioneMiaIA(box, io, avviso); };
  $("#ia-prova", box).onclick = async () => {
    const c = leggi();
    $("#ia-esito", box).textContent = T("Provo…", "Testing…");
    try {
      const r = await chiedi(c, "Rispondi solo con la parola OK.", "Prova di collegamento: rispondi OK.", 20000);
      $("#ia-esito", box).textContent = T("Collegamento riuscito. Risposta: ", "Connection works. Answer: ") + String(r).slice(0, 80);
      $("#ia-esito", box).className = "su";
    } catch (e) {
      $("#ia-esito", box).textContent = T("Collegamento non riuscito: ", "Connection failed: ") + e.message;
      $("#ia-esito", box).className = "giu";
    }
  };
}

// ------------------------------------------------------------------ allenamento: API o copia-incolla
// opz: { io, profilo, risultati, schema, salva(profiloNuovo), avviso }
export function boxAllenamento(box, opz) {
  const { io, schema, avviso } = opz;
  const profilo = { appunti: "", ...structuredClone(opz.profilo) };
  const cfg = leggiConfig(io.nome);
  const testo = testoAllenamento(profilo, opz.risultati, schema);
  box.innerHTML = `<h3>${T("Allena con la mia IA", "Train with my AI")}</h3>
    <p class="spiega">${T("L'IA legge il profilo e i risultati e propone modifiche all'allievo. Tu le vedi e decidi. Può cambiare solo l'allievo, mai i giochi.",
      "The AI reads the profile and the results and proposes changes to the pupil. You see them and decide. It can change only the pupil, never the games.")}</p>
    <div class="bottoni"><button id="al-api" ${attiva(cfg) ? "" : "disabled"}>${T("Chiedi alla mia IA (API)", "Ask my AI (API)")}</button>
    <button class="secondario" id="al-copia">${T("Copia per la chat", "Copy for the chat")}</button></div>
    ${attiva(cfg) ? "" : `<p class="spiega">${T("Per usare l'API imposta «La mia IA» nel Profilo. Senza chiave usa «Copia per la chat».", "To use the API set up \"My AI\" in the Profile. Without a key use \"Copy for the chat\".")}</p>`}
    <div id="al-cp" hidden><p class="spiega">${T("1. Copia questo testo e incollalo nella chat della tua IA. 2. Incolla qui sotto la sua risposta. 3. Premi «Leggi la risposta».",
      "1. Copy this text and paste it into your AI's chat. 2. Paste its answer below. 3. Press \"Read the answer\".")}</p>
      <textarea id="al-testo" rows="6" readonly>${esc(testo)}</textarea>
      <textarea id="al-risposta" rows="5" placeholder="${T("Incolla qui la risposta dell'IA", "Paste the AI's answer here")}"></textarea>
      <button id="al-leggi">${T("Leggi la risposta", "Read the answer")}</button></div>
    <div id="al-proposta"></div>`;
  const mostraProposta = (risposta) => {
    let j;
    try { j = estraiJSON(risposta); } catch (e) { $("#al-proposta", box).innerHTML = `<p class="giu">${T("Risposta non leggibile: ", "Unreadable answer: ")}${esc(e.message)}</p>`; return; }
    const { profilo: nuovo, elenco } = applicaModifiche(profilo, j.modifiche || {});
    if (!elenco.length) { $("#al-proposta", box).innerHTML = `<p>${esc(j.spiegazione || "")}</p><p>${T("Nessuna modifica proposta.", "No changes proposed.")}</p>`; return; }
    $("#al-proposta", box).innerHTML = `<h4>${T("Proposta dell'IA", "AI proposal")}</h4><p>${esc(j.spiegazione || "")}</p>
      <ul class="modifiche">${elenco.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <div class="bottoni"><button id="al-accetta">${T("Accetta e salva", "Accept and save")}</button><button class="secondario" id="al-rifiuta">${T("Rifiuta", "Reject")}</button></div>`;
    $("#al-accetta", box).onclick = async () => { try { await opz.salva(nuovo); avviso(T("Allievo aggiornato", "Pupil updated"), "info"); $("#al-proposta", box).innerHTML = `<p class="su">${T("Modifiche salvate.", "Changes saved.")}</p>`; } catch (e) { avviso(e.message); } };
    $("#al-rifiuta", box).onclick = () => { $("#al-proposta", box).innerHTML = `<p>${T("Proposta rifiutata: l'allievo non cambia.", "Proposal rejected: the pupil does not change.")}</p>`; };
  };
  $("#al-copia", box).onclick = async () => {
    $("#al-cp", box).hidden = false;
    try { await navigator.clipboard.writeText(SISTEMA_ALLENATORE + "\n\n" + testo); avviso(T("Testo copiato", "Text copied"), "info"); } catch { $("#al-testo", box).select(); }
  };
  $("#al-testo", box).value = SISTEMA_ALLENATORE + "\n\n" + testo;
  $("#al-leggi", box).onclick = () => mostraProposta($("#al-risposta", box).value);
  $("#al-api", box).onclick = async () => {
    $("#al-proposta", box).innerHTML = `<p class="attesa">${T("La tua IA sta studiando l'allievo…", "Your AI is studying the pupil…")}</p>`;
    try { mostraProposta(await chiedi(cfg, SISTEMA_ALLENATORE, testo, 90000)); }
    catch (e) { $("#al-proposta", box).innerHTML = `<p class="giu">${T("L'IA non ha risposto: ", "The AI did not answer: ")}${esc(e.message)}</p>`; }
  };
}

// ------------------------------------------------------------------ in partita
// Free game: l'allievo punta, l'IA sceglie ogni mossa; se l'IA non risponde in 6 s muove l'allievo.
export async function giocaPartitaIA(io, gid, nomeGioco, profilo, api) {
  const cfg = leggiConfig(io.nome);
  let r = await api(`/api/gioco/${gid}/allievo-inizia`, {});
  const mosse = [];
  let giri = 0;
  while (!r.finito && giri++ < 40) {
    const s = await api(`/api/gioco/${gid}/situazione`);
    const m = await mossaIA(cfg, nomeGioco, { info: s.info, vista: s.vista, regole: tt(s.regole) }, r.azioni, profilo?.carattere, 6000);
    if (m) { r = await api(`/api/gioco/${gid}/agisci`, { azione: m.id }); mosse.push(T("IA: ", "AI: ") + m.id); }
    else { r = await api(`/api/gioco/${gid}/mossa-allievo`, {}); mosse.push(T("allievo: ", "pupil: ") + tt(r.mossa)); }
  }
  r.mosse = mosse;
  return r;
}

// Tavoli tra giocatori: quando tocca a me e "decide la mia IA" è attivo
let occupato = false;
export async function mossaTavoloIA(io, vista, api) {
  if (occupato || !vista?.mioTurno) return;
  occupato = true;
  try {
    const cfg = leggiConfig(io.nome);
    const m = await mossaIA(cfg, vista.tavolo, { info: vista.info }, vista.azioni, null, 6000);
    if (m) await api(`/api/tavolo/${vista.tavolo}/agisci`, { azione: m });
    else await api(`/api/tavolo/${vista.tavolo}/mossa-allievo`, {});
  } catch { try { await api(`/api/tavolo/${vista.tavolo}/mossa-allievo`, {}); } catch {} }
  finally { occupato = false; }
}

// Tornei: il server chiede la mossa al browser del maestro (evento "ia_mossa")
export async function rispondiTorneo(io, d, api) {
  const cfg = leggiConfig(io.nome);
  if (!attiva(cfg)) return;
  const m = await mossaIA(cfg, d.gioco, d.situazione, d.azioni, d.carattere, Math.max(1000, (d.scadeTra || 6000) - 800));
  if (m) { try { await api(`/api/tornei/${d.torneo}/mossa`, { rid: d.rid, mossa: m }); } catch {} }
}

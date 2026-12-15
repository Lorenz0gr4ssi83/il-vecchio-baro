// Il Vecchio Baro - interfaccia nel browser
import { t, tt, errore, numero, LINGUA } from "./i18n.js?v=mxp4n2ul";
import { esc, avatar, AVATAR, zona, grafico, fiche, carta } from "./grafica.js?v=mxp4n2ul";
import { sezioneMiaIA, boxAllenamento, giocaPartitaIA, mossaTavoloIA, rispondiTorneo, iaAttiva, configIA } from "./miaia.js?v=mxp4n2ul";
const TA = (it, en) => (LINGUA === "it" ? it : en);

const $ = (s, el = document) => el.querySelector(s);
const app = $("#app");
let TOKEN = localStorage.getItem("baro_token");
let IO = null;          // dati del giocatore
let SALA = null;        // giochi, tavoli, classifica, tornei
let SCHEMA = null;      // schema dell'editor
let fonte = null;       // EventSource
const chatMsg = [];
let vistaTavolo = null;
let vistaTorneo = null;
let scartiScelti = new Set();
let tavoloIA = false; // ai tavoli tra giocatori decide la mia IA

// ---------------------------------------------------------------- comunicazione col banco
// STATICO: sito su GitHub Pages, il banco gira in questo browser (locale.js) e i dati restano sul dispositivo.
// Altrimenti: server Node avviato con "Avvia Il Vecchio Baro.cmd".
const STATICO = !!window.BARO_STATICO;
let LOCALE = null;
// tavolo di un amico (codice d'invito): le chiamate di quel tavolo vanno al suo browser, vedi amici.js
let REMOTO = null;
const ascoltatoriExtra = {};
export function riceviEvento(tipo, dati) { (ascoltatoriExtra[tipo] || []).forEach((f) => f({ data: JSON.stringify(dati) })); }
export function impostaRemoto(r) { REMOTO = r; }

async function api(percorso, corpo, metodo) {
  if (REMOTO && REMOTO.gestisce(percorso)) return REMOTO.api(percorso, corpo, metodo);
  if (STATICO) {
    if (!LOCALE) LOCALE = await (await import("./locale.js?v=mxp4n2ul")).avviaLocale();
    try { return await LOCALE.api(percorso, corpo, metodo, TOKEN); }
    catch (e) {
      if (e.codice === 401) { localStorage.removeItem("baro_token"); TOKEN = null; vai("ingresso"); }
      throw e;
    }
  }
  let r;
  try {
    r = await fetch(percorso, { method: metodo || (corpo ? "POST" : "GET"), headers: { "Content-Type": "application/json", "x-token": TOKEN || "" },
      body: corpo ? JSON.stringify(corpo) : undefined });
  } catch { throw new Error("rete"); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { localStorage.removeItem("baro_token"); TOKEN = null; vai("ingresso"); throw new Error("non_entrato"); }
  if (!r.ok) throw new Error(j.errore || "errore");
  return j;
}
function avviso(msg, tipo = "errore") {
  const d = document.createElement("div");
  d.className = "avviso " + tipo;
  d.textContent = tipo === "errore" ? errore(msg) : msg;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 4200);
}
const prova = (fn) => async (...a) => { try { await fn(...a); } catch (e) { avviso(e.message); } };

function collegaEventi() {
  if (fonte) fonte.close();
  for (const k of Object.keys(ascoltatoriExtra)) delete ascoltatoriExtra[k];
  const vera = STATICO ? LOCALE.sorgente(TOKEN) : new EventSource("/api/eventi?token=" + encodeURIComponent(TOKEN));
  // gli stessi ascoltatori ricevono anche gli eventi del tavolo di un amico (riceviEvento)
  fonte = {
    addEventListener(tipo, f) { vera.addEventListener(tipo, f); (ascoltatoriExtra[tipo] ||= []).push(f); },
    close() { vera.close(); },
  };
  fonte.addEventListener("sala", (e) => {
    const d = JSON.parse(e.data);
    if (SALA) Object.assign(SALA, d);
    const me = d.classifica.find((x) => x.nome === IO?.nome);
    if (me && IO) { IO.crediti = me.crediti; aggiornaTesta(); }
    if (pagina().nome === "sala") disegnaSala();
  });
  fonte.addEventListener("chat", (e) => {
    chatMsg.push(JSON.parse(e.data));
    if (chatMsg.length > 80) chatMsg.shift();
    disegnaChat();
  });
  fonte.addEventListener("tavolo", (e) => {
    const d = JSON.parse(e.data);
    if (pagina().nome === "tavolo" && pagina().arg === d.tavolo) { vistaTavolo = d; disegnaTavoloVista(); }
  });
  fonte.addEventListener("tornei", (e) => {
    const d = JSON.parse(e.data);
    if (SALA) { const i = SALA.tornei.findIndex((x) => x.id === d.torneo.id); if (i >= 0) SALA.tornei[i] = d.torneo; else SALA.tornei.unshift(d.torneo); }
    if (pagina().nome === "tornei") disegnaTornei();
    if (pagina().nome === "torneo" && Number(pagina().arg) === d.torneo.id) { torneoCorrente = d.torneo; disegnaTorneoVista(); }
    aggiornaIo();
  });
  // un torneo chiede una mossa alla mia IA (solo se ho iscritto l'allievo con "decide la mia IA")
  fonte.addEventListener("ia_mossa", (e) => { rispondiTorneo(IO, JSON.parse(e.data), api); });
  fonte.addEventListener("torneo_vista", (e) => {
    const d = JSON.parse(e.data);
    if (pagina().nome === "torneo" && Number(pagina().arg) === d.id) { vistaTorneo = d; disegnaTorneoVista(); }
  });
}
async function aggiornaIo() { try { IO = await api("/api/io"); aggiornaTesta(); } catch {} }

// ---------------------------------------------------------------- navigazione
function pagina() { const [nome, arg] = location.hash.replace(/^#/, "").split("/"); return { nome: nome || "sala", arg: arg ? decodeURIComponent(arg) : null }; }
function vai(nome, arg) { location.hash = nome + (arg ? "/" + encodeURIComponent(arg) : ""); }
window.addEventListener("hashchange", () => mostra());

async function mostra() {
  const p = pagina();
  if (!TOKEN) return schermoIngresso();
  if (!IO) {
    try { IO = await api("/api/io"); SALA = await api("/api/sala"); collegaEventi(); } catch { return schermoIngresso(); }
  }
  if (p.nome === "ingresso") return vai("sala");
  api("/api/dove", { dove: p.nome + (p.arg ? ":" + p.arg : "") }).catch(() => {});
  struttura(p.nome);
  const corpo = $("#corpo");
  corpo.innerHTML = "";
  ({ sala: disegnaSala, gioco: schermoGioco, tavolo: schermoTavolo, bottega: schermoBottega, palestra: schermoPalestra,
    tornei: disegnaTornei, torneo: schermoTorneo, profilo: schermoProfilo }[p.nome] || disegnaSala)();
}

function struttura(attiva) {
  if (!$("#testa")) {
    app.innerHTML = `<header id="testa"></header><main id="corpo"></main>`;
  }
  const voci = ["sala", "bottega", "palestra", "tornei", "profilo"];
  $("#testa").innerHTML = `
    <div class="marchio" data-vai="sala"><span class="marchio-titolo">${t("titolo")}</span><span class="marchio-sotto">${t("sottotitolo")}</span></div>
    <nav>${voci.map((v) => `<button class="${attiva === v || (v === "tornei" && attiva === "torneo") ? "attiva" : ""}" data-vai="${v}">${t(v)}</button>`).join("")}</nav>
    <div class="chi">${avatar(IO.avatar, 38)}<div><div class="chi-nome">${esc(IO.nome)}</div><div class="chi-crediti"><span id="crediti">${numero(IO.crediti)}</span> ${t("crediti")}</div></div>
    <button class="piccolo" id="esci">${t("esci")}</button></div>`;
  $("#testa").querySelectorAll("[data-vai]").forEach((b) => (b.onclick = () => vai(b.dataset.vai)));
  $("#esci").onclick = () => { localStorage.removeItem("baro_token"); TOKEN = null; IO = null; if (fonte) fonte.close(); vai("ingresso"); schermoIngresso(); };
}
function aggiornaTesta() { const c = $("#crediti"); if (c && IO) c.textContent = numero(IO.crediti); }

// ---------------------------------------------------------------- ingresso
function schermoIngresso() {
  let scelto = AVATAR[0];
  app.innerHTML = `<div class="ingresso">
    <h1>${t("titolo")}</h1><p class="sotto">${t("sottotitolo")}</p>
    <p class="storia">${t("storia")}</p>
    <label>${t("tuoNome")}<input id="nome" maxlength="20" autocomplete="off"></label>
    <div class="etichetta">${t("scegliAvatar")}</div>
    <div class="avatar-scelta">${AVATAR.map((a) => `<button data-a="${a}" class="${a === scelto ? "scelto" : ""}">${avatar(a, 56)}</button>`).join("")}</div>
    <button class="grande" id="entra">${t("entra")}</button></div>`;
  app.querySelectorAll("[data-a]").forEach((b) => (b.onclick = () => { scelto = b.dataset.a; app.querySelectorAll("[data-a]").forEach((x) => x.classList.toggle("scelto", x === b)); }));
  const entra = prova(async () => {
    const r = await api("/api/entra", { nome: $("#nome").value, avatar: scelto });
    TOKEN = r.token; localStorage.setItem("baro_token", TOKEN); IO = r.io;
    SALA = await api("/api/sala"); collegaEventi(); vai("sala"); mostra();
  });
  $("#entra").onclick = entra;
  $("#nome").onkeydown = (e) => { if (e.key === "Enter") entra(); };
  $("#nome").focus();
}

// ---------------------------------------------------------------- sala
const PANNELLI_SALA = ["mappa", "classifica", "chi", "chat", "tornei"];
const visibile = (schermata, p) => (IO.personalizza?.[schermata]?.[p] ?? true);

function bottonePersonalizza(schermata, pannelli, ridisegna) {
  return () => {
    const d = document.createElement("div");
    d.className = "finestra";
    d.innerHTML = `<div class="finestra-box"><h3>${t("personalizza")}</h3><p>${t("personalizzaSpiega")}</p>
      ${pannelli.map((p) => `<label class="spunta"><input type="checkbox" data-p="${p}" ${visibile(schermata, p) ? "checked" : ""}> ${esc(nomePannello(p))}</label>`).join("")}
      <div class="bottoni"><button id="ps-salva">${t("salva")}</button><button class="secondario" id="ps-chiudi">${t("chiudi")}</button></div></div>`;
    document.body.appendChild(d);
    $("#ps-chiudi", d).onclick = () => d.remove();
    $("#ps-salva", d).onclick = prova(async () => {
      const pannelli2 = {};
      d.querySelectorAll("[data-p]").forEach((c) => (pannelli2[c.dataset.p] = c.checked));
      const r = await api("/api/personalizza", { schermata, pannelli: pannelli2 });
      IO.personalizza = r.personalizza; d.remove(); ridisegna();
    });
  };
}
function nomePannello(p) {
  return { mappa: t("mappa"), classifica: t("classifica"), chi: t("chiCe"), chat: t("chat"), tornei: t("tornei"), andamento: t("andamento"), partite: t("ultimePartite"), allievo: t("versioni") }[p] || p;
}

const FAMIGLIE = ["ruote", "dadi", "carte_banco", "slot", "videopoker", "lotterie", "orientali"];
function disegnaSala() {
  const corpo = $("#corpo");
  if (!corpo || !SALA) return;
  const perFam = {};
  for (const g of SALA.giochi) (perFam[g.famiglia] ||= []).push(g);
  const zone = FAMIGLIE.map((f) => `<div class="zona-sala z-${f}"><h3>${t("zone", f)}</h3><div class="tavoli-sala">
      ${(perFam[f] || []).map((g) => `<button class="tavolo-sala" data-gioco="${g.id}">${esc(tt(g.nome))}</button>`).join("") || `<span class="vuoto">${t("inArrivo")}</span>`}
    </div></div>`).join("");
  const tavoliCarte = `<div class="zona-sala z-tavoli"><h3>${t("zone", "tavoli")}</h3><div class="tavoli-sala">
      ${SALA.tavoli.map((x) => `<button class="tavolo-sala tavolo-giocatori" data-tavolo="${x.id}">${esc(tt(x.nome))}<small>${x.seduti.filter((s) => !s.bot).length} / ${x.posti} · ${x.seduti.filter((s) => s.bot).length} BOT</small></button>`).join("") || `<span class="vuoto">${t("inArrivo")}</span>`}
    </div></div>`;
  const nGiochi = SALA.giochi.length + SALA.tavoli.length;
  const pann = [];
  if (visibile("sala", "mappa")) pann.push(`<section class="pannello largo"><h2>${t("mappa")} <small>${nGiochi} / 38 ${t("giochiPronti")}</small></h2><div class="pianta">${zone}${tavoliCarte}</div>
     ${SALA.jackpot ? `<div class="jackpot">${t("jackpot")}: <b>${numero(SALA.jackpot)}</b></div>` : ""}</section>`);
  const lato = [];
  if (visibile("sala", "classifica")) lato.push(`<section class="pannello"><h2>${t("classifica")}</h2><ol class="classifica">${SALA.classifica.slice(0, 15).map((c) => `<li class="${c.nome === IO.nome ? "io" : ""}">${avatar(c.avatar, 26)}<span>${esc(c.nome)}</span><b>${numero(c.crediti)}</b><small class="${c.crescita >= 0 ? "su" : "giu"}">${c.crescita >= 0 ? "+" : ""}${numero(c.crescita)}</small></li>`).join("")}</ol></section>`);
  if (visibile("sala", "chi")) lato.push(`<section class="pannello"><h2>${t("chiCe")}</h2><ul class="presenze">${(SALA.presenze || []).map((p) => `<li>${avatar(p.avatar, 24)} ${esc(p.nome)} <small>${t("dove", (p.dove || "sala").split(":")[0])}</small></li>`).join("") || `<li>${t("nessuno")}</li>`}</ul></section>`);
  if (visibile("sala", "tornei")) {
    const aperti = (SALA.tornei || []).filter((x) => x.stato === "iscrizioni" || x.stato === "in_corso").slice(0, 8);
    lato.push(`<section class="pannello"><h2>${t("tornei")}</h2>${aperti.map((x) => `<div class="riga-torneo" data-torneo="${x.id}"><b>${esc(nomeGiocoTorneo(x.gioco))}</b> · ${t("statoT", x.stato)} · ${x.iscritti.length}/8</div>`).join("") || `<p class="vuoto">${t("nessuno")}</p>`}</section>`);
  }
  if (STATICO) lato.unshift(`<section class="pannello" id="box-amici"></section>`);
  if (visibile("sala", "chat")) lato.push(pannelloChat("sala"));
  $("#corpo").innerHTML = `<div class="barra-azioni"><button class="secondario piccolo" id="pers">${t("personalizza")}</button></div><div class="griglia-sala"><div>${pann.join("")}</div><div class="colonna">${lato.join("")}</div></div>`;
  $("#pers").onclick = bottonePersonalizza("sala", PANNELLI_SALA, disegnaSala);
  $("#corpo").querySelectorAll("[data-gioco]").forEach((b) => (b.onclick = () => vai("gioco", b.dataset.gioco)));
  $("#corpo").querySelectorAll("[data-tavolo]").forEach((b) => (b.onclick = () => vai("tavolo", b.dataset.tavolo)));
  $("#corpo").querySelectorAll("[data-torneo]").forEach((b) => (b.onclick = () => vai("torneo", b.dataset.torneo)));
  collegaChat("sala");
  if (STATICO) disegnaAmici($("#box-amici"));
}

function nomeGiocoTorneo(id) {
  if (id === "blackjack") return "Blackjack";
  const x = SALA?.tavoli.find((y) => y.id === id);
  return x ? tt(x.nome) : id;
}

// ---------------------------------------------------------------- chat
function pannelloChat(dove) {
  return `<section class="pannello chat" data-dove="${dove}"><h2>${t("chat")}</h2><div class="chat-righe" id="chat-righe"></div>
    <div class="chat-scrivi"><input id="chat-testo" maxlength="200" placeholder="${t("scrivi")}"><button id="chat-invia">${t("invia")}</button></div></section>`;
}
function collegaChat(dove) {
  const inv = $("#chat-invia");
  if (!inv) return;
  const manda = prova(async () => { const x = $("#chat-testo"); if (!x.value.trim()) return; await api("/api/chat", { testo: x.value, dove }); x.value = ""; });
  inv.onclick = manda;
  $("#chat-testo").onkeydown = (e) => { if (e.key === "Enter") manda(); };
  disegnaChat();
}
function disegnaChat() {
  const box = $("#chat-righe");
  if (!box) return;
  const dove = box.closest(".chat").dataset.dove;
  box.innerHTML = chatMsg.filter((m) => m.dove === dove || dove === "sala").slice(-40).map((m) => `<div><b>${esc(m.da)}</b> ${esc(m.testo)}</div>`).join("");
  box.scrollTop = box.scrollHeight;
}

// ---------------------------------------------------------------- giochi contro il banco
let giocoInfo = null;
let puntateScelte = [];
async function schermoGioco() {
  const id = pagina().arg;
  const r = await api("/api/gioco/" + id).catch((e) => { avviso(e.message); vai("sala"); });
  if (!r) return;
  giocoInfo = r.gioco;
  puntateScelte = [];
  $("#corpo").innerHTML = `<div class="testa-gioco"><button class="secondario piccolo" data-vai="sala">← ${t("tornaSala")}</button><h2>${esc(tt(giocoInfo.nome))}</h2>
     <small>${t("min")} ${giocoInfo.min} · ${t("max")} ${giocoInfo.max}</small></div>
    <div class="griglia-gioco"><div class="feltro" id="feltro"></div>
      <div class="colonna"><section class="pannello" id="pannello-puntate"></section>
      <section class="pannello"><h2>${t("regole")}</h2><p class="regole">${esc(tt(giocoInfo.regole))}</p></section></div></div>`;
  $("#corpo").querySelector("[data-vai]").onclick = () => vai("sala");
  if (r.corrente) disegnaPartita(r.corrente); else { $("#feltro").innerHTML = `<div class="messaggio">${esc(tt(giocoInfo.regole))}</div>`; disegnaPuntate(); }
}

function disegnaPuntate(finita) {
  const box = $("#pannello-puntate");
  if (!box) return;
  const opzioni = giocoInfo.scommesse;
  const sel = (s) => {
    if (s.numero) return `<input type="number" id="pv-${s.id}" min="${s.numero.min}" max="${s.numero.max}" value="${s.numero.min}">`;
    if (s.scelte) return `<select id="pv-${s.id}">${s.scelte.map((c) => `<option value="${esc(c.id)}">${esc(tt(c.nome))}</option>`).join("")}</select>`;
    if (s.numeri) return `<button class="secondario piccolo" data-numeri="${s.id}">${t("scegliNumeri")}</button><span id="pv-${s.id}-info"></span>`;
    return "";
  };
  if (!puntateScelte.length) {
    // tutte le puntate obbligatorie senza scelte (es. ante e blind) partono già compilate
    let obb = opzioni.filter((s) => s.obbligatoria);
    if (!obb.length && opzioni.length === 1) obb = [opzioni[0]];
    for (const s of obb) if (!s.numero && !s.scelte && !s.numeri) puntateScelte.push({ tipo: s.id, importo: Math.min(giocoInfo.max, Math.max(giocoInfo.min, 10)) });
  }
  const tot = puntateScelte.reduce((s, p) => s + p.importo, 0);
  box.innerHTML = `<h2>${t("puntate")}</h2>
    <div class="fiche-rapide">${[1, 5, 25, 100, 500].filter((v) => v >= giocoInfo.min && v <= giocoInfo.max).map((v) => `<button class="fiche-btn" data-imp="${v}">${fiche(v, 36)}</button>`).join("")}</div>
    <label>${t("importo")} <input type="number" id="imp" min="${giocoInfo.min}" max="${giocoInfo.max}" value="${Math.max(giocoInfo.min, 10)}"></label>
    <div class="scommesse">${opzioni.map((s) => `<div class="scommessa"><span>${esc(tt(s.nome))}</span>${sel(s)}<button class="piccolo" data-aggiungi="${s.id}">${t("aggiungi")}</button></div>`).join("")}</div>
    <ul class="puntate-scelte">${puntateScelte.map((p, i) => `<li>${esc(tt(opzioni.find((s) => s.id === p.tipo)?.nome))}${p.valore !== undefined ? " · " + esc(Array.isArray(p.valore) ? p.valore.join(", ") : nomeScelta(p)) : ""}<b>${numero(p.importo)}</b><button class="piccolo secondario" data-togli="${i}">${t("togli")}</button></li>`).join("")}</ul>
    <div class="totale">${t("totalePuntato")}: <b>${numero(tot)}</b></div>
    <div class="bottoni"><button class="grande" id="gioca" ${tot ? "" : "disabled"}>${finita ? t("nuovaPartita") : t("gioca")}</button>
    <button class="secondario" id="allievo-gioca">${t("faiGiocareAllievo")}</button>
    ${iaAttiva(IO) ? `<button class="secondario" id="ia-gioca">${t("faiGiocareIA")}</button>` : ""}</div>`;
  box.querySelectorAll("[data-imp]").forEach((b) => (b.onclick = () => ($("#imp").value = b.dataset.imp)));
  const numeriScelti = {};
  box.querySelectorAll("[data-numeri]").forEach((b) => (b.onclick = () => sceltaNumeri(opzioni.find((s) => s.id === b.dataset.numeri), (lista) => { numeriScelti[b.dataset.numeri] = lista; $(`#pv-${b.dataset.numeri}-info`).textContent = " " + lista.join(", "); })));
  box.querySelectorAll("[data-aggiungi]").forEach((b) => (b.onclick = () => {
    const s = opzioni.find((x) => x.id === b.dataset.aggiungi);
    const p = { tipo: s.id, importo: Math.floor(Number($("#imp").value)) };
    if (s.numero) p.valore = Number($(`#pv-${s.id}`).value);
    if (s.scelte) p.valore = $(`#pv-${s.id}`).value;
    if (s.numeri) { p.valore = numeriScelti[s.id]; if (!p.valore || !p.valore.length) return avviso(t("scegliNumeri"), "info"); }
    puntateScelte.push(p);
    disegnaPuntate(finita);
  }));
  box.querySelectorAll("[data-togli]").forEach((b) => (b.onclick = () => { puntateScelte.splice(Number(b.dataset.togli), 1); disegnaPuntate(finita); }));
  $("#gioca").onclick = prova(async () => { const r = await api(`/api/gioco/${giocoInfo.id}/nuova`, { puntate: puntateScelte }); disegnaPartita(r); });
  $("#allievo-gioca").onclick = prova(async () => { const r = await api(`/api/gioco/${giocoInfo.id}/allievo`, {}); disegnaPartita(r); });
  if ($("#ia-gioca")) $("#ia-gioca").onclick = prova(async () => {
    $("#ia-gioca").disabled = true;
    try {
      const profilo = IO.allievi.find((a) => a.nome === IO.allievoAttivo) || IO.allievi[0];
      disegnaPartita(await giocaPartitaIA(IO, giocoInfo.id, tt(giocoInfo.nome), profilo, api));
    } finally { const b = $("#ia-gioca"); if (b) b.disabled = false; }
  });
}
function nomeScelta(p) {
  const s = giocoInfo.scommesse.find((x) => x.id === p.tipo);
  const c = s?.scelte?.find((x) => x.id === p.valore);
  return c ? tt(c.nome) : String(p.valore);
}

function sceltaNumeri(s, fatto) {
  const sel = new Set();
  const d = document.createElement("div");
  d.className = "finestra";
  const max = s.numeri.max, quanti = s.numeri.quanti || { min: 1, max: 10 };
  let celle = "";
  for (let i = s.numeri.min || 1; i <= max; i++) celle += `<button class="num" data-n="${i}">${i}</button>`;
  d.innerHTML = `<div class="finestra-box"><h3>${t("scegliNumeri")} (${quanti.min}-${quanti.max})</h3><div class="griglia-num" style="--col:10">${celle}</div>
    <div class="bottoni"><button id="sn-ok">${t("conferma")}</button><button class="secondario" id="sn-no">${t("annulla")}</button></div></div>`;
  document.body.appendChild(d);
  d.querySelectorAll("[data-n]").forEach((b) => (b.onclick = () => {
    const n = Number(b.dataset.n);
    if (sel.has(n)) sel.delete(n); else if (sel.size < quanti.max) sel.add(n);
    b.classList.toggle("scelto", sel.has(n));
  }));
  $("#sn-no", d).onclick = () => d.remove();
  $("#sn-ok", d).onclick = () => { if (sel.size < quanti.min) return; fatto([...sel].sort((a, b) => a - b)); d.remove(); };
}

function disegnaPartita(r) {
  IO.crediti = r.crediti; aggiornaTesta();
  const f = $("#feltro");
  if (!f) return;
  let esito = "";
  if (r.finito && r.esito) {
    const n = r.esito.netto;
    esito = `<div class="esito ${n > 0 ? "vinto" : n < 0 ? "perso" : "pari"}">${n > 0 ? t("vinto") + " +" + numero(n) : n < 0 ? t("perso") + " " + numero(n) : t("pari")}
      <small>${numero(r.esito.restituito)} ${t("restituiti")}${r.esito.dettaglio ? " · " + esc(tt(r.esito.dettaglio)) : ""}</small></div>`;
  }
  const mosse = r.mosse && r.mosse.length ? `<div class="mosse">${t("allievoHaGiocato")}: ${r.mosse.map((m) => esc(tt(m))).join(" → ")}</div>` : "";
  f.innerHTML = `${r.vista.zone.map((z) => zona(z)).join("")}<div class="messaggio">${esc(tt(r.vista.messaggio))}</div>${mosse}${esito}
    <div class="azioni">${(r.azioni || []).map((a) => `<button class="azione" data-az="${esc(a.id)}">${esc(tt(a.nome))}${a.costo ? ` <small>(${numero(a.costo)})</small>` : ""}</button>`).join("")}</div>`;
  f.querySelectorAll("[data-az]").forEach((b) => (b.onclick = prova(async () => { const x = await api(`/api/gioco/${giocoInfo.id}/agisci`, { azione: b.dataset.az }); disegnaPartita(x); })));
  if (r.finito) disegnaPuntate(true);
  else $("#pannello-puntate").innerHTML = `<h2>${t("puntate")}</h2><p>${t("totalePuntato")}: <b>${numero(puntateScelte.reduce((s, p) => s + p.importo, 0))}</b></p><p class="attesa">${t("tuoTurno")}</p>`;
}

// ---------------------------------------------------------------- tavoli tra giocatori
async function schermoTavolo() {
  const id = pagina().arg;
  const info = SALA.tavoli.find((x) => x.id === id);
  if (!info) { avviso("gioco_non_disponibile"); return vai("sala"); }
  vistaTavolo = null;
  scartiScelti = new Set();
  $("#corpo").innerHTML = `<div class="testa-gioco"><button class="secondario piccolo" data-vai="sala">← ${t("tornaSala")}</button><h2>${esc(tt(info.nome))}</h2></div>
    <div class="griglia-gioco"><div class="feltro ovale" id="feltro"><div class="messaggio">${t("attesa")}</div></div>
    <div class="colonna"><section class="pannello" id="pannello-tavolo"></section><section class="pannello"><h2>${t("regole")}</h2><p class="regole">${esc(tt(info.regole))}</p></section>${pannelloChat("tavolo:" + id)}</div></div>`;
  $("#corpo").querySelector("[data-vai]").onclick = () => vai("sala");
  collegaChat("tavolo:" + id);
  disegnaPannelloTavolo();
}
function disegnaPannelloTavolo() {
  const box = $("#pannello-tavolo");
  if (!box) return;
  const id = pagina().arg;
  const seduto = vistaTavolo && vistaTavolo.mioPosto;
  if (!seduto) {
    box.innerHTML = `<h2>${t("siediti")}</h2><label>${t("gettoniDaPortare")} <input type="number" id="buyin" min="100" max="5000" value="${Math.min(500, Math.max(100, IO.crediti))}"></label>
      <button class="grande" id="siedi">${t("siediti")}</button>`;
    $("#siedi").onclick = prova(async () => { await api(`/api/tavolo/${id}/siedi`, { gettoni: Number($("#buyin").value) }); aggiornaIo(); });
    return;
  }
  box.innerHTML = `<h2>${t("tuoPosto")}</h2><label class="spunta"><input type="checkbox" id="allievo-posto" ${vistaTavolo.allievoAttivo ? "checked" : ""}> ${t("allievoAlPosto")}</label>
    ${iaAttiva(IO) ? `<label class="spunta"><input type="checkbox" id="ia-posto" ${tavoloIA ? "checked" : ""}> ${t("iaAlPosto")}</label>` : ""}
    <div id="azioni-tavolo" class="azioni colonna-azioni"></div><button class="secondario" id="alzati">${t("alzati")}</button>`;
  $("#allievo-posto").onchange = prova(async (e) => { if (e.target.checked && $("#ia-posto")) { $("#ia-posto").checked = false; tavoloIA = false; } await api(`/api/tavolo/${id}/allievo`, { attivo: e.target.checked }); });
  if ($("#ia-posto")) $("#ia-posto").onchange = prova(async (e) => {
    tavoloIA = e.target.checked;
    if (tavoloIA) { $("#allievo-posto").checked = false; await api(`/api/tavolo/${id}/allievo`, { attivo: false }); mossaTavoloIA(IO, vistaTavolo, api); }
  });
  $("#alzati").onclick = prova(async () => { await api(`/api/tavolo/${id}/alzati`, {}); if (REMOTO && REMOTO.tavolo === id) await esciDaAmico(); aggiornaIo(); });
  disegnaAzioniTavolo();
}
function disegnaAzioniTavolo() {
  const box = $("#azioni-tavolo");
  if (!box || !vistaTavolo) return;
  const id = pagina().arg;
  if (!vistaTavolo.mioTurno) { box.innerHTML = `<p class="attesa">${t("attesa")}</p>`; return; }
  const sec = vistaTavolo.scadenza ? Math.max(0, Math.round((vistaTavolo.scadenza - Date.now()) / 1000)) : null;
  box.innerHTML = `<p class="tempo">${t("tuoTurno")}${sec != null ? ` · ${sec} ${t("secondi")}` : ""}</p>` + vistaTavolo.azioni.map((a) => {
    if (a.min !== undefined && a.max !== undefined && a.max > a.min)
      return `<div class="rilancio"><input type="range" min="${a.min}" max="${a.max}" value="${a.min}" id="r-${a.id}" oninput="this.nextElementSibling.textContent=this.value"><span>${a.min}</span><button data-taz="${a.id}" data-imp="r-${a.id}">${esc(tt(a.nome))}</button></div>`;
    if (a.carte) return `<p>${t("scegliScarti")}</p><button data-taz="${a.id}" data-carte="1">${esc(tt(a.nome))}</button>`;
    return `<button data-taz="${a.id}" ${a.min !== undefined ? `data-fisso="${a.min}"` : ""}>${esc(tt(a.nome))}${a.min ? " " + numero(a.min) : ""}</button>`;
  }).join("");
  box.querySelectorAll("[data-taz]").forEach((b) => (b.onclick = prova(async () => {
    const az = { id: b.dataset.taz };
    if (b.dataset.imp) az.importo = Number($("#" + b.dataset.imp).value);
    else if (b.dataset.fisso) az.importo = Number(b.dataset.fisso);
    if (b.dataset.carte) az.carte = [...scartiScelti];
    await api(`/api/tavolo/${id}/agisci`, { azione: az });
    scartiScelti = new Set();
  })));
}
// carte già disegnate al tavolo: a ogni aggiornamento si anima solo quella appena uscita (le altre restano visibili)
let carteViste = new Set();
function disegnaTavoloVista() {
  const f = $("#feltro");
  if (!f || !vistaTavolo) return;
  const scarti = vistaTavolo.mioTurno && vistaTavolo.azioni.some((a) => a.carte);
  const nuove = new Set();
  f.innerHTML = vistaTavolo.vista.zone.map((z) => zona(z, { mioPosto: vistaTavolo.mioPosto, scarti, scelte: scartiScelti, viste: carteViste, nuove })).join("") + `<div class="messaggio">${esc(tt(vistaTavolo.vista.messaggio))}</div>`;
  carteViste = nuove;
  if (scarti) f.querySelectorAll(".posto.mio [data-carta]").forEach((c) => (c.onclick = () => { const k = c.dataset.carta; scartiScelti.has(k) ? scartiScelti.delete(k) : scartiScelti.add(k); disegnaTavoloVista(); }));
  const pannello = $("#pannello-tavolo");
  const era = pannello && pannello.dataset.seduto;
  const ora = vistaTavolo.mioPosto ? "1" : "";
  if (pannello && era !== ora) { pannello.dataset.seduto = ora; disegnaPannelloTavolo(); } else disegnaAzioniTavolo();
  // "decide la mia IA": quando tocca a me la mossa la sceglie la mia IA (se non risponde, l'allievo)
  if (tavoloIA && vistaTavolo.mioTurno && iaAttiva(IO)) mossaTavoloIA(IO, vistaTavolo, api);
}
setInterval(() => { if (pagina().nome === "tavolo" && vistaTavolo?.mioTurno) { const p = $(".tempo"); if (p && vistaTavolo.scadenza) p.textContent = t("tuoTurno") + " · " + Math.max(0, Math.round((vistaTavolo.scadenza - Date.now()) / 1000)) + " " + t("secondi"); } }, 1000);

// ---------------------------------------------------------------- bottega (editor dell'allievo)
let bozza = null;
async function schermoBottega() {
  if (!SCHEMA) SCHEMA = await api("/api/allievo/schema");
  IO = await api("/api/io");
  const att = IO.allievi.find((a) => a.nome === IO.allievoAttivo) || IO.allievi[0];
  bozza = structuredClone(att);
  disegnaBottega();
}
function disegnaBottega() {
  const lez = new Set(IO.lezioni);
  const p = bozza;
  const cursore = (campo, val, min, max, testo) => `<label class="cursore">${testo}<input type="range" min="${min}" max="${max}" value="${val}" data-campo="${campo}"><b>${val}</b></label>`;
  const intestazione = `<tr><th></th>${SCHEMA.bancoCarte.map((b) => `<th>${b === "T" ? "10" : b}</th>`).join("")}</tr>`;
  const tabella = (parte, righe, etichetta) => `<h4>${t(parte)}</h4><table class="tab-bj">${intestazione}${righe.map((r) => `<tr><th>${etichetta(r)}</th>${SCHEMA.bancoCarte.map((b) => {
    const m = p.blackjack.tabella[parte][r][b];
    return `<td class="m-${m}" data-tab="${parte}|${r}|${b}">${m}</td>`;
  }).join("")}</tr>`).join("")}</table>`;
  const lucchetto = (id) => (lez.has(id) ? "" : ` <span class="lucchetto">${t("serveLezione")}: ${esc(tt(SCHEMA.lezioni.find((l) => l.id === id).nome))}</span>`);
  $("#corpo").innerHTML = `<div class="griglia-bottega">
    <section class="pannello"><h2>${t("versioni")}</h2>
      <ul class="versioni">${IO.allievi.map((a) => `<li class="${a.nome === bozza.nome ? "scelta" : ""}"><button class="link" data-ver="${esc(a.nome)}">${esc(a.nome)}</button>${a.nome === IO.allievoAttivo ? ` <span class="badge">${t("attiva")}</span>` : ""}</li>`).join("")}</ul>
      <label>${t("nomeVersione")}<input id="nome-ver" maxlength="30" value="${esc(p.nome)}"></label>
      <div class="bottoni"><button id="salva-ver">${t("salva")}</button><button class="secondario" id="usa-ver">${t("usaQuesta")}</button>
      <button class="secondario" id="copia-ver">${t("copia")}</button><button class="pericolo" id="elimina-ver">${t("elimina")}</button></div>
      <h2>${t("lezioni")}</h2><p>${t("esperienza")}: <b>${numero(IO.xp)}</b></p>
      <ul class="lezioni">${SCHEMA.lezioni.map((l) => `<li class="${lez.has(l.id) ? "ok" : "chiusa"}"><b>${esc(tt(l.nome))}</b> <small>${lez.has(l.id) ? t("sbloccata") : t("bloccata") + " (" + l.xp + ")"}</small><p>${esc(tt(l.testo))}</p></li>`).join("")}</ul>
    </section>
    <section class="pannello"><h2>${t("carattere")}</h2>
      ${cursore("carattere.aggressivita", p.carattere.aggressivita, 0, 100, t("aggressivita"))}
      ${cursore("carattere.bluff", p.carattere.bluff, 0, 100, t("bluff") + lucchetto("bluff"))}
      ${cursore("carattere.prudenza", p.carattere.prudenza, 0, 100, t("prudenza"))}
      ${cursore("carattere.capitale", p.carattere.capitale, 1, 20, t("capitale") + lucchetto("gestione_capitale"))}
      <h2>${t("pokerSoglie")}</h2>${lucchetto("posizione")}
      ${["presto", "medio", "tardi", "bui"].map((k) => cursore("poker.soglie." + k, p.poker.soglie[k], 1, 100, t("pos", k))).join("")}
      ${cursore("poker.rilancioForte", p.poker.rilancioForte, 30, 100, t("rilancioForte"))}
      <h2>${t("regoleSeAllora")}</h2><div id="regole">${p.regole.map((r, i) => rigaRegola(r, i)).join("")}</div>
      <button class="secondario piccolo" id="agg-regola" ${p.regole.length >= 12 ? "disabled" : ""}>${t("aggiungiRegola")}</button>
      <label>${t("appunti")}<textarea id="appunti" rows="5" maxlength="3000">${esc(p.appunti || "")}</textarea></label>
      <section class="allena" id="box-allena-bottega"></section>
    </section>
    <section class="pannello"><h2>${t("tabellaBJ")}</h2><p class="spiega">${t("tabellaSpiega")}</p>
      <label class="spunta"><input type="checkbox" id="conta" ${p.blackjack.conteggio ? "checked" : ""}> ${t("conteggioCarte")}${lucchetto("conteggio")}</label>
      ${cursore("blackjack.scalaPuntate", p.blackjack.scalaPuntate, 1, 8, t("scalaPuntate"))}
      ${tabella("duri", SCHEMA.duri, (r) => r)}${tabella("morbidi", SCHEMA.morbidi, (r) => "A+" + (r - 11))}${tabella("coppie", SCHEMA.coppie, (r) => (r === "T" ? "10" : r) + "-" + (r === "T" ? "10" : r))}
    </section></div>`;
  const c = $("#corpo");
  c.querySelectorAll("[data-campo]").forEach((el) => (el.oninput = () => {
    const parti = el.dataset.campo.split(".");
    let o = bozza; for (let i = 0; i < parti.length - 1; i++) o = o[parti[i]];
    o[parti.at(-1)] = Number(el.value); el.nextElementSibling.textContent = el.value;
  }));
  c.querySelectorAll("[data-tab]").forEach((td) => (td.onclick = () => {
    const [parte, r, b] = td.dataset.tab.split("|");
    const giro = parte === "coppie" ? ["C", "S", "D", "X", "P"] : ["C", "S", "D", "X"];
    const ora = bozza.blackjack.tabella[parte][r][b];
    const nuova = giro[(giro.indexOf(ora) + 1) % giro.length];
    bozza.blackjack.tabella[parte][r][b] = nuova; td.textContent = nuova; td.className = "m-" + nuova;
  }));
  $("#conta").onchange = (e) => (bozza.blackjack.conteggio = e.target.checked);
  $("#appunti").oninput = (e) => (bozza.appunti = e.target.value);
  { const ultima = JSON.parse(sessionStorage.getItem("baro_ultima_palestra") || "null");
    apriAllenamento($("#box-allena-bottega"), bozza.nome, ultima || t("nessunaPalestra")); }
  $("#nome-ver").oninput = (e) => (bozza.nome = e.target.value);
  c.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => { bozza = structuredClone(IO.allievi.find((a) => a.nome === b.dataset.ver)); disegnaBottega(); }));
  c.querySelectorAll("[data-regola-campo]").forEach((el) => (el.onchange = () => {
    const [i, campo] = el.dataset.regolaCampo.split("|");
    const r = bozza.regole[Number(i)];
    if (campo === "allora") r.allora = el.value; else r.se[campo] = campo === "valore" ? Number(el.value) : el.value;
  }));
  c.querySelectorAll("[data-togli-regola]").forEach((b) => (b.onclick = () => { bozza.regole.splice(Number(b.dataset.togliRegola), 1); disegnaBottega(); }));
  $("#agg-regola").onclick = () => { bozza.regole.push({ se: { cosa: "forza_mano", op: ">", valore: 80 }, allora: "rilancia" }); disegnaBottega(); };
  const salva = async (attiva) => { IO = await api("/api/allievo", { profilo: bozza, attiva }); avviso(t("salvato"), "info"); disegnaBottega(); };
  $("#salva-ver").onclick = prova(() => salva(false));
  $("#usa-ver").onclick = prova(() => salva(true));
  $("#copia-ver").onclick = prova(async () => { bozza = structuredClone(bozza); bozza.nome = bozza.nome + " (2)"; await salva(false); });
  $("#elimina-ver").onclick = () => conferma(t("eliminaDomanda"), prova(async () => {
    IO = await api("/api/allievo", { nome: bozza.nome, conferma: true }, "DELETE");
    bozza = structuredClone(IO.allievi.find((a) => a.nome === IO.allievoAttivo) || IO.allievi[0]); disegnaBottega();
  }));
}
function rigaRegola(r, i) {
  const opt = (lista, val, nome) => lista.map((x) => `<option value="${x}" ${x === val ? "selected" : ""}>${esc(nome(x))}</option>`).join("");
  return `<div class="regola">${t("se")} <select data-regola-campo="${i}|cosa">${opt(SCHEMA.condizioni, r.se.cosa, (x) => t("cond", x))}</select>
    <select data-regola-campo="${i}|op">${opt(SCHEMA.operatori, r.se.op, (x) => x)}</select>
    <input type="number" data-regola-campo="${i}|valore" value="${r.se.valore}"> ${t("allora")}
    <select data-regola-campo="${i}|allora">${opt(SCHEMA.azioni, r.allora, (x) => t("azr", x))}</select>
    <button class="piccolo secondario" data-togli-regola="${i}">${t("togli")}</button></div>`;
}
function conferma(testo, si) {
  const d = document.createElement("div");
  d.className = "finestra";
  d.innerHTML = `<div class="finestra-box"><p>${esc(testo)}</p><div class="bottoni"><button class="pericolo" id="cf-si">${t("conferma")}</button><button class="secondario" id="cf-no">${t("annulla")}</button></div></div>`;
  document.body.appendChild(d);
  $("#cf-no", d).onclick = () => d.remove();
  $("#cf-si", d).onclick = () => { d.remove(); si(); };
}

// ---------------------------------------------------------------- palestra
async function schermoPalestra() {
  IO = await api("/api/io");
  const giochiP = [{ id: "blackjack", nome: "Blackjack" }, ...SALA.tavoli.map((x) => ({ id: x.id, nome: tt(x.nome) }))].filter((g) => g.id !== "blackjack" || SALA.giochi.some((x) => x.id === "blackjack"));
  $("#corpo").innerHTML = `<div class="griglia-palestra"><section class="pannello"><h2>${t("palestra")}</h2><p class="spiega">${t("palestraSpiega")}</p>
    <label>${t("gioco")}<select id="pg">${giochiP.map((g) => `<option value="${g.id}">${esc(g.nome)}</option>`).join("")}</select></label>
    <label>${t("versioni")}<select id="pv1">${IO.allievi.map((a) => `<option ${a.nome === IO.allievoAttivo ? "selected" : ""}>${esc(a.nome)}</option>`).join("")}</select></label>
    <label>${t("confrontaCon")}<select id="pv2"><option value="">${t("nessunConfronto")}</option>${IO.allievi.map((a) => `<option>${esc(a.nome)}</option>`).join("")}</select></label>
    <label>${t("mani")}<input type="number" id="pm" min="100" max="20000" value="2000"></label>
    <label>${t("livelloAvversari")}<select id="pl"><option value="">-</option>${["principiante", "esperto", "squalo"].map((l) => `<option value="${l}">${t("livelli", l)}</option>`).join("")}</select></label>
    <button class="grande" id="pavvia">${t("avvia")}</button></section>
    <section class="pannello largo" id="pris"><h2>${t("risultato")}</h2><p class="vuoto">-</p></section></div>`;
  $("#pavvia").onclick = prova(async () => {
    const versioni = [$("#pv1").value, $("#pv2").value].filter(Boolean);
    $("#pris").innerHTML = `<h2>${t("risultato")}</h2><p class="attesa">${t("simulo")}</p>`;
    $("#pavvia").disabled = true;
    try {
      const r = await api("/api/palestra", { gioco: $("#pg").value, versioni: [...new Set(versioni)], mani: Number($("#pm").value), livello: $("#pl").value || null });
      IO.xp = r.xp; IO.lezioni = r.lezioni;
      disegnaRisultatiPalestra(r);
    } finally { $("#pavvia").disabled = false; }
  });
}
function disegnaRisultatiPalestra(r) {
  const colori = ["#e8c547", "#6fb3d2"];
  const serie = r.risultati.map((x, i) => ({ nome: x.versione, valori: x.curva, colore: colori[i] }));
  const pct = (v) => (v * 100).toFixed(1) + "%";
  $("#pris").innerHTML = `<h2>${t("risultato")}</h2><div class="legenda">${r.risultati.map((x, i) => `<span><i style="background:${colori[i]}"></i>${esc(x.versione)}</span>`).join("")}</div>
    ${grafico(serie, { zero: r.risultati[0].gioco !== "blackjack", etichettaX: t("mani") + " " + numero(r.risultati[0].mani) })}
    <table class="tabella"><tr><th></th>${r.risultati.map((x) => `<th>${esc(x.versione)}</th>`).join("")}</tr>
    <tr><td>${t("gettoniFinali")}</td>${r.risultati.map((x) => `<td class="${x.gioco === "blackjack" ? (x.finale >= 1000 ? "su" : "giu") : x.finale >= 0 ? "su" : "giu"}">${numero(x.gioco === "blackjack" ? x.finale - 1000 : x.finale)}</td>`).join("")}</tr>
    ${r.risultati[0].gioco === "blackjack"
      ? `<tr><td>${t("ritorno")}</td>${r.risultati.map((x) => `<td>${pct(x.ritorno)}</td>`).join("")}</tr><tr><td>${t("errori")}</td>${r.risultati.map((x) => `<td>${numero(x.errori)} / ${numero(x.mosse)}</td>`).join("")}</tr>`
      : `<tr><td>${t("maniGiocate")}</td>${r.risultati.map((x) => `<td>${pct(x.maniGiocatePct)}</td>`).join("")}</tr><tr><td>${t("maniVinte")}</td>${r.risultati.map((x) => `<td>${pct(x.maniVintePct)}</td>`).join("")}</tr>`}
    <tr><td>${t("ricariche")}</td>${r.risultati.map((x) => `<td>${numero(x.ricariche)}</td>`).join("")}</tr></table>
    ${r.risultati[0].erroriTipici?.length ? `<h3>${t("erroriTipici")}</h3><ul>${r.risultati[0].erroriTipici.map((e) => `<li>${esc(e.situazione)} · ${numero(e.volte)}</li>`).join("")}</ul>` : ""}
    <p>${t("esperienzaGuadagnata")}: <b>+${numero(r.guadagno)}</b> (${t("esperienza")} ${numero(r.xp)})</p>
    <section class="allena" id="box-allena"></section>`;
  // risultati senza le curve, per l'IA (e conservati per la Bottega)
  const sintesi = r.risultati.map(({ curva, ...resto }) => resto);
  sessionStorage.setItem("baro_ultima_palestra", JSON.stringify(sintesi));
  apriAllenamento($("#box-allena"), r.risultati[0].versione, sintesi);
}

// box "Allena con la mia IA" (API o copia-incolla) per una versione dell'allievo
async function apriAllenamento(box, nomeVersione, risultati) {
  if (!box) return;
  if (!SCHEMA) SCHEMA = await api("/api/allievo/schema");
  const profilo = IO.allievi.find((a) => a.nome === nomeVersione) || IO.allievi[0];
  boxAllenamento(box, {
    io: IO, profilo, risultati, schema: SCHEMA, avviso,
    salva: async (nuovo) => { IO = await api("/api/allievo", { profilo: nuovo }); },
  });
}

// ---------------------------------------------------------------- tornei
async function disegnaTornei() {
  const corpo = $("#corpo");
  if (!corpo) return;
  const info = await api("/api/tornei");
  SALA.tornei = info.tornei;
  corpo.innerHTML = `<div class="griglia-tornei"><section class="pannello"><h2>${t("nuovoTorneo")}</h2><p class="spiega">${t("soloPokerBJ")}</p>
    <label>${t("gioco")}<select id="tg">${info.giochi.map((g) => `<option value="${g}">${esc(nomeGiocoTorneo(g))}</option>`).join("")}</select></label>
    <label>${t("quota")}<select id="tq">${info.quote.map((q) => `<option>${q}</option>`).join("")}</select></label>
    <button class="grande" id="tcrea" ${info.giochi.length ? "" : "disabled"}>${t("crea")}</button></section>
    <section class="pannello largo"><h2>${t("tornei")}</h2>${info.tornei.map((x) => schedaTorneo(x)).join("") || `<p class="vuoto">${t("nessuno")}</p>`}</section></div>`;
  $("#tcrea").onclick = prova(async () => { await api("/api/tornei", { gioco: $("#tg").value, quota: Number($("#tq").value) }); disegnaTornei(); });
  corpo.querySelectorAll("[data-iscrivi]").forEach((b) => (b.onclick = prova(async () => {
    await api(`/api/tornei/${b.dataset.iscrivi}/iscrivi`, { versione: $("#tv-" + b.dataset.iscrivi).value, ia: !!$("#tia-" + b.dataset.iscrivi)?.checked });
    if ($("#tia-" + b.dataset.iscrivi)?.checked) avviso(t("iaTorneoSpiega"), "info"); aggiornaIo(); disegnaTornei();
  })));
  corpo.querySelectorAll("[data-avvia]").forEach((b) => (b.onclick = prova(async () => { await api(`/api/tornei/${b.dataset.avvia}/avvia`, {}); vai("torneo", b.dataset.avvia); })));
  corpo.querySelectorAll("[data-guarda]").forEach((b) => (b.onclick = () => vai("torneo", b.dataset.guarda)));
}
function schedaTorneo(x) {
  const liberi = 8 - x.iscritti.length;
  const iscritti = x.iscritti.map((i) => `<li class="${i.bot ? "bot" : ""}">${esc(i.nome)}${i.ia ? ` <span class="etichetta-ia">IA</span>` : ""}${i.bot ? ` <span class="etichetta-bot">BOT · ${t("livelli", i.livello)}</span>` : ""}</li>`).join("");
  let azioni = "";
  if (x.stato === "iscrizioni") azioni = `<div class="riga-azioni"><select id="tv-${x.id}">${IO.allievi.map((a) => `<option ${a.nome === IO.allievoAttivo ? "selected" : ""}>${esc(a.nome)}</option>`).join("")}</select>
     ${iaAttiva(IO) ? `<label class="spunta"><input type="checkbox" id="tia-${x.id}"> ${t("iaTorneo")}</label>` : ""}
     <button data-iscrivi="${x.id}">${t("iscrivi")} (${x.quota})</button><button class="secondario" data-avvia="${x.id}" ${x.iscritti.length ? "" : "disabled"}>${t("avviaTorneo")}</button></div><p class="spiega">${t("avviaSpiega")}</p>`;
  else azioni = `<button class="secondario" data-guarda="${x.id}">${t("guarda")}</button>`;
  const classifica = x.classifica ? tabellaClassifica(x.classifica) : "";
  return `<div class="scheda-torneo"><h3>#${x.id} · ${esc(nomeGiocoTorneo(x.gioco))} <small>${t("statoT", x.stato)}</small></h3>
    <p>${t("quota")}: <b>${x.quota}</b> · ${t("montepremi")}: <b>${numero(x.stato === "finito" ? x.classifica?.reduce((s, c) => s + c.premio, 0) : x.montepremi || x.quota * x.iscritti.length)}</b> · ${x.iscritti.length}/8 (${liberi} ${t("postiLiberi")})</p>
    <ul class="iscritti">${iscritti}</ul>${azioni}${classifica}</div>`;
}
function tabellaClassifica(cl) {
  return `<table class="tabella"><tr><th>${t("posizione")}</th><th></th><th>${t("maestro")}</th><th>${t("gettoni")}</th><th>${t("premio")}</th></tr>
    ${cl.map((c) => `<tr class="${c.bot ? "bot" : ""}"><td>${c.posizione}</td><td>${esc(c.nome)}${c.bot ? ` <span class="etichetta-bot">BOT · ${t("livelli", c.livello)}</span>` : ""}</td><td>${esc(c.maestro || "-")}</td><td>${numero(c.gettoni)}</td><td>${c.premio ? numero(c.premio) : ""}</td></tr>`).join("")}</table>`;
}

let torneoCorrente = null;
async function schermoTorneo() {
  const id = pagina().arg;
  const r = await api(`/api/tornei/${id}/vista`);
  torneoCorrente = r.torneo;
  vistaTorneo = r.vista;
  $("#corpo").innerHTML = `<div class="testa-gioco"><button class="secondario piccolo" data-vai="tornei">← ${t("tornei")}</button><h2 id="t-titolo"></h2></div>
    <div class="griglia-gioco"><div class="feltro ovale" id="feltro"></div><div class="colonna"><section class="pannello" id="t-info"></section>${pannelloChat("torneo:" + id)}</div></div>`;
  $("#corpo").querySelector("[data-vai]").onclick = () => vai("tornei");
  collegaChat("torneo:" + id);
  disegnaTorneoVista();
}
function disegnaTorneoVista() {
  const x = torneoCorrente;
  if (!x || !$("#feltro")) return;
  $("#t-titolo").textContent = `#${x.id} · ${nomeGiocoTorneo(x.gioco)} · ${t("statoT", x.stato)}`;
  const v = vistaTorneo;
  let feltro = "";
  if (x.stato === "finito" && x.classifica) feltro = `<h3 class="centro">${t("classifica")}</h3>${tabellaClassifica(x.classifica)}`;
  else if (v && v.tipo === "poker") feltro = v.vista.zone.map((z) => zona(z)).join("") + `<div class="messaggio">${esc(tt(v.vista.messaggio))}</div>`;
  else if (v && v.tipo === "blackjack") feltro = `<div class="zona-posti">${v.posti.map((p) => `<div class="posto${p.bot ? " bot" : ""}"><div class="posto-nome">${esc(p.nome)} ${p.bot ? `<span class="etichetta-bot">BOT · ${t("livelli", p.livello)}</span>` : ""}</div>
      <div class="posto-gettoni">${numero(p.gettoni)}</div>${p.ultima ? `<div class="fila piccola">${(p.ultima.vista.zone.find((z) => z.tipo === "carte" && z.carte) || { carte: [] }).carte.map((c) => carta(c, { w: 34 })).join("")}</div><div class="posto-azione ${p.ultima.netto >= 0 ? "su" : "giu"}">${p.ultima.netto >= 0 ? "+" : ""}${numero(p.ultima.netto)}</div>` : ""}</div>`).join("")}</div>`;
  else feltro = `<div class="messaggio">${t("attesa")}</div>`;
  $("#feltro").innerHTML = feltro;
  const premi = x.stato === "finito" ? "" : `<p>${t("montepremi")}: <b>${numero(x.montepremi)}</b></p>`;
  $("#t-info").innerHTML = `<h2>${t("tornei")}</h2>${premi}
    ${v && v.tipo === "poker" ? `<p>${t("mano")} ${v.mano} · ${t("livelloBui")} ${v.livelloBui}</p>` : ""}${v && v.tipo === "blackjack" ? `<p>${t("giro")} ${Math.min(v.giro, v.di)} / ${v.di}</p>` : ""}
    <ul class="iscritti">${x.iscritti.map((i) => `<li class="${i.bot ? "bot" : ""}">${esc(i.nome)}${i.bot ? ` <span class="etichetta-bot">BOT · ${t("livelli", i.livello)}</span>` : ""}</li>`).join("")}</ul>`;
}

// ---------------------------------------------------------------- profilo
const PANNELLI_PROFILO = ["andamento", "partite", "allievo"];
async function schermoProfilo() {
  IO = await api("/api/io");
  const nomi = Object.fromEntries([...SALA.giochi.map((g) => [g.id, tt(g.nome)]), ...SALA.tavoli.map((g) => [g.id, tt(g.nome)])]);
  const pann = [];
  if (visibile("profilo", "andamento")) pann.push(`<section class="pannello largo"><h2>${t("andamento")}</h2>${grafico([{ valori: IO.storico.map((s) => s.c), colore: "#e8c547" }], { etichettaX: "" })}
    <p>${t("crediti")}: <b>${numero(IO.crediti)}</b> · ${t("crescita")}: <b class="${IO.crediti >= 1000 ? "su" : "giu"}">${IO.crediti >= 1000 ? "+" : ""}${numero(IO.crediti - 1000)}</b> · ${t("mani")}: ${numero(IO.mani)} · ${t("esperienza")}: ${numero(IO.xp)}</p></section>`);
  if (visibile("profilo", "partite")) pann.push(`<section class="pannello"><h2>${t("ultimePartite")}</h2><table class="tabella">${IO.partite.map((p) => {
    const netto = p.netto ?? p.restituito - p.puntato;
    return `<tr><td>${new Date(p.t).toLocaleString(LINGUA === "it" ? "it-IT" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</td><td>${esc(nomi[p.gioco] || p.gioco)}${p.allievo ? ` <small>(${t("daAllievo")})</small>` : ""}</td><td class="${netto >= 0 ? "su" : "giu"}">${netto >= 0 ? "+" : ""}${numero(netto)}</td></tr>`;
  }).join("") || `<tr><td>${t("nessunaPartita")}</td></tr>`}</table></section>`);
  if (visibile("profilo", "allievo")) pann.push(`<section class="pannello"><h2>${t("versioni")}</h2><ul>${IO.allievi.map((a) => `<li>${esc(a.nome)}${a.nome === IO.allievoAttivo ? ` <span class="badge">${t("attiva")}</span>` : ""}</li>`).join("")}</ul>
    <h3>${t("lezioni")}</h3><p>${IO.lezioni.length} / 6</p></section>`);
  // "La mia IA" è sempre visibile nel profilo (la scelta dell'IA è di ogni giocatore)
  pann.unshift(`<section class="pannello largo" id="box-miaia"></section>`);
  $("#corpo").innerHTML = `<div class="barra-azioni"><button class="secondario piccolo" id="pers">${t("personalizza")}</button></div><div class="griglia-profilo">${pann.join("")}</div>`;
  $("#pers").onclick = bottonePersonalizza("profilo", PANNELLI_PROFILO, schermoProfilo);
  sezioneMiaIA($("#box-miaia"), IO, avviso);
}

document.addEventListener("click", (e) => { const b = e.target.closest("[data-vai]"); if (b && !b.onclick) vai(b.dataset.vai); });
document.title = t("titolo");
mostra();

// ---------------------------------------------------------------- gioca con gli amici (versione su GitHub Pages)
// Chi crea l'invito fa da banco: il tavolo gira nel suo browser. Chi entra con il codice porta gettoni dal suo saldo.
let bancoAmici = null;
async function disegnaAmici(box) {
  if (!box) return;
  if (REMOTO) {
    box.innerHTML = `<h2>${TA("Gioca con gli amici", "Play with friends")}</h2><p>${TA("Sei al tavolo di", "You are at the table of")} <b>${esc(REMOTO.banco)}</b>.</p>
      <button id="am-torna">${TA("Torna al tavolo", "Back to the table")}</button>`;
    $("#am-torna", box).onclick = () => vai("tavolo", REMOTO.tavolo);
    return;
  }
  const opz = SALA.tavoli.map((x) => `<option value="${x.id}">${esc(tt(x.nome))}</option>`).join("");
  box.innerHTML = `<h2>${TA("Gioca con gli amici", "Play with friends")}</h2>
    <p class="spiega">${TA("Collegamento diretto tra browser: chi crea l'invito fa da banco e deve tenere l'app aperta. Ognuno tiene i suoi crediti sul suo dispositivo.",
      "Direct link between browsers: whoever creates the invite is the host and must keep the app open. Everyone keeps their credits on their own device.")}</p>
    <h3>${TA("Crea un tavolo e invita", "Create a table and invite")}</h3>
    <label>${TA("Tavolo", "Table")}<select id="am-tavolo">${opz}</select></label>
    <button id="am-crea">${TA("Crea codice d'invito", "Create invite code")}</button>
    <div id="am-invito" hidden><p class="spiega">${TA("1. Manda questo codice all'amico. 2. Incolla qui il codice di risposta che ti rimanda. 3. Premi «Collega».",
      "1. Send this code to your friend. 2. Paste here the answer code they send back. 3. Press \"Connect\".")}</p>
      <textarea id="am-codice" rows="3" readonly></textarea><button class="secondario piccolo" id="am-copia">${TA("Copia", "Copy")}</button>
      <textarea id="am-risposta" rows="3" placeholder="${TA("Codice di risposta dell'amico", "Friend's answer code")}"></textarea>
      <button id="am-collega">${TA("Collega", "Connect")}</button></div>
    <h3>${TA("Entra con un codice", "Join with a code")}</h3>
    <textarea id="am-entra-codice" rows="3" placeholder="${TA("Incolla il codice d'invito", "Paste the invite code")}"></textarea>
    <label>${TA("Gettoni da portare al tavolo", "Chips to bring to the table")}<input type="number" id="am-gettoni" min="100" max="5000" value="${Math.min(500, Math.max(100, IO.crediti))}"></label>
    <button id="am-entra">${TA("Prepara la risposta", "Prepare the answer")}</button>
    <div id="am-risp" hidden><p class="spiega">${TA("Manda questo codice di risposta a chi ti ha invitato: appena lo incolla entri al tavolo.", "Send this answer code to whoever invited you: as soon as they paste it you join the table.")}</p>
      <textarea id="am-risp-codice" rows="3" readonly></textarea><button class="secondario piccolo" id="am-risp-copia">${TA("Copia", "Copy")}</button>
      <p class="attesa" id="am-stato">${TA("In attesa del collegamento…", "Waiting for the connection…")}</p></div>`;
  const copia = async (sel) => { const x = $(sel, box); try { await navigator.clipboard.writeText(x.value); avviso(TA("Copiato", "Copied"), "info"); } catch { x.select(); } };
  let idInvito = null;
  $("#am-crea", box).onclick = prova(async () => {
    if (!bancoAmici) bancoAmici = (await import("./amici.js?v=mxp4n2ul")).creaBancoAmici(LOCALE);
    const r = await bancoAmici.nuovoInvito($("#am-tavolo", box).value, IO.nome);
    idInvito = r.id;
    $("#am-codice", box).value = r.codice;
    $("#am-invito", box).hidden = false;
  });
  $("#am-copia", box).onclick = () => copia("#am-codice");
  $("#am-risp-copia", box).onclick = () => copia("#am-risp-codice");
  $("#am-collega", box).onclick = prova(async () => {
    const nome = await bancoAmici.accettaRisposta(idInvito, $("#am-risposta", box).value);
    avviso(TA(`${nome} è collegato al tavolo`, `${nome} is connected to the table`), "info");
    $("#am-invito", box).hidden = true; $("#am-risposta", box).value = "";
  });
  $("#am-entra", box).onclick = prova(async () => {
    const gettoni = Math.floor(Number($("#am-gettoni", box).value));
    if (!(gettoni >= 100 && gettoni <= 5000)) throw new Error("gettoni_fuori_limiti");
    if (gettoni > IO.crediti) throw new Error("crediti_insufficienti");
    const conn = await (await import("./amici.js?v=mxp4n2ul")).entraConCodice($("#am-entra-codice", box).value, IO.nome);
    $("#am-risp-codice", box).value = conn.codiceRisposta;
    $("#am-risp", box).hidden = false;
    await conn.aperto;
    // i gettoni escono dal mio saldo e arrivano al tavolo dell'amico
    LOCALE.movimento(TOKEN, -gettoni, "tavolo di " + conn.banco);
    await conn.entra(gettoni);
    // dal banco dell'amico arrivano solo il tavolo e la chat (la sala e i crediti restano quelli di questo dispositivo)
    conn.suEvento((tipo, dati) => { if (tipo === "tavolo" || tipo === "chat") riceviEvento(tipo, dati); });
    impostaRemoto(conn);
    await api(`/api/tavolo/${conn.tavolo}/siedi`, { gettoni });
    avviso(TA(`Sei al tavolo di ${conn.banco}`, `You are at ${conn.banco}'s table`), "info");
    aggiornaIo();
    vai("tavolo", conn.tavolo);
  });
}

// mi alzo dal tavolo dell'amico: aspetto la fine della mano e riprendo i gettoni nel mio saldo
async function esciDaAmico() {
  const conn = REMOTO;
  for (let i = 0; i < 40; i++) {
    const s = await conn.saldo();
    if (!s.seduto) {
      if (s.crediti > 0) LOCALE.movimento(TOKEN, s.crediti, "ritorno dal tavolo di " + conn.banco);
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  impostaRemoto(null);
  conn.chiudi();
  avviso(TA("Gettoni tornati nel tuo saldo", "Chips back in your balance"), "info");
  vai("sala");
}

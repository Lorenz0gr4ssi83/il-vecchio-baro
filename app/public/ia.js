// "La mia IA": ogni giocatore collega la sua intelligenza artificiale preferita.
// Le chiamate partono DAL BROWSER del giocatore: la chiave resta solo su questo dispositivo (localStorage)
// e non viene mai mandata al server del casinò, agli altri giocatori o su GitHub.

export const FORNITORI = {
  claude: { nome: "Claude (Anthropic)", url: "https://api.anthropic.com/v1", modello: "claude-opus-5-5", chiave: true, tipo: "anthropic" },
  gemini: { nome: "Gemini (Google)", url: "https://generativelanguage.googleapis.com/v1beta", modello: "gemini-2.5-flash", chiave: true, tipo: "gemini" },
  grok: { nome: "Grok (xAI)", url: "https://api.x.ai/v1", modello: "grok-4", chiave: true, tipo: "openai" },
  openai: { nome: "OpenAI", url: "https://api.openai.com/v1", modello: "gpt-4.1-mini", chiave: true, tipo: "openai" },
  compatibile: { nome: "Compatibile OpenAI (OpenRouter, Mistral, Groq…)", url: "https://openrouter.ai/api/v1", modello: "", chiave: true, tipo: "openai" },
  locale: { nome: "IA locale (Ollama / LM Studio)", url: "http://localhost:11434/v1", modello: "llama3.1", chiave: false, tipo: "openai" },
};

const CHIAVE_ARCHIVIO = (nome) => "baro_ia_" + String(nome || "").toLowerCase();

export function leggiConfig(nomeGiocatore) {
  try { return JSON.parse(localStorage.getItem(CHIAVE_ARCHIVIO(nomeGiocatore)) || "null"); } catch { return null; }
}
export function salvaConfig(nomeGiocatore, cfg) {
  localStorage.setItem(CHIAVE_ARCHIVIO(nomeGiocatore), JSON.stringify(cfg));
}
export function cancellaConfig(nomeGiocatore) { localStorage.removeItem(CHIAVE_ARCHIVIO(nomeGiocatore)); }
export const attiva = (cfg) => !!(cfg && cfg.fornitore && FORNITORI[cfg.fornitore] && cfg.modello && (cfg.chiave || !FORNITORI[cfg.fornitore].chiave));

// Una domanda all'IA: restituisce il testo della risposta. Lancia Error se non risponde entro "ms".
export async function chiedi(cfg, sistema, testo, ms = 30000) {
  const f = FORNITORI[cfg.fornitore];
  if (!f) throw new Error("fornitore sconosciuto");
  const base = (cfg.url || f.url).replace(/\/+$/, "");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    let r, j;
    if (f.tipo === "anthropic") {
      r = await fetch(base + "/messages", {
        method: "POST", signal: ctrl.signal,
        headers: { "content-type": "application/json", "x-api-key": cfg.chiave, "anthropic-version": "2026-10-21", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify({ model: cfg.modello, max_tokens: 4000, output_config: { effort: "low" }, system: sistema, messages: [{ role: "user", content: testo }] }),
      });
      j = await r.json();
      if (!r.ok) throw new Error(j?.error?.message || "errore " + r.status);
      return (j.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    }
    if (f.tipo === "gemini") {
      r = await fetch(`${base}/models/${encodeURIComponent(cfg.modello)}:generateContent?key=${encodeURIComponent(cfg.chiave)}`, {
        method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json" },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sistema }] }, contents: [{ role: "user", parts: [{ text: testo }] }] }),
      });
      j = await r.json();
      if (!r.ok) throw new Error(j?.error?.message || "errore " + r.status);
      return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("\n");
    }
    // formato OpenAI (OpenAI, Grok, OpenRouter, Mistral, Groq, Ollama, LM Studio…)
    const h = { "content-type": "application/json" };
    if (cfg.chiave) h.authorization = "Bearer " + cfg.chiave;
    r = await fetch(base + "/chat/completions", {
      method: "POST", signal: ctrl.signal, headers: h,
      body: JSON.stringify({ model: cfg.modello, messages: [{ role: "system", content: sistema }, { role: "user", content: testo }] }),
    });
    j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || "errore " + r.status);
    return j.choices?.[0]?.message?.content || "";
  } catch (e) {
    if (e.name === "AbortError") throw new Error("l'IA non ha risposto in tempo");
    throw e;
  } finally { clearTimeout(timer); }
}

// Estrae il primo oggetto JSON da una risposta (anche se l'IA aggiunge testo o ```json)
export function estraiJSON(testo) {
  const s = String(testo || "");
  const inizio = s.indexOf("{");
  if (inizio < 0) throw new Error("nella risposta non c'è un oggetto JSON");
  let livello = 0, dentro = false, esc = false;
  for (let i = inizio; i < s.length; i++) {
    const c = s[i];
    if (dentro) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') dentro = false; continue; }
    if (c === '"') dentro = true;
    else if (c === "{") livello++;
    else if (c === "}") { livello--; if (livello === 0) return JSON.parse(s.slice(inizio, i + 1)); }
  }
  throw new Error("oggetto JSON incompleto");
}

// ------------------------------------------------------------------ allenamento
export const SISTEMA_ALLENATORE =
  "Sei l'allenatore di un allievo che gioca in un casinò virtuale con crediti finti. " +
  "Puoi cambiare SOLO il profilo dell'allievo (carattere, strategie del blackjack, soglie del poker, regole), mai le regole dei giochi. " +
  "Rispondi SOLO con un oggetto JSON, senza altro testo.";

export function testoAllenamento(profilo, risultati, schema) {
  return [
    "PROFILO ATTUALE DELL'ALLIEVO (JSON):",
    JSON.stringify(profilo),
    "",
    "RISULTATI DELLA PALESTRA (mani simulate):",
    JSON.stringify(risultati || "nessun allenamento ancora"),
    "",
    "COSA PUOI CAMBIARE (e solo questo):",
    "- carattere.aggressivita, carattere.bluff, carattere.prudenza: numeri da 0 a 100",
    "- carattere.capitale: percentuale del patrimonio puntata per mano, da 1 a 20",
    `- blackjack.tabella.duri["5".."17"], morbidi["13".."20"], coppie["2".."A" e "T"]: per ogni carta del banco (${schema.bancoCarte.join(", ")}) una mossa tra C (carta), S (sto), D (raddoppia o carta), X (raddoppia o sto), P (dividi, solo coppie)`,
    "- blackjack.conteggio: true/false; blackjack.scalaPuntate: da 1 a 8",
    "- poker.soglie.presto/medio/tardi/bui: percentuale delle mani migliori da giocare, da 1 a 100; poker.rilancioForte: forza minima per rilanciare, da 30 a 100",
    "- appunti: le tue lezioni per l'allievo, in italiano semplice (testo, al massimo 3000 caratteri)",
    `- regole: al massimo 12, ognuna {"se":{"cosa":uno tra ${schema.condizioni.join("|")},"op":">"|"<"|"=","valore":numero},"allora":uno tra ${schema.azioni.join("|")}}`,
    "",
    'RISPOSTA: un JSON con "spiegazione" (2-3 frasi in italiano) e "modifiche" con SOLO i campi da cambiare, per esempio:',
    '{"spiegazione":"...","modifiche":{"carattere":{"aggressivita":65},"blackjack":{"tabella":{"duri":{"16":{"T":"S"}}}},"poker":{"soglie":{"tardi":40}}}}',
  ].join("\n");
}

// Applica le modifiche proposte a una copia del profilo: tiene SOLO i campi che esistono già nel profilo
// (più l'elenco delle regole). Restituisce { profilo, elenco: [ "campo: vecchio -> nuovo" ] }.
export function applicaModifiche(profilo, modifiche) {
  const nuovo = structuredClone(profilo);
  const elenco = [];
  const fondi = (dst, src, percorso) => {
    for (const [k, v] of Object.entries(src || {})) {
      if (!(k in dst)) continue; // campi sconosciuti ignorati: l'IA non può aggiungere capacità o toccare i giochi
      if (v && typeof v === "object" && !Array.isArray(v) && dst[k] && typeof dst[k] === "object") fondi(dst[k], v, percorso + k + ".");
      else if (typeof v === typeof dst[k] && v !== dst[k]) {
        elenco.push(typeof v === "string" && v.length > 60 ? `${percorso}${k}: (testo nuovo, ${v.length} caratteri)` : `${percorso}${k}: ${dst[k]} → ${v}`);
        dst[k] = v;
      }
    }
  };
  const { regole, ...resto } = modifiche || {};
  fondi(nuovo, resto, "");
  if (Array.isArray(regole)) { nuovo.regole = regole.slice(0, 12); elenco.push(`regole: ${profilo.regole.length} → ${nuovo.regole.length}`); }
  return { profilo: nuovo, elenco };
}

// ------------------------------------------------------------------ mosse in partita
export const SISTEMA_GIOCATORE =
  "Sei un giocatore esperto in un casinò virtuale con crediti finti. Ti viene data la situazione e l'elenco delle mosse ammesse. " +
  'Rispondi SOLO con un JSON {"mossa":"<id di una mossa ammessa>","importo":<numero, solo per puntate e rilanci>,"carte":[<carte da cambiare, solo per il poker a 5 carte>]}.';

export function testoMossa(gioco, situazione, azioni, carattere) {
  return [
    `GIOCO: ${gioco}`,
    "SITUAZIONE (solo quello che vedi tu):",
    JSON.stringify(situazione),
    "MOSSE AMMESSE:",
    JSON.stringify(azioni.map((a) => ({ id: a.id, nome: a.nome?.it || a.nome, ...(a.min !== undefined ? { min: a.min, max: a.max } : {}), ...(a.carte ? { carte: true } : {}), ...(a.costo ? { costo: a.costo } : {}) }))),
    carattere ? `STILE DEL TUO ALLIEVO (resta in questi limiti): ${JSON.stringify(carattere)}` : "",
    "Scegli la mossa migliore.",
  ].join("\n");
}

// Chiede una mossa all'IA con un tempo massimo; restituisce {id, importo?, carte?} valida oppure null (si usano le regole)
export async function mossaIA(cfg, gioco, situazione, azioni, carattere, ms = 6000) {
  try {
    const t = await chiedi(cfg, SISTEMA_GIOCATORE, testoMossa(gioco, situazione, azioni, carattere), ms);
    const j = estraiJSON(t);
    const a = azioni.find((x) => x.id === j.mossa);
    if (!a) return null;
    const m = { id: a.id };
    if (a.min !== undefined && a.max !== undefined) {
      const imp = Math.round(Number(j.importo));
      m.importo = Number.isFinite(imp) ? Math.max(a.min, Math.min(a.max, imp)) : a.min;
    }
    if (a.carte) m.carte = Array.isArray(j.carte) ? j.carte.map(String).slice(0, 5) : [];
    return m;
  } catch { return null; }
}

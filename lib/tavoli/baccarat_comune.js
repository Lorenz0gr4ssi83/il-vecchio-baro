// Parti comuni di chemin de fer e baccarat banque (giochi di baccarat tra giocatori, senza commissioni del banco).
import { puntiBaccarat } from "../carte.js?v=mxp4ajd0";

export const T = (it, en) => ({ it, en });
export const clona = (x) => structuredClone(x);
export const punti = (carte) => puntiBaccarat(carte);
export const valoreCarta = (c) => puntiBaccarat([c]);

export const NOMI = {
  bet: T("Punta", "Bet"), banco: T("Banco!", "Banco!"), passa: T("Passo", "Pass"), carta: T("Carta", "Draw"),
  stai: T("Sto", "Stand"), sinistra: T("Punta a sinistra", "Bet on the left"), destra: T("Punta a destra", "Bet on the right"),
  banca: T("Banca", "Bank"),
};

export const intero = (n, nome) => {
  const v = Number(n);
  if (!Number.isFinite(v) || v < 0 || Math.floor(v) !== v) throw new Error(nome + " deve essere un numero intero non negativo");
  return v;
};

// Regola del banco del punto banco: il banco pesca? (terza = terza carta del punto, o null se il punto è stato)
export function bancoPescaTabella(totBanco, terza) {
  if (terza === null || terza === undefined) return totBanco <= 5;
  const v = valoreCarta(terza);
  if (totBanco <= 2) return true;
  if (totBanco === 3) return v !== 8;
  if (totBanco === 4) return v >= 2 && v <= 7;
  if (totBanco === 5) return v >= 4 && v <= 7;
  if (totBanco === 6) return v === 6 || v === 7;
  return false;
}

// Un nuovo "giocatore" al tavolo di baccarat
export function nuovoPosto(p) {
  if (!p || p.id === undefined || p.id === null) throw new Error("Serve l'id del giocatore");
  return { id: p.id, nome: p.nome || String(p.id), gettoni: intero(p.gettoni ?? 0, "gettoni"), bot: !!p.bot, livello: p.livello || null,
    puntata: 0, lato: null, ultima: null, inMano: false, esce: false, agito: false };
}

// Decisioni dei bot
export function sceltaCartaSul5(livello, rng) {
  if (livello === "principiante") return rng.num() < 0.5 ? "carta" : "stai";
  if (livello === "esperto") return "carta";
  return rng.num() < 0.6 ? "carta" : "stai";
}
export function quota(livello) {
  return livello === "principiante" ? 0.15 : livello === "squalo" ? 0.08 : 0.05;
}
export function importoBot(lim, gettoni, frazione, rng) {
  const voluto = Math.round(gettoni * frazione * (0.6 + rng.num() * 0.8));
  return Math.max(lim.min, Math.min(lim.max, voluto));
}

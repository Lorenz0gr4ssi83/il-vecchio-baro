// Registro dei giochi tra giocatori (funziona in Node e nel browser: import diretti, niente accesso al disco).
import poker_holdem from "./poker_holdem.js?v=mxp4n2ul";
import poker_omaha from "./poker_omaha.js?v=mxp4n2ul";
import poker_draw5 from "./poker_draw5.js?v=mxp4n2ul";
import poker_stud7 from "./poker_stud7.js?v=mxp4n2ul";
import chemin_de_fer from "./chemin_de_fer.js?v=mxp4n2ul";
import baccarat_banque from "./baccarat_banque.js?v=mxp4n2ul";

const TUTTI = { poker_holdem, poker_omaha, poker_draw5, poker_stud7, chemin_de_fer, baccarat_banque };
export const ELENCO = Object.keys(TUTTI);
export const TORNEO_POKER = ["poker_holdem", "poker_omaha", "poker_draw5", "poker_stud7"];

export async function caricaTavoli() {
  const tavoli = {};
  const errori = [];
  for (const [id, t] of Object.entries(TUTTI)) {
    if (t && t.id === id && typeof t.crea === "function") tavoli[id] = t;
    else errori.push(id + ": non rispetta il contratto");
  }
  return { tavoli, errori };
}

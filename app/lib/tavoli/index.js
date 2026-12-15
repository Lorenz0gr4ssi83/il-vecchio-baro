// Registro dei giochi tra giocatori: carica i file presenti; se un file manca o ha errori, il tavolo non compare.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

export const ELENCO = ["poker_holdem", "poker_omaha", "poker_draw5", "poker_stud7", "chemin_de_fer", "baccarat_banque"];
export const TORNEO_POKER = ["poker_holdem", "poker_omaha", "poker_draw5", "poker_stud7"];

const qui = dirname(fileURLToPath(import.meta.url));

export async function caricaTavoli() {
  const tavoli = {};
  const errori = [];
  for (const id of ELENCO) {
    const f = join(qui, id + ".js");
    if (!existsSync(f)) continue;
    try {
      const t = (await import(pathToFileURL(f).href)).default;
      if (t && t.id === id && typeof t.crea === "function") tavoli[id] = t;
      else errori.push(id + ": non rispetta il contratto");
    } catch (e) {
      errori.push(id + ": " + e.message);
    }
  }
  return { tavoli, errori };
}

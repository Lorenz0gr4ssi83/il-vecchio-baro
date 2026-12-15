// Registro dei giochi contro il banco: carica i file presenti; se un file manca o ha errori, il gioco non compare.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

export const ELENCO = [
  // famiglia 1 - ruote e dadi
  "roulette_eu", "roulette_fr", "roulette_us", "bigsix", "craps", "sicbo", "chuckaluck",
  // famiglia 2 - carte contro il banco A
  "blackjack", "spanish21", "punto_banco", "mini_baccarat", "trente_quarante", "red_dog", "casino_war",
  // famiglia 3 - carte contro il banco B
  "caribbean_stud", "three_card_poker", "casino_holdem", "ultimate_holdem", "mississippi_stud", "let_it_ride", "pai_gow_poker",
  // famiglia 4 - macchine, lotterie, giochi orientali
  "slot3", "slot5", "slot_jackpot", "vp_jacks", "vp_deuces", "vp_double_bonus", "vp_joker", "keno", "bingo", "pai_gow_tiles", "fan_tan",
];

const qui = dirname(fileURLToPath(import.meta.url));

export async function caricaGiochi() {
  const giochi = {};
  const errori = [];
  for (const id of ELENCO) {
    const f = join(qui, id + ".js");
    if (!existsSync(f)) continue;
    try {
      const g = (await import(pathToFileURL(f).href)).default;
      if (g && g.id === id && typeof g.nuova === "function") giochi[id] = g;
      else errori.push(id + ": non rispetta il contratto");
    } catch (e) {
      errori.push(id + ": " + e.message);
    }
  }
  return { giochi, errori };
}

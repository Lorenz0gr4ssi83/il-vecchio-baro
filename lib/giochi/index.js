// Registro dei giochi contro il banco (funziona in Node e nel browser: import diretti, niente accesso al disco).
import roulette_eu from "./roulette_eu.js";
import roulette_fr from "./roulette_fr.js";
import roulette_us from "./roulette_us.js";
import bigsix from "./bigsix.js";
import craps from "./craps.js";
import sicbo from "./sicbo.js";
import chuckaluck from "./chuckaluck.js";
import blackjack from "./blackjack.js";
import spanish21 from "./spanish21.js";
import punto_banco from "./punto_banco.js";
import mini_baccarat from "./mini_baccarat.js";
import trente_quarante from "./trente_quarante.js";
import red_dog from "./red_dog.js";
import casino_war from "./casino_war.js";
import caribbean_stud from "./caribbean_stud.js";
import three_card_poker from "./three_card_poker.js";
import casino_holdem from "./casino_holdem.js";
import ultimate_holdem from "./ultimate_holdem.js";
import mississippi_stud from "./mississippi_stud.js";
import let_it_ride from "./let_it_ride.js";
import pai_gow_poker from "./pai_gow_poker.js";
import slot3 from "./slot3.js";
import slot5 from "./slot5.js";
import slot_jackpot from "./slot_jackpot.js";
import vp_jacks from "./vp_jacks.js";
import vp_deuces from "./vp_deuces.js";
import vp_double_bonus from "./vp_double_bonus.js";
import vp_joker from "./vp_joker.js";
import keno from "./keno.js";
import bingo from "./bingo.js";
import pai_gow_tiles from "./pai_gow_tiles.js";
import fan_tan from "./fan_tan.js";

const TUTTI = {
  roulette_eu, roulette_fr, roulette_us, bigsix, craps, sicbo, chuckaluck,
  blackjack, spanish21, punto_banco, mini_baccarat, trente_quarante, red_dog, casino_war,
  caribbean_stud, three_card_poker, casino_holdem, ultimate_holdem, mississippi_stud, let_it_ride, pai_gow_poker,
  slot3, slot5, slot_jackpot, vp_jacks, vp_deuces, vp_double_bonus, vp_joker, keno, bingo, pai_gow_tiles, fan_tan,
};
export const ELENCO = Object.keys(TUTTI);

export async function caricaGiochi() {
  const giochi = {};
  const errori = [];
  for (const [id, g] of Object.entries(TUTTI)) {
    if (g && g.id === id && typeof g.nuova === "function") giochi[id] = g;
    else errori.push(id + ": non rispetta il contratto");
  }
  return { giochi, errori };
}

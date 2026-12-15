// Registro dei giochi contro il banco (funziona in Node e nel browser: import diretti, niente accesso al disco).
import roulette_eu from "./roulette_eu.js?v=mxp4n2ul";
import roulette_fr from "./roulette_fr.js?v=mxp4n2ul";
import roulette_us from "./roulette_us.js?v=mxp4n2ul";
import bigsix from "./bigsix.js?v=mxp4n2ul";
import craps from "./craps.js?v=mxp4n2ul";
import sicbo from "./sicbo.js?v=mxp4n2ul";
import chuckaluck from "./chuckaluck.js?v=mxp4n2ul";
import blackjack from "./blackjack.js?v=mxp4n2ul";
import spanish21 from "./spanish21.js?v=mxp4n2ul";
import punto_banco from "./punto_banco.js?v=mxp4n2ul";
import mini_baccarat from "./mini_baccarat.js?v=mxp4n2ul";
import trente_quarante from "./trente_quarante.js?v=mxp4n2ul";
import red_dog from "./red_dog.js?v=mxp4n2ul";
import casino_war from "./casino_war.js?v=mxp4n2ul";
import caribbean_stud from "./caribbean_stud.js?v=mxp4n2ul";
import three_card_poker from "./three_card_poker.js?v=mxp4n2ul";
import casino_holdem from "./casino_holdem.js?v=mxp4n2ul";
import ultimate_holdem from "./ultimate_holdem.js?v=mxp4n2ul";
import mississippi_stud from "./mississippi_stud.js?v=mxp4n2ul";
import let_it_ride from "./let_it_ride.js?v=mxp4n2ul";
import pai_gow_poker from "./pai_gow_poker.js?v=mxp4n2ul";
import slot3 from "./slot3.js?v=mxp4n2ul";
import slot5 from "./slot5.js?v=mxp4n2ul";
import slot_jackpot from "./slot_jackpot.js?v=mxp4n2ul";
import vp_jacks from "./vp_jacks.js?v=mxp4n2ul";
import vp_deuces from "./vp_deuces.js?v=mxp4n2ul";
import vp_double_bonus from "./vp_double_bonus.js?v=mxp4n2ul";
import vp_joker from "./vp_joker.js?v=mxp4n2ul";
import keno from "./keno.js?v=mxp4n2ul";
import bingo from "./bingo.js?v=mxp4n2ul";
import pai_gow_tiles from "./pai_gow_tiles.js?v=mxp4n2ul";
import fan_tan from "./fan_tan.js?v=mxp4n2ul";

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

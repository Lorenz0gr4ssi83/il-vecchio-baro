// Video poker Double Bonus 9/7/5, 52 carte, nessuna carta selvaggia: il poker paga di più con assi e carte basse.
// rtpTeorico: ritorno esatto con la strategia ottima di strategia(), calcolato su tutte le 2.598.960 mani servite
// (videopoker_comune.js, rtpEsatto); valore di letteratura per il 9/7/5: 99,11%.
import { creaVideoPoker } from "./videopoker_comune.js?v=mxp4n2ul";

const CATEGORIE = [
  { it: "Scala reale", en: "Royal flush", paga: 800 },
  { it: "Poker d'assi", en: "Four aces", paga: 160 },
  { it: "Poker di 2, 3 o 4", en: "Four 2s, 3s or 4s", paga: 80 },
  { it: "Scala colore", en: "Straight flush", paga: 50 },
  { it: "Poker dal 5 al K", en: "Four 5s through Ks", paga: 50 },
  { it: "Full", en: "Full house", paga: 9 },
  { it: "Colore", en: "Flush", paga: 7 },
  { it: "Scala", en: "Straight", paga: 5 },
  { it: "Tris", en: "Three of a kind", paga: 3 },
  { it: "Doppia coppia", en: "Two pair", paga: 1 },
  { it: "Coppia di J o più", en: "Jacks or better", paga: 1 },
];

function categoria(k) {
  if (k.colore && k.reale) return 0;
  if (k.colore && k.scala) return 3;
  if (k.max === 4) return k.rMax === 14 ? 1 : k.rMax <= 4 ? 2 : 4;
  if (k.max === 3 && k.secondo === 2) return 5;
  if (k.colore) return 6;
  if (k.scala) return 7;
  if (k.max === 3) return 8;
  if (k.coppie === 2) return 9;
  if (k.max === 2 && k.altaCoppia >= 11) return 10;
  return -1;
}

export default creaVideoPoker({
  id: "vp_double_bonus",
  nome: { it: "Video poker Double Bonus", en: "Double Bonus video poker" },
  regole: {
    it: "Ricevi 5 carte, scegli quali tenere e cambia le altre una volta sola. Paga in volte la puntata (puntata compresa): coppia di J o più x1, doppia coppia x1, tris x3, scala x5, colore x7, full x9, poker dal 5 al K x50, poker di 2, 3 o 4 x80, poker d'assi x160, scala colore x50, scala reale x800.",
    en: "You get 5 cards, choose which to hold and draw the others once. Pays times the bet (bet included): jacks or better x1, two pair x1, three of a kind x3, straight x5, flush x7, full house x9, four 5s-Ks x50, four 2s-4s x80, four aces x160, straight flush x50, royal flush x800.",
  },
  jolly: 0,
  selvaggia: () => false,
  categorie: CATEGORIE,
  categoria,
  rtpTeorico: 0.991065,
});

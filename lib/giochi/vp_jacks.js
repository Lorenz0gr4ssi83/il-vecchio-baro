// Video poker Jacks or Better 9/6 (full pay), 52 carte, nessuna carta selvaggia.
// rtpTeorico: ritorno esatto con la strategia ottima di strategia(), calcolato su tutte le 2.598.960 mani servite
// (videopoker_comune.js, rtpEsatto); coincide con il valore di letteratura 99,54%.
import { creaVideoPoker } from "./videopoker_comune.js?v=mxp4n2ul";

const CATEGORIE = [
  { it: "Scala reale", en: "Royal flush", paga: 800 },
  { it: "Scala colore", en: "Straight flush", paga: 50 },
  { it: "Poker", en: "Four of a kind", paga: 25 },
  { it: "Full", en: "Full house", paga: 9 },
  { it: "Colore", en: "Flush", paga: 6 },
  { it: "Scala", en: "Straight", paga: 4 },
  { it: "Tris", en: "Three of a kind", paga: 3 },
  { it: "Doppia coppia", en: "Two pair", paga: 2 },
  { it: "Coppia di J o più", en: "Jacks or better", paga: 1 },
];

function categoria(k) {
  if (k.colore && k.reale) return 0;
  if (k.colore && k.scala) return 1;
  if (k.max === 4) return 2;
  if (k.max === 3 && k.secondo === 2) return 3;
  if (k.colore) return 4;
  if (k.scala) return 5;
  if (k.max === 3) return 6;
  if (k.coppie === 2) return 7;
  if (k.max === 2 && k.altaCoppia >= 11) return 8;
  return -1;
}

export default creaVideoPoker({
  id: "vp_jacks",
  nome: { it: "Video poker Jacks or Better", en: "Jacks or Better video poker" },
  regole: {
    it: "Ricevi 5 carte, scegli quali tenere e cambia le altre una volta sola. Paga in volte la puntata (puntata compresa): coppia di J o più x1, doppia coppia x2, tris x3, scala x4, colore x6, full x9, poker x25, scala colore x50, scala reale x800.",
    en: "You get 5 cards, choose which to hold and draw the others once. Pays times the bet (bet included): jacks or better x1, two pair x2, three of a kind x3, straight x4, flush x6, full house x9, four of a kind x25, straight flush x50, royal flush x800.",
  },
  jolly: 0,
  selvaggia: () => false,
  categorie: CATEGORIE,
  categoria,
  rtpTeorico: 0.995439,
});

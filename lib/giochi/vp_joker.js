// Video poker Joker Poker (Kings or Better), 53 carte: il jolly "JK" vale qualunque carta.
// rtpTeorico: ritorno esatto con la strategia ottima di strategia(), calcolato su tutte le 2.869.685 mani servite
// (videopoker_comune.js, rtpEsatto).
import { creaVideoPoker } from "./videopoker_comune.js?v=mxp4ajd0";

const CATEGORIE = [
  { it: "Scala reale naturale", en: "Natural royal flush", paga: 800 },
  { it: "Pokerissimo (cinque uguali)", en: "Five of a kind", paga: 200 },
  { it: "Scala reale con jolly", en: "Wild royal flush", paga: 100 },
  { it: "Scala colore", en: "Straight flush", paga: 50 },
  { it: "Poker", en: "Four of a kind", paga: 20 },
  { it: "Full", en: "Full house", paga: 6 },
  { it: "Colore", en: "Flush", paga: 5 },
  { it: "Scala", en: "Straight", paga: 3 },
  { it: "Tris", en: "Three of a kind", paga: 2 },
  { it: "Doppia coppia", en: "Two pair", paga: 1 },
  { it: "Coppia di K o d'assi", en: "Kings or better", paga: 1 },
];

function categoria(k) {
  if (k.w === 0 && k.colore && k.reale) return 0;
  if (k.max + k.w >= 5) return 1;
  if (k.colore && k.reale) return 2;
  if (k.colore && k.scala) return 3;
  if (k.max + k.w >= 4) return 4;
  if ((k.w === 0 && k.max === 3 && k.secondo === 2) || (k.w === 1 && k.coppie === 2)) return 5;
  if (k.colore) return 6;
  if (k.scala) return 7;
  if (k.max + k.w >= 3) return 8;
  if (k.w === 0 && k.coppie === 2) return 9;
  if (k.w === 0 ? k.max === 2 && k.altaCoppia >= 13 : k.alta >= 13) return 10;
  return -1;
}

export default creaVideoPoker({
  id: "vp_joker",
  nome: { it: "Video poker Joker Poker", en: "Joker Poker video poker" },
  regole: {
    it: "Mazzo di 53 carte con un jolly che vale qualunque carta. Ricevi 5 carte, scegli quali tenere e cambia le altre una volta sola. Paga in volte la puntata (puntata compresa): coppia di K o d'assi x1, doppia coppia x1, tris x2, scala x3, colore x5, full x6, poker x20, scala colore x50, scala reale con jolly x100, cinque uguali x200, scala reale naturale x800.",
    en: "53-card deck with one joker that counts as any card. You get 5 cards, choose which to hold and draw the others once. Pays times the bet (bet included): kings or better x1, two pair x1, three of a kind x2, straight x3, flush x5, full house x6, four of a kind x20, straight flush x50, wild royal flush x100, five of a kind x200, natural royal flush x800.",
  },
  jolly: 1,
  selvaggia: (i) => i === 52,
  categorie: CATEGORIE,
  categoria,
  rtpTeorico: 0.990793,
});

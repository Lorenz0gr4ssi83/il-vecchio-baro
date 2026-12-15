// Video poker Deuces Wild (tabella 25/15/9/4/4/3/2/1), 52 carte: i quattro 2 sono carte selvagge.
// rtpTeorico: ritorno esatto con la strategia ottima di strategia(), calcolato su tutte le 2.598.960 mani servite
// (videopoker_comune.js, rtpEsatto).
import { creaVideoPoker } from "./videopoker_comune.js?v=mxp4n2ul";

const CATEGORIE = [
  { it: "Scala reale naturale", en: "Natural royal flush", paga: 800 },
  { it: "Quattro 2", en: "Four deuces", paga: 200 },
  { it: "Scala reale con 2", en: "Wild royal flush", paga: 25 },
  { it: "Pokerissimo (cinque uguali)", en: "Five of a kind", paga: 15 },
  { it: "Scala colore", en: "Straight flush", paga: 9 },
  { it: "Poker", en: "Four of a kind", paga: 4 },
  { it: "Full", en: "Full house", paga: 4 },
  { it: "Colore", en: "Flush", paga: 3 },
  { it: "Scala", en: "Straight", paga: 2 },
  { it: "Tris", en: "Three of a kind", paga: 1 },
];

function categoria(k) {
  if (k.w === 0 && k.colore && k.reale) return 0;
  if (k.w === 4) return 1;
  if (k.colore && k.reale) return 2;
  if (k.max + k.w >= 5) return 3;
  if (k.colore && k.scala) return 4;
  if (k.max + k.w >= 4) return 5;
  if ((k.w === 0 && k.max === 3 && k.secondo === 2) || (k.w === 1 && k.coppie === 2)) return 6;
  if (k.colore) return 7;
  if (k.scala) return 8;
  if (k.max + k.w >= 3) return 9;
  return -1;
}

export default creaVideoPoker({
  id: "vp_deuces",
  nome: { it: "Video poker Deuces Wild", en: "Deuces Wild video poker" },
  regole: {
    it: "I quattro 2 sono jolly e valgono qualunque carta. Ricevi 5 carte, scegli quali tenere e cambia le altre una volta sola. Paga in volte la puntata (puntata compresa): tris x1, scala x2, colore x3, full x4, poker x4, scala colore x9, cinque uguali x15, scala reale con 2 x25, quattro 2 x200, scala reale naturale x800.",
    en: "The four 2s are wild and count as any card. You get 5 cards, choose which to hold and draw the others once. Pays times the bet (bet included): three of a kind x1, straight x2, flush x3, full house x4, four of a kind x4, straight flush x9, five of a kind x15, wild royal flush x25, four deuces x200, natural royal flush x800.",
  },
  jolly: 0,
  selvaggia: (i) => i >> 2 === 0,
  categorie: CATEGORIE,
  categoria,
  rtpTeorico: 0.989131,
});

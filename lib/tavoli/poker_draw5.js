// Poker a 5 carte coperte con un cambio (five card draw), senza limite (motore comune in poker_comune.js)
import { creaPoker, VALUTA } from "./poker_comune.js?v=mxp4ajd0";
import { rango } from "../carte.js?v=mxp4ajd0";

export default creaPoker({
  id: "poker_draw5",
  nome: { it: "Poker a 5 carte coperte", en: "Five Card Draw" },
  regole: {
    it: "Ognuno riceve 5 carte coperte. Ante (se previsto) e bui obbligatori, poi un giro di puntate; quindi un solo cambio: puoi scartare fino a 3 carte (4 se tieni un asso) e riceverne altrettante, oppure restare servito. Segue il secondo giro di puntate e lo showdown: vince la migliore mano di 5 carte. Senza limite: puoi puntare tutti i tuoi gettoni; con gli all-in si formano piatti secondari, i pareggi si dividono.",
    en: "Everyone gets 5 hidden cards. Ante (if any) and compulsory blinds, then a betting round; then a single draw: discard up to 3 cards (4 if you keep an ace) and get as many new ones, or stand pat. A second betting round and the showdown follow: the best 5-card hand wins. No limit: you may bet all your chips; all-ins create side pots and ties split the pot.",
  },
  carte: 5, tipo: "draw", limite: "no", forzate: "bui", valuta: VALUTA.draw5,
  maxScarto: (carte) => (carte.some((c) => rango(c) === 14) ? 4 : 3),
});
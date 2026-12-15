// Texas Hold'em senza limite tra giocatori (motore comune in poker_comune.js)
import { creaPoker, VALUTA } from "./poker_comune.js?v=mxp4ajd0";

export default creaPoker({
  id: "poker_holdem",
  nome: { it: "Texas Hold'em (No Limit)", en: "Texas Hold'em (No Limit)" },
  regole: {
    it: "Ognuno riceve 2 carte coperte; sul tavolo escono 5 carte comuni (flop 3, turn 1, river 1). Si punta prima del flop e dopo ogni carta: buio piccolo e buio grande obbligatori, il bottone del mazziere gira. Senza limite: puoi puntare tutti i tuoi gettoni in ogni momento; il rilancio minimo è pari all'ultimo aumento (almeno il buio grande). Vince la migliore mano di 5 carte tra le 2 tue e le 5 comuni; con gli all-in si formano piatti secondari e i pareggi si dividono (il gettone dispari va al primo dopo il mazziere).",
    en: "Everyone gets 2 hole cards; 5 community cards are dealt (flop 3, turn 1, river 1). Betting happens before the flop and after each street: small and big blinds are compulsory and the dealer button rotates. No limit: you can bet all your chips at any time; the minimum raise equals the last increase (at least the big blind). The best 5-card hand from your 2 cards and the 5 on the board wins; all-ins create side pots and ties split the pot (the odd chip goes to the first player after the button).",
  },
  carte: 2, tipo: "comuni", limite: "no", forzate: "bui", valuta: VALUTA.holdem,
});
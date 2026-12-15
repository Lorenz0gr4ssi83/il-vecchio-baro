// Omaha pot limit tra giocatori (motore comune in poker_comune.js)
import { creaPoker, VALUTA } from "./poker_comune.js?v=mxp4ajd0";

export default creaPoker({
  id: "poker_omaha",
  nome: { it: "Omaha (Pot Limit)", en: "Omaha (Pot Limit)" },
  regole: {
    it: "Come il Texas Hold'em ma ognuno riceve 4 carte coperte e deve usare esattamente 2 delle sue carte e 3 delle 5 comuni. Bui obbligatori e bottone che gira. Limite del piatto: il rilancio massimo porta la tua puntata a quanto c'è nel piatto dopo aver chiamato. Con gli all-in si formano piatti secondari; i pareggi si dividono (il gettone dispari va al primo dopo il mazziere).",
    en: "Like Texas Hold'em but everyone gets 4 hole cards and must use exactly 2 of them plus 3 of the 5 community cards. Compulsory blinds and a rotating button. Pot limit: the largest raise is the size of the pot after your call. All-ins create side pots; ties split the pot (the odd chip goes to the first player after the button).",
  },
  carte: 4, tipo: "comuni", limite: "pot", forzate: "bui", valuta: VALUTA.omaha,
});
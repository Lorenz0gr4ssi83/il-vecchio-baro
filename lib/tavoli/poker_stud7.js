// Stud a 7 carte senza limite, con ante e bring-in (motore comune in poker_comune.js)
import { creaPoker, VALUTA } from "./poker_comune.js?v=mxp4n2ul";

export default creaPoker({
  id: "poker_stud7",
  nome: { it: "Stud a 7 carte", en: "Seven Card Stud" },
  regole: {
    it: "Niente carte comuni: ognuno riceve 2 carte coperte e 1 scoperta (terza), poi una scoperta alla quarta, quinta e sesta e l'ultima coperta alla settima. Tutti mettono l'ante; chi ha la carta scoperta più bassa apre con il bring-in (pari al buio piccolo; a parità di valore conta il seme: fiori, quadri, cuori, picche). Dalla quarta carta parla per primo chi mostra le carte scoperte migliori. Senza limite: la puntata minima è il buio grande. Vince la migliore mano di 5 delle 7 carte; con 8 giocatori, se il mazzo finisce, la settima è una carta comune scoperta. Piatti secondari con gli all-in, pareggi divisi.",
    en: "No community cards: everyone gets 2 down cards and 1 up card (third street), then one up card on fourth, fifth and sixth street and the last one face down on seventh. Everyone antes; the lowest upcard opens with the bring-in (equal to the small blind; ties broken by suit: clubs, diamonds, hearts, spades). From fourth street the best showing hand acts first. No limit: the minimum bet is the big blind. The best 5-card hand out of 7 wins; with 8 players, if the deck runs out, the seventh card is a shared face-up card. Side pots with all-ins, ties split.",
  },
  carte: 7, tipo: "stud", limite: "no", forzate: "bringin", valuta: VALUTA.stud7,
});
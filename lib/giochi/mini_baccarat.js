// Mini Baccarat: come il Punto Banco ma con 6 mazzi, limiti più bassi e le scommesse sulle coppie.
import { creaBaccarat } from "./punto_banco.js?v=mxp4n2ul";

const T = (it, en) => ({ it, en });

export default creaBaccarat({
  id: "mini_baccarat",
  nome: T("Mini Baccarat", "Mini Baccarat"),
  regole: T(
    "Baccarat veloce a tavolo piccolo, 6 mazzi, puntata massima 100. Punta su Giocatore, Banco o Pareggio: vince la mano più vicina a 9 (figure e dieci 0, asso 1); le terze carte seguono la tabella fissa. Giocatore 1:1, Banco 1:1 meno il 5% di commissione (arrotondato per difetto), Pareggio 8:1 (col pareggio Giocatore e Banco sono restituiti). Coppia del Giocatore o del Banco (prime due carte dello stesso valore) paga 11:1.",
    "Fast small-table baccarat, 6 decks, maximum bet 100. Bet on Player, Banker or Tie: the hand closest to 9 wins (tens and faces 0, ace 1); third cards follow the fixed tableau. Player 1:1, Banker 1:1 minus 5% commission (rounded down), Tie 8:1 (on a tie Player and Banker bets are returned). Player pair or Banker pair (first two cards of the same rank) pays 11:1."
  ),
  mazzi: 6,
  max: 100,
  coppie: true,
  rtpTeorico: 0.9876, // puntata sul Giocatore, 6 mazzi (letteratura: vantaggio del banco 1,24%)
});

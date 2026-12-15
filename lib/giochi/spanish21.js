// Spanish 21: 6 mazzi spagnoli (senza i dieci), il 21 del giocatore vince sempre, bonus sui 21 speciali.
// Usa il motore del blackjack (creaBlackjack in blackjack.js).
import { creaBlackjack, valoreCarta } from "./blackjack.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });

// Strategia base Spanish 21 (banco fermo su 17), semplificata: tiene conto del numero di carte in mano.
function strategiaSpagnola(info) {
  const { totale: t, morbido, coppia, mie, azioni: az } = info;
  const b = valoreCarta(info.cartaBanco);
  const n = mie.length;
  const puo = (x) => az.includes(x);
  const raddoppiaO = (altrimenti, maxCarte = 2) => (puo("raddoppio") && n <= maxCarte ? "raddoppio" : altrimenti);
  if (coppia && puo("divido")) {
    const v = valoreCarta(mie[0]);
    if (v === 11 || v === 8) return "divido";
    if (v === 9 && (b >= 3 && b <= 6 || b === 8 || b === 9)) return "divido";
    if (v === 7 && b <= 7) return "divido";
    if (v === 6 && b >= 4 && b <= 6) return "divido";
    if ((v === 2 || v === 3) && b >= 3 && b <= 7) return "divido";
  }
  if (puo("resa") && !morbido && !coppia && b === 11 && (t === 16 || t === 17)) return "resa";
  if (morbido) {
    if (t >= 19) return "sto";
    if (t === 18) return b >= 4 && b <= 6 ? raddoppiaO(n >= 4 ? "carta" : "sto") : b <= 8 ? "sto" : "carta";
    if (t === 17 || t === 16) return b >= 4 && b <= 6 ? raddoppiaO("carta") : "carta";
    if (t === 15) return b >= 5 && b <= 6 ? raddoppiaO("carta") : "carta";
    if (t === 13 || t === 14) return b === 6 ? raddoppiaO("carta") : "carta";
    return "carta";
  }
  if (t >= 17) return "sto";
  if (t === 16) return b <= 6 && n <= 4 ? "sto" : "carta";
  if (t === 15) return (n <= 3 && b <= 6) || (n === 4 && b >= 4 && b <= 6) ? "sto" : "carta";
  if (t === 14) return (n <= 3 && b >= 4 && b <= 6) || (n === 4 && b === 6) ? "sto" : "carta";
  if (t === 13) return n <= 3 && b >= 5 && b <= 6 ? "sto" : "carta";
  if (t === 12) return "carta";
  if (t === 11) return b <= 8 ? raddoppiaO("carta", 3) : "carta";
  if (t === 10) return b <= 7 ? raddoppiaO("carta", 3) : "carta";
  if (t === 9) return b === 6 ? raddoppiaO("carta") : "carta";
  return "carta";
}

export default creaBlackjack({
  id: "spanish21",
  nome: T("Spanish 21", "Spanish 21"),
  regole: T(
    "Blackjack con 6 mazzi spagnoli: sono tolti i dieci (restano J, Q, K). Il banco sta su 17 anche morbido e controlla subito il blackjack. Il tuo blackjack paga 3:2 e batte anche quello del banco; il tuo 21 vince sempre. Bonus sul 21 non raddoppiato: 5 carte 3:2, 6 carte 2:1, 7 o più 3:1; 6-7-8 o 7-7-7 misti 3:2, dello stesso seme 2:1, di picche 3:1. Puoi raddoppiare con qualunque numero di carte, dividere fino a 4 mani (assi divisi: una carta sola) e arrenderti sulle prime 2 carte riprendendo metà puntata. Le vincite con decimali sono arrotondate per difetto.",
    "Blackjack with 6 Spanish decks: the tens are removed (J, Q, K stay). The dealer stands on all 17s and checks for blackjack at once. Your blackjack pays 3:2 and beats the dealer's blackjack too; your 21 always wins. Bonus on a non-doubled 21: 5 cards 3:2, 6 cards 2:1, 7 or more 3:1; 6-7-8 or 7-7-7 mixed suits 3:2, same suit 2:1, spades 3:1. You may double on any number of cards, split up to 4 hands (split aces get one card only) and surrender on your first 2 cards getting half your bet back. Winnings with decimals are rounded down."
  ),
  mazzi: 6,
  senza: ["T"],
  spagnolo: true,
  strategiaBase: strategiaSpagnola,
  // calcolato con 4 milioni di mani usando strategia(), sul totale puntato (raddoppi e split compresi)
  rtpTeorico: 0.99,
});

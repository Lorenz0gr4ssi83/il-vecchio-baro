// Three Card Poker - famiglia 3 (carte contro il banco, giochi tipo poker)
// Un mazzo da 52 carte, 3 carte al giocatore e 3 al banco. Ante/Gioca più la puntata facoltativa Pair Plus.
import { mazzoMescolato, rango, seme } from "../carte.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });
// categorie della mano di 3 carte (la scala batte il colore)
const NOMI3 = {
  it: ["Carta alta", "Coppia", "Colore", "Scala", "Tris", "Scala colore"],
  en: ["High card", "Pair", "Flush", "Straight", "Three of a kind", "Straight flush"],
};
const PAIR_PLUS = [0, 1, 4, 6, 30, 40];   // per categoria
const BONUS_ANTE = [0, 0, 0, 1, 4, 5];    // scala 1, tris 4, scala colore 5

function leggiPuntate(g, puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata: serve l'ante");
  const m = {};
  for (const p of puntate) {
    const s = g.scommesse.find((x) => x.id === p?.tipo);
    if (!s) throw new Error(`Puntata sconosciuta: ${p?.tipo}`);
    if (m[s.id] !== undefined) throw new Error(`Puntata ripetuta: ${s.id}`);
    if (!Number.isInteger(p.importo) || p.importo < g.min || p.importo > g.max)
      throw new Error(`Importo di "${s.id}" non valido: serve un intero tra ${g.min} e ${g.max}`);
    m[s.id] = p.importo;
  }
  for (const s of g.scommesse) if (s.obbligatoria && m[s.id] === undefined) throw new Error(`Manca la puntata obbligatoria "${s.id}"`);
  return m;
}

// valutazione di 3 carte (la libreria comune valuta solo mani da 5)
export function valuta3(carte) {
  const r = carte.map(rango).sort((a, b) => b - a);
  const colore = carte.every((c) => seme(c) === seme(carte[0]));
  let scala = 0;
  if (r[0] !== r[1] && r[1] !== r[2]) {
    if (r[0] - r[2] === 2) scala = r[0];
    else if (r[0] === 14 && r[1] === 3 && r[2] === 2) scala = 3; // A-2-3, la scala più bassa
  }
  let cat, ks;
  if (scala && colore) { cat = 5; ks = [scala]; }
  else if (r[0] === r[2]) { cat = 4; ks = [r[0]]; }
  else if (scala) { cat = 3; ks = [scala]; }
  else if (colore) { cat = 2; ks = r; }
  else if (r[0] === r[1] || r[1] === r[2]) { cat = 1; ks = [r[1], r[0] === r[1] ? r[2] : r[0]]; }
  else { cat = 0; ks = r; }
  const punteggio = ks.reduce((acc, k) => acc * 15 + k, cat) * 15 ** (3 - ks.length);
  return { categoria: cat, punteggio, nome: T(NOMI3.it[cat], NOMI3.en[cat]) };
}

function aggiorna(s) {
  s.coperte = s.finito ? [] : [...s.banco];
  return s;
}

const gioco = {
  id: "three_card_poker",
  famiglia: "carte_banco",
  nome: T("Poker a tre carte", "Three Card Poker"),
  regole: T(
    "Punti l'ante (e se vuoi il Pair Plus) e ricevi 3 carte, come il banco. Puoi lasciare (perdi l'ante) o giocare puntando ancora quanto l'ante. " +
      "Il banco si qualifica con donna alta o meglio: se non si qualifica l'ante vince 1 a 1 e la giocata torna indietro; se si qualifica, chi ha la mano migliore vince ante e giocata 1 a 1 (parità: tutto torna). " +
      "Se giochi, il bonus ante paga sempre: scala 1, tris 4, scala colore 5. Ordine delle mani: scala colore, tris, scala, colore, coppia, carta alta. " +
      "Il Pair Plus paga anche se lasci: coppia 1, colore 4, scala 6, tris 30, scala colore 40.",
    "Place the ante (and the Pair Plus if you like) and get 3 cards, as does the dealer. You may fold (losing the ante) or play by betting the ante again. " +
      "The dealer qualifies with queen high or better: if not, the ante wins 1 to 1 and the play bet is returned; if so, the better hand wins ante and play 1 to 1 (tie: all returned). " +
      "If you play, the ante bonus always pays: straight 1, three of a kind 4, straight flush 5. Hand order: straight flush, three of a kind, straight, flush, pair, high card. " +
      "Pair Plus pays even if you fold: pair 1, flush 4, straight 6, three of a kind 30, straight flush 40."
  ),
  min: 1,
  max: 500,
  scommesse: [
    { id: "ante", nome: T("Ante", "Ante"), obbligatoria: true },
    { id: "pairplus", nome: T("Pair Plus", "Pair Plus") },
  ],

  nuova(rng, puntate) {
    const m = leggiPuntate(gioco, puntate);
    const mazzo = mazzoMescolato(rng, 1);
    const s = {
      ante: m.ante, pairplus: m.pairplus || 0, giocata: 0,
      giocatore: mazzo.splice(0, 3), banco: mazzo.splice(0, 3), mazzo,
      finito: false, puntato: m.ante + (m.pairplus || 0), restituito: 0, dettaglio: null,
      messaggio: T(`Giochi (altri ${m.ante}) o lasci?`, `Play (${m.ante} more) or fold?`),
    };
    return aggiorna(s);
  },

  azioni(s) {
    if (s.finito) return [];
    return [
      { id: "gioca", nome: T("Gioca", "Play"), costo: s.ante },
      { id: "lascia", nome: T("Lascia", "Fold"), costo: 0 },
    ];
  },

  agisci(stato, idAzione) {
    if (stato.finito) throw new Error("La partita è già finita");
    if (idAzione !== "gioca" && idAzione !== "lascia") throw new Error(`Azione non ammessa: ${idAzione}`);
    const s = structuredClone(stato);
    const a = s.ante;
    const vg = valuta3(s.giocatore), vb = valuta3(s.banco);
    let ret = 0;
    const it = [], en = [];
    if (idAzione === "lascia") {
      it.push(`Hai lasciato: perdi l'ante di ${a}.`); en.push(`You folded: you lose the ${a} ante.`);
    } else {
      s.giocata = a;
      s.puntato += a;
      const qualifica = vb.categoria >= 1 || vb.punteggio >= 12 * 15 ** 2;
      if (!qualifica) {
        ret += 3 * a;
        it.push(`Il banco non si qualifica: l'ante vince ${a}, la giocata torna.`); en.push(`The dealer does not qualify: the ante wins ${a}, the play bet is returned.`);
      } else if (vg.punteggio > vb.punteggio) {
        ret += 4 * a;
        it.push(`Vinci con ${vg.nome.it} contro ${vb.nome.it}.`); en.push(`You win with ${vg.nome.en} against ${vb.nome.en}.`);
      } else if (vg.punteggio === vb.punteggio) {
        ret += 2 * a;
        it.push("Parità: ante e giocata tornano."); en.push("Tie: ante and play are returned.");
      } else {
        it.push(`Il banco vince con ${vb.nome.it}.`); en.push(`The dealer wins with ${vb.nome.en}.`);
      }
      const b = BONUS_ANTE[vg.categoria];
      if (b) { ret += a * b; it.push(`Bonus ante ${b} a 1.`); en.push(`Ante bonus ${b} to 1.`); }
    }
    if (s.pairplus) {
      const k = PAIR_PLUS[vg.categoria];
      if (k) { ret += s.pairplus * (1 + k); it.push(`Pair Plus vince ${k} a 1.`); en.push(`Pair Plus wins ${k} to 1.`); }
      else { it.push("Pair Plus perso."); en.push("Pair Plus lost."); }
    }
    s.restituito = ret;
    s.dettaglio = T(it.join(" "), en.join(" "));
    s.finito = true;
    s.messaggio = s.dettaglio;
    return aggiorna(s);
  },

  vista(s) {
    const banco = { tipo: "carte", titolo: T("Banco", "Dealer"), carte: s.finito ? [...s.banco] : ["??", "??", "??"] };
    if (s.finito) banco.nota = valuta3(s.banco).nome;
    return {
      zone: [
        banco,
        { tipo: "carte", titolo: T("Le tue carte", "Your cards"), carte: [...s.giocatore], nota: valuta3(s.giocatore).nome },
        { tipo: "testo", testo: T(`Ante: ${s.ante} - Gioca: ${s.giocata} - Pair Plus: ${s.pairplus}`, `Ante: ${s.ante} - Play: ${s.giocata} - Pair Plus: ${s.pairplus}`) },
      ],
      messaggio: s.messaggio,
    };
  },

  esito(s) {
    if (!s.finito) throw new Error("La partita non è finita");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: s.dettaglio };
  },

  // strategia classica: gioca con donna-6-4 o meglio
  strategia(s) {
    if (s.finito) return null;
    const v = valuta3(s.giocatore);
    if (v.categoria >= 1) return "gioca";
    const r = s.giocatore.map(rango).sort((a, b) => b - a);
    const soglia = [12, 6, 4];
    for (let i = 0; i < 3; i++) {
      if (r[i] > soglia[i]) return "gioca";
      if (r[i] < soglia[i]) return "lascia";
    }
    return "gioca";
  },

  // letteratura (ante/gioca, D-6-4): vantaggio 3,37% dell'ante, 2,01% del puntato totale -> 97,99%
  rtpTeorico: 0.9799,
  puntateProva: [[{ tipo: "ante", importo: 10 }]],
};

export default gioco;

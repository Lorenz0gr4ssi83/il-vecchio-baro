// Caribbean Stud Poker - famiglia 3 (carte contro il banco, giochi tipo poker)
// Un mazzo da 52 carte, 5 carte al giocatore e 5 al banco (una scoperta). Lascia o rilancia 2 volte l'ante.
import { mazzoMescolato, rango } from "../carte.js?v=mxp4ajd0";
import { valuta5 } from "../valutatore.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });
// pagamento del rilancio per categoria (0 carta alta ... 9 scala reale)
const PAGA = [1, 1, 2, 3, 4, 5, 7, 20, 50, 100];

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

// il banco si qualifica con asso-re o meglio
function siQualifica(v, carte) {
  if (v.categoria >= 1) return true;
  const r = carte.map(rango);
  return r.includes(14) && r.includes(13);
}

// carte distribuite ma non ancora visibili al giocatore
function aggiorna(s) {
  s.coperte = s.finito ? [] : s.banco.slice(1);
  return s;
}

const gioco = {
  id: "caribbean_stud",
  famiglia: "carte_banco",
  nome: T("Caribbean Stud Poker", "Caribbean Stud Poker"),
  regole: T(
    "Punti l'ante e ricevi 5 carte; il banco ne riceve 5 e ne mostra una sola. Puoi lasciare (perdi l'ante) oppure rilanciare il doppio dell'ante. " +
      "Il banco si qualifica con asso-re o meglio: se non si qualifica l'ante vince 1 a 1 e il rilancio torna indietro. " +
      "Se si qualifica e la tua mano è migliore, l'ante vince 1 a 1 e il rilancio paga: carta alta o coppia 1, doppia coppia 2, tris 3, scala 4, colore 5, full 7, poker 20, scala colore 50, scala reale 100. " +
      "Se il banco è migliore perdi ante e rilancio; in parità tutto torna indietro.",
    "Place the ante and get 5 cards; the dealer gets 5 and shows only one. You may fold (losing the ante) or raise twice the ante. " +
      "The dealer qualifies with ace-king or better: if not, the ante wins 1 to 1 and the raise is returned. " +
      "If the dealer qualifies and your hand is better, the ante wins 1 to 1 and the raise pays: high card or pair 1, two pair 2, three of a kind 3, straight 4, flush 5, full house 7, four of a kind 20, straight flush 50, royal flush 100. " +
      "If the dealer is better you lose ante and raise; on a tie everything is returned."
  ),
  min: 1,
  max: 250,
  scommesse: [{ id: "ante", nome: T("Ante", "Ante"), obbligatoria: true }],

  nuova(rng, puntate) {
    const m = leggiPuntate(gioco, puntate);
    const mazzo = mazzoMescolato(rng, 1);
    const s = {
      ante: m.ante, rilancio: 0,
      giocatore: mazzo.splice(0, 5), banco: mazzo.splice(0, 5), mazzo,
      finito: false, puntato: m.ante, restituito: 0, dettaglio: null,
      messaggio: T(`Rilanci ${2 * m.ante} (il doppio dell'ante) o lasci?`, `Raise ${2 * m.ante} (twice the ante) or fold?`),
    };
    return aggiorna(s);
  },

  azioni(s) {
    if (s.finito) return [];
    return [
      { id: "rilancio", nome: T("Rilancia", "Raise"), costo: 2 * s.ante },
      { id: "lascia", nome: T("Lascia", "Fold"), costo: 0 },
    ];
  },

  agisci(stato, idAzione) {
    if (stato.finito) throw new Error("La partita è già finita");
    if (idAzione !== "rilancio" && idAzione !== "lascia") throw new Error(`Azione non ammessa: ${idAzione}`);
    const s = structuredClone(stato);
    const a = s.ante;
    const vg = valuta5(s.giocatore), vb = valuta5(s.banco);
    if (idAzione === "lascia") {
      s.restituito = 0;
      s.dettaglio = T(`Hai lasciato: perdi l'ante di ${a}.`, `You folded: you lose the ${a} ante.`);
    } else {
      s.rilancio = 2 * a;
      s.puntato += 2 * a;
      if (!siQualifica(vb, s.banco)) {
        s.restituito = 4 * a;
        s.dettaglio = T(`Il banco non si qualifica (${vb.nome.it}): l'ante vince ${a}, il rilancio torna indietro.`,
          `The dealer does not qualify (${vb.nome.en}): the ante wins ${a}, the raise is returned.`);
      } else if (vg.punteggio > vb.punteggio) {
        const k = PAGA[vg.categoria];
        s.restituito = 2 * a + 2 * a * (1 + k);
        s.dettaglio = T(`Vinci con ${vg.nome.it} contro ${vb.nome.it}: ante 1 a 1, rilancio ${k} a 1.`,
          `You win with ${vg.nome.en} against ${vb.nome.en}: ante 1 to 1, raise ${k} to 1.`);
      } else if (vg.punteggio === vb.punteggio) {
        s.restituito = 3 * a;
        s.dettaglio = T(`Parità (${vg.nome.it}): ante e rilancio tornano indietro.`, `Tie (${vg.nome.en}): ante and raise are returned.`);
      } else {
        s.restituito = 0;
        s.dettaglio = T(`Il banco vince con ${vb.nome.it} contro ${vg.nome.it}.`, `The dealer wins with ${vb.nome.en} against ${vg.nome.en}.`);
      }
    }
    s.finito = true;
    s.messaggio = s.dettaglio;
    return aggiorna(s);
  },

  vista(s) {
    const vg = valuta5(s.giocatore);
    const banco = { tipo: "carte", titolo: T("Banco", "Dealer"), carte: s.finito ? [...s.banco] : [s.banco[0], "??", "??", "??", "??"] };
    if (s.finito) banco.nota = valuta5(s.banco).nome;
    return {
      zone: [
        banco,
        { tipo: "carte", titolo: T("Le tue carte", "Your cards"), carte: [...s.giocatore], nota: vg.nome },
        { tipo: "testo", testo: T(`Ante: ${s.ante} - Rilancio: ${s.rilancio}`, `Ante: ${s.ante} - Raise: ${s.rilancio}`) },
      ],
      messaggio: s.messaggio,
    };
  },

  esito(s) {
    if (!s.finito) throw new Error("La partita non è finita");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: s.dettaglio };
  },

  // strategia semplice: rilancia con coppia o meglio; con asso-re solo se la carta del banco
  // è appaiata a una delle tue, o se il banco mostra A/K e hai Q o J, o se hai A-K-Q-J
  strategia(s) {
    if (s.finito) return null;
    if (valuta5(s.giocatore).categoria >= 1) return "rilancio";
    const r = s.giocatore.map(rango);
    if (!(r.includes(14) && r.includes(13))) return "lascia";
    const su = rango(s.banco[0]);
    if (r.includes(su)) return "rilancio";
    if ((su === 14 || su === 13) && (r.includes(12) || r.includes(11))) return "rilancio";
    if (r.includes(12) && r.includes(11)) return "rilancio";
    return "lascia";
  },

  // letteratura: vantaggio del banco 5,22% dell'ante, 2,56% del puntato totale (97,44%);
  // valore aggiornato con simulazione di 2.000.000 di partite con questa strategia
  rtpTeorico: 0.9744,
  puntateProva: [[{ tipo: "ante", importo: 10 }]],
};

export default gioco;

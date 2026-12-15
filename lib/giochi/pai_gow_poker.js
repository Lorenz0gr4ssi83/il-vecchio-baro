// Pai Gow Poker - famiglia 3 (carte contro il banco, giochi tipo poker)
// 52 carte più un jolly. 7 carte a testa: si dividono in una mano alta di 5 e una bassa di 2 (la alta deve battere la bassa).
// Il jolly vale come asso, oppure completa scala, colore o scala colore.
import { mazzoMescolato, nuovoMazzo, rango } from "../carte.js?v=mxp4n2ul";
import { valuta5, combinazioni } from "../valutatore.js?v=mxp4n2ul";

const T = (it, en) => ({ it, en });
const JK = "JK";
const TUTTE = nuovoMazzo(1);
const CINQUE_ASSI = 10 * 15 ** 5; // sopra la scala reale

function leggiPuntate(g, puntate) {
  if (!Array.isArray(puntate) || puntate.length === 0) throw new Error("Nessuna puntata: serve la puntata");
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

// mano alta di 5 carte, con il jolly (la libreria comune valuta5 non gestisce il jolly)
export function valutaAlta(carte) {
  const j = carte.indexOf(JK);
  if (j < 0) return valuta5(carte);
  const altre = carte.filter((c) => c !== JK);
  if (altre.every((c) => c[0] === "A"))
    return { punteggio: CINQUE_ASSI, categoria: 10, nome: T("Cinque assi", "Five aces"), carte: [...carte] };
  let best = null;
  for (const x of TUTTE) {
    if (altre.includes(x)) continue;
    const v = valuta5([...altre, x]);
    // il jolly è un asso, oppure completa scala / colore / scala colore
    if (x[0] !== "A" && ![4, 5, 8, 9].includes(v.categoria)) continue;
    if (!best || v.punteggio > best.punteggio) best = v;
  }
  return best;
}

// mano bassa di 2 carte: coppia o carta alta (il jolly è un asso)
export function valutaBassa(carte) {
  const r = carte.map((c) => (c === JK ? 14 : rango(c))).sort((a, b) => b - a);
  if (r[0] === r[1]) return { punteggio: 1000 + r[0], coppia: true, ranghi: r, nome: T("Coppia", "Pair") };
  return { punteggio: r[0] * 15 + r[1], coppia: false, ranghi: r, nome: T("Carta alta", "High card") };
}

// la mano alta deve essere migliore (o pari) della bassa
function valida(va, vb) {
  if (va.categoria >= 2) return true;
  const ra = va.carte.map(rango).sort((a, b) => b - a);
  if (va.categoria === 1) {
    if (!vb.coppia) return true;
    return Math.floor(va.punteggio / 15 ** 4) % 15 >= vb.ranghi[0];
  }
  if (vb.coppia) return false;
  return ra[0] > vb.ranghi[0] || (ra[0] === vb.ranghi[0] && ra[1] >= vb.ranghi[1]);
}

// tutte le divisioni valide: { bassa:[i,j], alta, va, vb }
function divisioni(sette) {
  const out = [];
  for (const [i, j] of combinazioni([0, 1, 2, 3, 4, 5, 6], 2)) {
    const bassa = [sette[i], sette[j]];
    const alta = sette.filter((_, k) => k !== i && k !== j);
    const va = valutaAlta(alta), vb = valutaBassa(bassa);
    if (valida(va, vb)) out.push({ i, j, alta, bassa, va, vb });
  }
  return out;
}

// probabilità approssimate di battere una mano tipica del banco (servono solo a scegliere la divisione)
const BASE_A = [0.03, 0.15, 0.55, 0.8, 0.87, 0.91, 0.96, 0.99, 0.995, 0.999, 0.9999];
const PASSO_A = [0.01, 0.022, 0.02, 0.01, 0.005, 0.004, 0.002, 0, 0, 0, 0];
const BASE_B = { 14: 0.5, 13: 0.32, 12: 0.2, 11: 0.12, 10: 0.07, 9: 0.04, 8: 0.02, 7: 0.01 };
function probAlta(v) {
  const top = v.categoria === 10 ? 14 : Math.floor(v.punteggio / 15 ** 4) % 15;
  return Math.min(0.9999, BASE_A[v.categoria] + PASSO_A[v.categoria] * (top - 2));
}
function probBassa(v) {
  const [a, b] = v.ranghi;
  if (v.coppia) return 0.78 + 0.016 * (a - 2);
  return (BASE_B[a] || 0.005) * (0.7 + (0.3 * (b - 2)) / Math.max(1, a - 3));
}

// "maniera della casa": la divisione con il miglior valore atteso approssimato
// (vince tutte e due = +0,95, perde tutte e due = -1, altrimenti pari)
function maniera(sette) {
  let best = null, bestEv = -Infinity;
  for (const d of divisioni(sette)) {
    const ph = probAlta(d.va), pl = probBassa(d.vb);
    const ev = 0.95 * ph * pl - (1 - ph) * (1 - pl) + 1e-9 * (d.va.punteggio / 15 ** 5 + d.vb.punteggio / 1000);
    if (ev > bestEv) { bestEv = ev; best = d; }
  }
  return best;
}

const idDivisione = (d) => `b${d.i}${d.j}`;

function aggiorna(s) {
  s.coperte = s.finito ? [] : [...s.banco];
  return s;
}

const gioco = {
  id: "pai_gow_poker",
  famiglia: "carte_banco",
  nome: T("Pai Gow Poker", "Pai Gow Poker"),
  regole: T(
    "Si gioca con 52 carte e un jolly, che vale come asso oppure completa scala, colore o scala colore. Tu e il banco ricevete 7 carte e le dividete in una mano alta di 5 carte e una bassa di 2; la alta deve essere migliore della bassa (la bassa vale solo coppia o carta alta). " +
      "Il banco divide le sue alla maniera della casa; puoi farlo fare anche a te. Se vinci tutte e due le mani vinci 1 a 1 meno il 5% di commissione (arrotondata per difetto a tuo sfavore: su 10 vinci 9); se ne vinci una sola è pari; se le perdi tutte e due perdi la puntata. " +
      "Le mani uguali (copie) le vince il banco. Cinque assi (quattro assi e jolly) è la mano più alta.",
    "Played with 52 cards plus a joker, which counts as an ace or completes a straight, flush or straight flush. You and the dealer get 7 cards and split them into a 5-card high hand and a 2-card low hand; the high hand must beat the low one (the low hand is only a pair or high card). " +
      "The dealer sets his cards the house way; you may have yours set that way too. If you win both hands you win 1 to 1 minus a 5% commission (wins rounded down: on 10 you win 9); if you win only one it is a push; if you lose both you lose the bet. " +
      "Equal hands (copies) go to the dealer. Five aces (four aces and the joker) is the highest hand."
  ),
  min: 1,
  max: 500,
  scommesse: [{ id: "base", nome: T("Puntata", "Bet"), obbligatoria: true }],

  nuova(rng, puntate) {
    const m = leggiPuntate(gioco, puntate);
    const mazzo = mazzoMescolato(rng, 1, { jolly: 1 });
    const s = {
      puntata: m.base,
      giocatore: mazzo.splice(0, 7), banco: mazzo.splice(0, 7),
      alta: null, bassa: null, bancoAlta: null, bancoBassa: null,
      finito: false, puntato: m.base, restituito: 0, dettaglio: null,
      messaggio: T("Scegli le 2 carte della mano bassa, oppure dividi alla maniera della casa.", "Choose the 2 cards of the low hand, or split the house way."),
    };
    return aggiorna(s);
  },

  azioni(s) {
    if (s.finito) return [];
    return [
      { id: "casa", nome: T("Dividi alla maniera della casa", "Set the house way"), costo: 0 },
      ...divisioni(s.giocatore).map((d) => ({ id: idDivisione(d), nome: T(`Bassa: ${d.bassa.join(" ")}`, `Low: ${d.bassa.join(" ")}`), costo: 0 })),
    ];
  },

  agisci(stato, idAzione) {
    if (stato.finito) throw new Error("La partita è già finita");
    let d;
    if (idAzione === "casa") d = maniera(stato.giocatore);
    else d = divisioni(stato.giocatore).find((x) => idDivisione(x) === idAzione);
    if (!d) throw new Error(`Azione non ammessa: ${idAzione} (la mano alta deve battere la bassa)`);
    const s = structuredClone(stato);
    const b = maniera(s.banco);
    s.alta = d.alta; s.bassa = d.bassa; s.bancoAlta = b.alta; s.bancoBassa = b.bassa;
    const vinceAlta = d.va.punteggio > b.va.punteggio;
    const vinceBassa = d.vb.punteggio > b.vb.punteggio;
    const a = s.puntata;
    const mani = T(`Alta: ${d.va.nome.it} contro ${b.va.nome.it}; bassa: ${d.vb.nome.it} contro ${b.vb.nome.it}.`,
      `High: ${d.va.nome.en} against ${b.va.nome.en}; low: ${d.vb.nome.en} against ${b.vb.nome.en}.`);
    if (vinceAlta && vinceBassa) {
      const v = Math.floor(a * 0.95);
      s.restituito = a + v;
      s.dettaglio = T(`${mani.it} Vinci tutte e due: vinci ${v} (commissione 5%).`, `${mani.en} You win both: you win ${v} (5% commission).`);
    } else if (vinceAlta || vinceBassa) {
      s.restituito = a;
      s.dettaglio = T(`${mani.it} Una a testa: pari, la puntata torna.`, `${mani.en} One each: push, the bet is returned.`);
    } else {
      s.restituito = 0;
      s.dettaglio = T(`${mani.it} Il banco vince tutte e due (le copie vanno al banco): perdi ${a}.`, `${mani.en} The dealer wins both (copies go to the dealer): you lose ${a}.`);
    }
    s.finito = true;
    s.messaggio = s.dettaglio;
    return aggiorna(s);
  },

  vista(s) {
    const zone = [];
    if (s.finito) {
      zone.push({ tipo: "carte", titolo: T("Banco - mano alta", "Dealer - high hand"), carte: [...s.bancoAlta], nota: valutaAlta(s.bancoAlta).nome });
      zone.push({ tipo: "carte", titolo: T("Banco - mano bassa", "Dealer - low hand"), carte: [...s.bancoBassa], nota: valutaBassa(s.bancoBassa).nome });
      zone.push({ tipo: "carte", titolo: T("La tua mano alta", "Your high hand"), carte: [...s.alta], nota: valutaAlta(s.alta).nome });
      zone.push({ tipo: "carte", titolo: T("La tua mano bassa", "Your low hand"), carte: [...s.bassa], nota: valutaBassa(s.bassa).nome });
    } else {
      zone.push({ tipo: "carte", titolo: T("Banco", "Dealer"), carte: s.banco.map(() => "??") });
      zone.push({ tipo: "carte", titolo: T("Le tue 7 carte", "Your 7 cards"), carte: [...s.giocatore] });
    }
    zone.push({ tipo: "testo", testo: T(`Puntata: ${s.puntata}`, `Bet: ${s.puntata}`) });
    return { zone, messaggio: s.messaggio };
  },

  esito(s) {
    if (!s.finito) throw new Error("La partita non è finita");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: s.dettaglio };
  },

  // la stessa maniera della casa usata dal banco
  strategia(s) {
    if (s.finito) return null;
    return idDivisione(maniera(s.giocatore));
  },

  // letteratura: vantaggio del banco circa 2,7% con la maniera della casa (commissione 5%);
  // valore aggiornato con simulazione di queste regole (puntata 20, commissione esatta)
  rtpTeorico: 0.973,
  puntateProva: [[{ tipo: "base", importo: 20 }]],
};

export default gioco;

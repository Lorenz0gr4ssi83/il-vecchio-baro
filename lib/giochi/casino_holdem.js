// Casino Hold'em - famiglia 3 (carte contro il banco, giochi tipo poker)
// Un mazzo da 52 carte. 2 carte al giocatore, flop di 3 carte comuni: chiama (2 volte l'ante) o lascia.
import { mazzoMescolato, rango, seme } from "../carte.js?v=mxp4n2ul";
import { valuta5, migliore } from "../valutatore.js?v=mxp4n2ul";

const T = (it, en) => ({ it, en });
// pagamento dell'ante per categoria: fino alla scala 1, colore 2, full 3, poker 10, scala colore 20, scala reale 100
const PAGA_ANTE = [1, 1, 1, 1, 1, 2, 3, 10, 20, 100];
// bonus AA sulle prime 5 carte (2 proprie + flop): da coppia d'assi a scala 7, colore 20, full 30, poker 40, scala colore 50, reale 100
const PAGA_AA = [0, 7, 7, 7, 7, 20, 30, 40, 50, 100];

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

// rango della coppia in una mano di categoria 1 (dal punteggio del valutatore)
const rangoCoppia = (v) => Math.floor(v.punteggio / 15 ** 4) % 15;

function aggiorna(s) {
  s.coperte = s.finito ? [] : [...s.turnRiver, ...s.banco];
  return s;
}

const gioco = {
  id: "casino_holdem",
  famiglia: "carte_banco",
  nome: T("Casino Hold'em", "Casino Hold'em"),
  regole: T(
    "Punti l'ante e ricevi 2 carte; escono 3 carte comuni (flop). Puoi lasciare (perdi l'ante) o chiamare puntando il doppio dell'ante; poi escono turn e river e il banco mostra le sue 2 carte. " +
      "Vale la migliore mano di 5 tra le 7 carte. Il banco si qualifica con una coppia di 4 o meglio: se non si qualifica l'ante viene pagato secondo la tabella e la chiamata torna indietro. " +
      "Se si qualifica e vinci: chiamata 1 a 1 e ante secondo la tabella (fino alla scala 1, colore 2, full 3, poker 10, scala colore 20, scala reale 100); se perdi perdi tutto, in parità tutto torna. " +
      "Bonus AA facoltativo sulle tue 2 carte più il flop: da coppia d'assi a scala 7, colore 20, full 30, poker 40, scala colore 50, scala reale 100.",
    "Place the ante and get 2 cards; 3 community cards are dealt (flop). You may fold (losing the ante) or call by betting twice the ante; then turn and river are dealt and the dealer shows 2 cards. " +
      "The best 5-card hand out of 7 counts. The dealer qualifies with a pair of fours or better: if not, the ante is paid by the table and the call is returned. " +
      "If the dealer qualifies and you win: call 1 to 1 and ante by the table (up to straight 1, flush 2, full house 3, four of a kind 10, straight flush 20, royal flush 100); if you lose you lose everything, on a tie all is returned. " +
      "Optional AA Bonus on your 2 cards plus the flop: pair of aces up to straight 7, flush 20, full house 30, four of a kind 40, straight flush 50, royal flush 100."
  ),
  min: 1,
  max: 250,
  scommesse: [
    { id: "ante", nome: T("Ante", "Ante"), obbligatoria: true },
    { id: "bonusaa", nome: T("Bonus AA", "AA Bonus") },
  ],

  nuova(rng, puntate) {
    const m = leggiPuntate(gioco, puntate);
    const mazzo = mazzoMescolato(rng, 1);
    const s = {
      ante: m.ante, bonusaa: m.bonusaa || 0, chiamata: 0,
      giocatore: mazzo.splice(0, 2), flop: mazzo.splice(0, 3), turnRiver: mazzo.splice(0, 2), banco: mazzo.splice(0, 2), mazzo,
      finito: false, puntato: m.ante + (m.bonusaa || 0), restituito: 0, dettaglio: null,
      messaggio: T(`Chiami (${2 * m.ante}, il doppio dell'ante) o lasci?`, `Call (${2 * m.ante}, twice the ante) or fold?`),
    };
    return aggiorna(s);
  },

  azioni(s) {
    if (s.finito) return [];
    return [
      { id: "chiama", nome: T("Chiama", "Call"), costo: 2 * s.ante },
      { id: "lascia", nome: T("Lascia", "Fold"), costo: 0 },
    ];
  },

  agisci(stato, idAzione) {
    if (stato.finito) throw new Error("La partita è già finita");
    if (idAzione !== "chiama" && idAzione !== "lascia") throw new Error(`Azione non ammessa: ${idAzione}`);
    const s = structuredClone(stato);
    const a = s.ante;
    const tavolo = [...s.flop, ...s.turnRiver];
    let ret = 0;
    const it = [], en = [];
    if (idAzione === "lascia") {
      it.push(`Hai lasciato: perdi l'ante di ${a}.`); en.push(`You folded: you lose the ${a} ante.`);
    } else {
      s.chiamata = 2 * a;
      s.puntato += 2 * a;
      const vg = migliore([...s.giocatore, ...tavolo]), vb = migliore([...s.banco, ...tavolo]);
      const k = PAGA_ANTE[vg.categoria];
      const qualifica = vb.categoria >= 2 || (vb.categoria === 1 && rangoCoppia(vb) >= 4);
      if (!qualifica) {
        ret += a * (1 + k) + 2 * a;
        it.push(`Il banco non si qualifica (${vb.nome.it}): l'ante vince ${k} a 1, la chiamata torna.`);
        en.push(`The dealer does not qualify (${vb.nome.en}): the ante wins ${k} to 1, the call is returned.`);
      } else if (vg.punteggio > vb.punteggio) {
        ret += a * (1 + k) + 4 * a;
        it.push(`Vinci con ${vg.nome.it} contro ${vb.nome.it}: ante ${k} a 1, chiamata 1 a 1.`);
        en.push(`You win with ${vg.nome.en} against ${vb.nome.en}: ante ${k} to 1, call 1 to 1.`);
      } else if (vg.punteggio === vb.punteggio) {
        ret += 3 * a;
        it.push(`Parità (${vg.nome.it}): ante e chiamata tornano.`); en.push(`Tie (${vg.nome.en}): ante and call are returned.`);
      } else {
        it.push(`Il banco vince con ${vb.nome.it} contro ${vg.nome.it}.`); en.push(`The dealer wins with ${vb.nome.en} against ${vg.nome.en}.`);
      }
    }
    if (s.bonusaa) {
      const v5 = valuta5([...s.giocatore, ...s.flop]);
      const k = v5.categoria === 1 && rangoCoppia(v5) !== 14 ? 0 : PAGA_AA[v5.categoria];
      if (k) { ret += s.bonusaa * (1 + k); it.push(`Bonus AA vince ${k} a 1.`); en.push(`AA Bonus wins ${k} to 1.`); }
      else { it.push("Bonus AA perso."); en.push("AA Bonus lost."); }
    }
    s.restituito = ret;
    s.dettaglio = T(it.join(" "), en.join(" "));
    s.finito = true;
    s.messaggio = s.dettaglio;
    return aggiorna(s);
  },

  vista(s) {
    const tavolo = s.finito ? [...s.flop, ...s.turnRiver] : [...s.flop, "??", "??"];
    const banco = { tipo: "carte", titolo: T("Banco", "Dealer"), carte: s.finito ? [...s.banco] : ["??", "??"] };
    const vg = s.finito ? migliore([...s.giocatore, ...tavolo]) : valuta5([...s.giocatore, ...s.flop]);
    if (s.finito) banco.nota = migliore([...s.banco, ...tavolo]).nome;
    return {
      zone: [
        banco,
        { tipo: "carte", titolo: T("Carte comuni", "Community cards"), carte: tavolo },
        { tipo: "carte", titolo: T("Le tue carte", "Your cards"), carte: [...s.giocatore], nota: vg.nome },
        { tipo: "testo", testo: T(`Ante: ${s.ante} - Chiamata: ${s.chiamata} - Bonus AA: ${s.bonusaa}`, `Ante: ${s.ante} - Call: ${s.chiamata} - AA Bonus: ${s.bonusaa}`) },
      ],
      messaggio: s.messaggio,
    };
  },

  esito(s) {
    if (!s.finito) throw new Error("La partita non è finita");
    return { puntato: s.puntato, restituito: s.restituito, dettaglio: s.dettaglio };
  },

  // strategia semplice vicina all'ottima (si lascia circa una mano su cinque, come nella strategia ottima):
  // chiama con coppia o meglio che usa una tua carta, progetto di colore, 4 carte di scala (anche interna, asso basso compreso),
  // oppure se hai una carta dal fante in su o una carta più alta di tutto il flop; altrimenti lascia.
  // (Correzione di Benjy: la versione precedente lasciava il 35% delle mani e rendeva il 97,0%.)
  strategia(s) {
    if (s.finito) return null;
    const mie = s.giocatore.map(rango);
    const flop = s.flop.map(rango);
    const v = valuta5([...s.giocatore, ...s.flop]);
    if (v.categoria >= 2) return "chiama";
    if (mie[0] === mie[1] || mie.some((r) => flop.includes(r))) return "chiama";
    const cinque = [...s.giocatore, ...s.flop];
    const semi = {};
    for (const c of cinque) semi[seme(c)] = (semi[seme(c)] || 0) + 1;
    if (Object.values(semi).some((n) => n >= 4)) return "chiama";
    const rs = new Set(cinque.map(rango).flatMap((r) => (r === 14 ? [1, 14] : [r])));
    for (let r = 1; r <= 10; r++) {
      let n = 0;
      for (let k = 0; k < 5; k++) if (rs.has(r + k)) n++;
      if (n >= 4) return "chiama";
    }
    const alta = Math.max(...mie);
    if (alta >= 11 || alta > Math.max(...flop)) return "chiama";
    return "lascia";
  },

  // Fonte: Wizard of Odds, "Casino Hold'em": vantaggio del banco 2,16% dell'ante con strategia ottima,
  // cioè circa 0,84% del puntato totale (ante + chiamate) -> ritorno 99,16%.
  // Con questa strategia semplice, 200.000 partite simulate: ritorno 99,20%, mani lasciate 19,5%, -2,08% dell'ante.
  rtpTeorico: 0.9916,
  puntateProva: [[{ tipo: "ante", importo: 10 }]],
};

export default gioco;

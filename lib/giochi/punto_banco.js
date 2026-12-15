// Punto Banco: baccarat del casinò con 8 mazzi, regole di pesca fisse, commissione 5% sul banco.
// Esporta anche creaBaccarat(cfg), usato dal Mini Baccarat (mini_baccarat.js).
import { nuovoMazzo, puntiBaccarat } from "../carte.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });

// cfg: { id, nome, regole, mazzi, max, coppie (scommesse sulle coppie 11:1), rtpTeorico }
export function creaBaccarat(cfg) {
  const { id, nome, regole, mazzi = 8, max = 500, coppie = false, rtpTeorico } = cfg;
  const COMPLETO = nuovoMazzo(mazzi);

  const scommesse = [
    { id: "giocatore", nome: T("Giocatore (Punto)", "Player (Punto)") },
    { id: "banco", nome: T("Banco", "Banker") },
    { id: "pareggio", nome: T("Pareggio", "Tie") },
  ];
  if (coppie) scommesse.push(
    { id: "coppia_giocatore", nome: T("Coppia del Giocatore", "Player pair") },
    { id: "coppia_banco", nome: T("Coppia del Banco", "Banker pair") },
  );

  function controlla(puntate) {
    if (!Array.isArray(puntate) || !puntate.length) throw new Error("Serve almeno una puntata");
    const visti = new Set();
    for (const p of puntate) {
      if (!p || !scommesse.some((s) => s.id === p.tipo)) throw new Error(`Puntata sconosciuta: ${p && p.tipo}`);
      if (visti.has(p.tipo)) throw new Error(`Puntata ripetuta: ${p.tipo}`);
      visti.add(p.tipo);
      if (!Number.isInteger(p.importo) || p.importo < 1 || p.importo > max)
        throw new Error(`La puntata deve essere un intero tra 1 e ${max}`);
    }
  }

  function nuova(rng, puntate) {
    controlla(puntate);
    // pesca senza rimettere da un sabot appena mescolato (Fisher-Yates parziale)
    const m = COMPLETO.slice();
    let i = 0;
    const pesca = () => { const j = i + rng.int(m.length - i); [m[i], m[j]] = [m[j], m[i]]; return m[i++]; };
    const g = [pesca()], b = [pesca()];
    g.push(pesca()); b.push(pesca());
    const pg0 = puntiBaccarat(g), pb0 = puntiBaccarat(b);
    let terza = null;
    if (pg0 < 8 && pb0 < 8) {
      if (pg0 <= 5) { terza = pesca(); g.push(terza); }
      const pb = pb0;
      let pescaBanco;
      if (terza === null) pescaBanco = pb <= 5;
      else {
        const t = puntiBaccarat([terza]);
        pescaBanco = pb <= 2 || (pb === 3 && t !== 8) || (pb === 4 && t >= 2 && t <= 7)
          || (pb === 5 && t >= 4 && t <= 7) || (pb === 6 && (t === 6 || t === 7));
      }
      if (pescaBanco) b.push(pesca());
    }
    const pg = puntiBaccarat(g), pb = puntiBaccarat(b);
    const vince = pg > pb ? "giocatore" : pb > pg ? "banco" : "pareggio";
    const coppiaG = g[0][0] === g[1][0], coppiaB = b[0][0] === b[1][0];
    const righe = puntate.map((p) => {
      let r = 0;
      if (p.tipo === "giocatore") r = vince === "giocatore" ? 2 * p.importo : vince === "pareggio" ? p.importo : 0;
      else if (p.tipo === "banco") r = vince === "banco" ? p.importo + Math.floor((p.importo * 95) / 100) : vince === "pareggio" ? p.importo : 0;
      else if (p.tipo === "pareggio") r = vince === "pareggio" ? 9 * p.importo : 0;
      else if (p.tipo === "coppia_giocatore") r = coppiaG ? 12 * p.importo : 0;
      else if (p.tipo === "coppia_banco") r = coppiaB ? 12 * p.importo : 0;
      return { tipo: p.tipo, importo: p.importo, ritorno: r };
    });
    return {
      id, finito: true, giocatore: g, banco: b, puntiGiocatore: pg, puntiBanco: pb, vince, coppiaG, coppiaB, righe,
      puntato: righe.reduce((s, x) => s + x.importo, 0),
      restituito: righe.reduce((s, x) => s + x.ritorno, 0),
    };
  }

  const NOMI_ESITO = {
    giocatore: T("vince il Giocatore", "Player wins"),
    banco: T("vince il Banco", "Banker wins"),
    pareggio: T("pareggio", "tie"),
  };

  function messaggio(st) {
    const v = NOMI_ESITO[st.vince];
    const netto = st.restituito - st.puntato;
    const fine = netto > 0 ? T(`hai vinto ${netto} crediti`, `you win ${netto} credits`)
      : netto < 0 ? T(`hai perso ${-netto} crediti`, `you lose ${-netto} credits`)
      : T("sei in pari", "you break even");
    return T(`Giocatore ${st.puntiGiocatore}, Banco ${st.puntiBanco}: ${v.it}, ${fine.it}.`,
      `Player ${st.puntiGiocatore}, Banker ${st.puntiBanco}: ${v.en}, ${fine.en}.`);
  }

  function vista(st) {
    const nota = (p, c) => T(`${p} punti${c ? " · coppia" : ""}`, `${p} points${c ? " · pair" : ""}`);
    return {
      zone: [
        { tipo: "carte", titolo: T("Giocatore", "Player"), carte: st.giocatore.slice(), nota: nota(st.puntiGiocatore, st.coppiaG) },
        { tipo: "carte", titolo: T("Banco", "Banker"), carte: st.banco.slice(), nota: nota(st.puntiBanco, st.coppiaB) },
      ],
      messaggio: messaggio(st),
    };
  }

  return {
    id, famiglia: "carte_banco", nome, regole,
    min: 1, max,
    scommesse,
    nuova,
    azioni: () => [],
    agisci: () => { throw new Error("Nel baccarat non ci sono decisioni: la mano è già finita"); },
    vista,
    esito: (st) => ({ puntato: st.puntato, restituito: st.restituito, dettaglio: messaggio(st) }),
    strategia: () => null,
    rtpTeorico,
    // la prima serie è quella del ritorno teorico; la seconda (banco da 20, commissione intera) serve da prova in più
    puntateProva: [[{ tipo: "giocatore", importo: 10 }], [{ tipo: "banco", importo: 20 }]],
  };
}

export default creaBaccarat({
  id: "punto_banco",
  nome: T("Punto Banco", "Punto Banco"),
  regole: T(
    "Punta su Giocatore, Banco o Pareggio: vince la mano più vicina a 9 (figure e dieci 0, asso 1, si tiene solo l'ultima cifra). 8 mazzi; le terze carte seguono la tabella fissa, nessuna decisione. Giocatore paga 1:1, Banco 1:1 meno il 5% di commissione (arrotondato per difetto), Pareggio 8:1; col pareggio le puntate su Giocatore e Banco sono restituite.",
    "Bet on Player, Banker or Tie: the hand closest to 9 wins (tens and faces 0, ace 1, only the last digit counts). 8 decks; third cards follow the fixed tableau, no decisions. Player pays 1:1, Banker 1:1 minus 5% commission (rounded down), Tie 8:1; on a tie Player and Banker bets are returned."
  ),
  mazzi: 8,
  max: 500,
  coppie: false,
  rtpTeorico: 0.9876, // puntata sul Giocatore, 8 mazzi (letteratura: vantaggio del banco 1,24%)
});

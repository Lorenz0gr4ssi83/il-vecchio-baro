// Blackjack: 6 mazzi, banco fermo su 17 anche morbido, blackjack pagato 3:2, sabot continuo tra le partite.
// Esporta anche creaBlackjack(cfg), usato dallo Spanish 21 (spanish21.js) con regole diverse.
import { nuovoMazzo, mazzoMescolato, puntiBlackjack } from "../carte.js?v=mxp4ajd0";

const T = (it, en) => ({ it, en });
export const valoreCarta = (c) => (c[0] === "A" ? 11 : "TJQK".includes(c[0]) ? 10 : Number(c[0]));
const punti = (carte) => puntiBlackjack(carte);
const somma = (arr, f) => arr.reduce((s, x) => s + f(x), 0);

const NOMI_AZIONI = {
  carta: T("Carta", "Hit"),
  sto: T("Sto", "Stand"),
  raddoppio: T("Raddoppio", "Double"),
  divido: T("Divido", "Split"),
  resa: T("Resa", "Surrender"),
};

// cfg: { id, nome, regole, mazzi, senza, spagnolo, strategiaBase(info), rtpTeorico }
// spagnolo = true: raddoppio con qualunque numero di carte, il 21 del giocatore vince sempre (con bonus),
// il blackjack del giocatore batte quello del banco.
export function creaBlackjack(cfg) {
  const { id, nome, regole, mazzi = 6, senza = [], spagnolo = false, strategiaBase, rtpTeorico } = cfg;
  const COMPLETO = nuovoMazzo(mazzi, { senza });
  // conteggi per tipo di carta in un array di interi (molto più veloce di una Map su milioni di mani)
  // l'indice si ricava dai codici dei due caratteri (niente ricerche per stringa, che su milioni di mani rallentano)
  const TIPI = [...new Set(COMPLETO)];
  const CODICI = new Int16Array(128 * 128).fill(-1);
  TIPI.forEach((c, i) => { CODICI[c.charCodeAt(0) * 128 + c.charCodeAt(1)] = i; });
  const indice = (c) => {
    if (typeof c !== "string" || c.length !== 2) return -1;
    const a = c.charCodeAt(0), b = c.charCodeAt(1);
    return a < 128 && b < 128 ? CODICI[a * 128 + b] : -1;
  };
  const QUANTE = new Int16Array(TIPI.length);
  for (const c of COMPLETO) QUANTE[indice(c)]++;
  const MINIMO = Math.ceil(COMPLETO.length * 0.25); // sotto il 25% il sabot si rimescola

  // il sabot ricevuto dal server è usabile solo se è un sotto-insieme del sabot completo e non è sotto il taglio
  function sabotValido(s) {
    if (!Array.isArray(s) || s.length < MINIMO || s.length > COMPLETO.length) return false;
    const resto = QUANTE.slice();
    for (const c of s) {
      const i = indice(c);
      if (i < 0 || resto[i] === 0) return false;
      resto[i]--;
    }
    return true;
  }

  function pesca(st, rng) {
    if (!st.sabot.length) { st.sabot = mazzoMescolato(rng, mazzi, { senza }); st.rimescolato = true; }
    return st.sabot.pop();
  }

  const naturale = (m) => m.carte.length === 2 && !m.daSplit && punti(m.carte).totale === 21;
  const bjBanco = (st) => st.banco.length === 2 && punti(st.banco).totale === 21;

  // Spanish 21: moltiplicatore della vincita sul 21 (i bonus non valgono dopo un raddoppio)
  function bonus(m) {
    if (m.raddoppio) return 1;
    const n = m.carte.length;
    let x = n >= 7 ? 3 : n === 6 ? 2 : n === 5 ? 1.5 : 1;
    if (n === 3) {
      const v = m.carte.map((c) => c[0]).sort().join("");
      if (v === "678" || v === "777") {
        const semi = new Set(m.carte.map((c) => c[1]));
        x = Math.max(x, semi.size === 1 ? (m.carte[0][1] === "S" ? 3 : 2) : 1.5);
      }
    }
    return x;
  }

  function pagaMano(st, m) {
    if (m.resa) return Math.floor(m.puntata / 2);
    const p = punti(m.carte).totale;
    if (p > 21) return 0;
    const bjB = bjBanco(st);
    if (naturale(m)) return bjB && !spagnolo ? m.puntata : m.puntata + Math.floor(m.puntata * 1.5);
    if (bjB) return 0;
    if (spagnolo && p === 21) return m.puntata + Math.floor(m.puntata * bonus(m));
    const b = punti(st.banco).totale;
    if (b > 21 || p > b) return 2 * m.puntata;
    return p === b ? m.puntata : 0;
  }

  function chiudi(st, rng) {
    st.bancoScoperto = true;
    const vive = st.mani.some((m) => !m.resa && punti(m.carte).totale <= 21 && !naturale(m));
    if (vive && !bjBanco(st)) while (punti(st.banco).totale < 17) st.banco.push(pesca(st, rng));
    for (const m of st.mani) { m.ritorno = pagaMano(st, m); m.finita = true; }
    st.attiva = st.mani.length;
    st.puntato = somma(st.mani, (m) => m.puntata);
    st.restituito = somma(st.mani, (m) => m.ritorno);
    st.finito = true;
    return st;
  }

  // passa alla prossima mano da giocare (le mani nate da uno split ricevono qui la seconda carta)
  function avanza(st, rng) {
    while (st.attiva < st.mani.length) {
      const m = st.mani[st.attiva];
      if (m.carte.length === 1) {
        m.carte.push(pesca(st, rng));
        if (m.assi) m.finita = true; // assi divisi: una sola carta
      }
      if (!m.finita && punti(m.carte).totale >= 21) m.finita = true;
      if (!m.finita) return st;
      st.attiva++;
    }
    return chiudi(st, rng);
  }

  function nuova(rng, puntate, contesto = {}) {
    if (!Array.isArray(puntate) || puntate.length !== 1 || !puntate[0] || puntate[0].tipo !== "base")
      throw new Error("Serve una sola puntata di tipo base");
    const imp = puntate[0].importo;
    if (!Number.isInteger(imp) || imp < gioco.min || imp > gioco.max)
      throw new Error(`La puntata deve essere un intero tra ${gioco.min} e ${gioco.max}`);
    const buono = sabotValido(contesto && contesto.sabot);
    const st = {
      id, finito: false, rimescolato: !buono,
      sabot: buono ? contesto.sabot.slice() : mazzoMescolato(rng, mazzi, { senza }),
      banco: [], bancoScoperto: false, mani: [], attiva: 0,
    };
    const c1 = pesca(st, rng), b1 = pesca(st, rng), c2 = pesca(st, rng), b2 = pesca(st, rng);
    st.mani.push({ carte: [c1, c2], puntata: imp, raddoppio: false, daSplit: false, assi: false, finita: false, resa: false });
    st.banco = [b1, b2];
    // il banco controlla subito il blackjack (niente assicurazione)
    if (bjBanco(st) || naturale(st.mani[0])) return chiudi(st, rng);
    return avanza(st, rng);
  }

  function azioni(st) {
    if (st.finito) return [];
    const m = st.mani[st.attiva];
    const az = [];
    if (punti(m.carte).totale < 21) az.push({ id: "carta", nome: NOMI_AZIONI.carta, costo: 0 });
    az.push({ id: "sto", nome: NOMI_AZIONI.sto, costo: 0 });
    if (!m.assi && !m.raddoppio && (spagnolo || m.carte.length === 2))
      az.push({ id: "raddoppio", nome: NOMI_AZIONI.raddoppio, costo: m.puntata });
    if (m.carte.length === 2 && !m.assi && valoreCarta(m.carte[0]) === valoreCarta(m.carte[1]) && st.mani.length < 4)
      az.push({ id: "divido", nome: NOMI_AZIONI.divido, costo: m.puntata });
    if (m.carte.length === 2 && st.mani.length === 1 && !m.daSplit)
      az.push({ id: "resa", nome: NOMI_AZIONI.resa, costo: 0 });
    return az;
  }

  function agisci(stato, idAzione, rng) {
    if (stato.finito) throw new Error("La partita è già finita");
    if (!azioni(stato).some((a) => a.id === idAzione)) throw new Error(`Azione non ammessa: ${idAzione}`);
    // copia dello stato (il sabot è un array di stringhe: basta slice, molto più veloce di structuredClone)
    const st = { ...stato, sabot: stato.sabot.slice(), banco: stato.banco.slice(),
      mani: stato.mani.map((x) => ({ ...x, carte: x.carte.slice() })) };
    st.rimescolato = false;
    const m = st.mani[st.attiva];
    if (idAzione === "carta") {
      m.carte.push(pesca(st, rng));
      if (punti(m.carte).totale >= 21) m.finita = true;
    } else if (idAzione === "sto") {
      m.finita = true;
    } else if (idAzione === "raddoppio") {
      m.puntata *= 2;
      m.raddoppio = true;
      m.carte.push(pesca(st, rng));
      m.finita = true;
    } else if (idAzione === "divido") {
      const seconda = m.carte.pop();
      m.daSplit = true;
      m.assi = m.carte[0][0] === "A";
      st.mani.splice(st.attiva + 1, 0, {
        carte: [seconda], puntata: m.puntata, raddoppio: false, daSplit: true, assi: seconda[0] === "A", finita: false, resa: false,
      });
    } else if (idAzione === "resa") {
      m.resa = true;
      m.finita = true;
    }
    return avanza(st, rng);
  }

  function notaPunti(carte, bj) {
    if (bj) return T("Blackjack", "Blackjack");
    const p = punti(carte);
    if (p.totale > 21) return T(`${p.totale} sballato`, `${p.totale} bust`);
    return p.morbido && p.totale < 21 ? T(`${p.totale} morbido`, `soft ${p.totale}`) : T(String(p.totale), String(p.totale));
  }

  function notaMano(st, m, i) {
    const p = m.resa ? T("resa", "surrendered") : notaPunti(m.carte, naturale(m));
    let it = `${p.it} · puntata ${m.puntata}`, en = `${p.en} · bet ${m.puntata}`;
    if (st.finito) { it += ` · resi ${m.ritorno}`; en += ` · returned ${m.ritorno}`; }
    else if (i === st.attiva) { it += " · tocca a te"; en += " · your turn"; }
    return T(it, en);
  }

  function vista(st) {
    const zone = [{
      tipo: "carte", titolo: T("Banco", "Dealer"),
      carte: st.bancoScoperto ? st.banco.slice() : [st.banco[0], "??"],
      ...(st.bancoScoperto ? { nota: notaPunti(st.banco, bjBanco(st)) } : {}),
    }];
    st.mani.forEach((m, i) => zone.push({
      tipo: "carte",
      titolo: st.mani.length > 1 ? T(`Mano ${i + 1}`, `Hand ${i + 1}`) : T("La tua mano", "Your hand"),
      carte: m.carte.slice(),
      nota: notaMano(st, m, i),
    }));
    if (st.rimescolato) zone.push({ tipo: "testo", testo: T("Il sabot è stato rimescolato.", "The shoe has been reshuffled.") });
    return { zone, messaggio: messaggio(st) };
  }

  function messaggio(st) {
    if (!st.finito) {
      const m = st.mani[st.attiva];
      const p = punti(m.carte);
      const quale = st.mani.length > 1 ? T(`Mano ${st.attiva + 1}: `, `Hand ${st.attiva + 1}: `) : T("", "");
      return T(`${quale.it}hai ${p.totale}, il banco mostra ${st.banco[0]}. Cosa fai?`,
        `${quale.en}you have ${p.totale}, the dealer shows ${st.banco[0]}. What do you do?`);
    }
    const b = punti(st.banco).totale;
    const banco = bjBanco(st) ? T("Il banco ha blackjack", "The dealer has blackjack")
      : b > 21 ? T(`Il banco sballa con ${b}`, `The dealer busts with ${b}`)
      : T(`Il banco fa ${b}`, `The dealer makes ${b}`);
    const netto = st.restituito - st.puntato;
    const fine = netto > 0 ? T(`hai vinto ${netto} crediti`, `you win ${netto} credits`)
      : netto < 0 ? T(`hai perso ${-netto} crediti`, `you lose ${-netto} credits`)
      : T("pari: riavete la puntata", "push: your bet is returned");
    const bj = st.mani.length === 1 && naturale(st.mani[0]) ? T("Blackjack! ", "Blackjack! ") : T("", "");
    return T(`${bj.it}${banco.it}: ${fine.it}.`, `${bj.en}${banco.en}: ${fine.en}.`);
  }

  function esito(st) {
    if (!st.finito) throw new Error("La partita non è finita");
    return { puntato: st.puntato, restituito: st.restituito, dettaglio: messaggio(st) };
  }

  // carte scoperte dall'ultimo rimescolamento = sabot completo - sabot rimasto - carta coperta del banco
  function carteUscite(st) {
    const resto = QUANTE.slice();
    for (const c of st.sabot) resto[indice(c)]--;
    if (!st.bancoScoperto) resto[indice(st.banco[1])]--;
    const fuori = [];
    TIPI.forEach((c, i) => { for (let k = 0; k < resto[i]; k++) fuori.push(c); });
    return fuori;
  }

  function infoDecisione(st, senzaUscite = false) {
    const m = st.mani[Math.min(st.attiva, st.mani.length - 1)];
    const p = punti(m.carte);
    return {
      mie: m.carte.slice(), totale: p.totale, morbido: p.morbido,
      coppia: m.carte.length === 2 && valoreCarta(m.carte[0]) === valoreCarta(m.carte[1]),
      cartaBanco: st.banco[0],
      azioni: azioni(st).map((a) => a.id),
      carteUscite: senzaUscite ? [] : carteUscite(st),
    };
  }

  // la strategia base non conta le carte: carteUscite non serve
  function strategia(st) {
    const info = infoDecisione(st, true);
    const a = strategiaBase(info);
    if (info.azioni.includes(a)) return a;
    return info.azioni.includes("carta") && info.totale < 12 ? "carta" : "sto";
  }

  const gioco = {
    id, famiglia: "carte_banco", nome, regole,
    min: 1, max: 500,
    scommesse: [{ id: "base", nome: T("Puntata", "Bet"), obbligatoria: true }],
    nuova, azioni, agisci, vista, esito, strategia, infoDecisione,
    rtpTeorico,
    puntateProva: [[{ tipo: "base", importo: 10 }]],
    mazzi, carteSabot: COMPLETO.length,
  };
  return gioco;
}

// Strategia base per 6 mazzi, banco fermo su 17, raddoppio dopo split, resa tardiva.
function strategiaClassica(info) {
  const { totale: t, morbido, coppia, mie, azioni: az } = info;
  const b = valoreCarta(info.cartaBanco);
  const puo = (x) => az.includes(x);
  const raddoppiaO = (altrimenti) => (puo("raddoppio") ? "raddoppio" : altrimenti);
  if (coppia && puo("divido")) {
    const v = valoreCarta(mie[0]);
    if (v === 11 || v === 8) return "divido";
    if (v === 9 && b !== 7 && b <= 9) return "divido";
    if (v === 7 && b <= 7) return "divido";
    if (v === 6 && b <= 6) return "divido";
    if (v === 4 && (b === 5 || b === 6)) return "divido";
    if ((v === 2 || v === 3) && b <= 7) return "divido";
  }
  if (puo("resa") && !morbido && !coppia) {
    if (t === 16 && b >= 9) return "resa";
    if (t === 15 && b === 10) return "resa";
  }
  if (morbido) {
    if (t >= 19) return "sto";
    if (t === 18) return b >= 3 && b <= 6 ? raddoppiaO("sto") : b <= 8 ? "sto" : "carta";
    if (t === 17) return b >= 3 && b <= 6 ? raddoppiaO("carta") : "carta";
    if (t === 15 || t === 16) return b >= 4 && b <= 6 ? raddoppiaO("carta") : "carta";
    if (t === 13 || t === 14) return b >= 5 && b <= 6 ? raddoppiaO("carta") : "carta";
    return "carta";
  }
  if (t >= 17) return "sto";
  if (t >= 13) return b <= 6 ? "sto" : "carta";
  if (t === 12) return b >= 4 && b <= 6 ? "sto" : "carta";
  if (t === 11) return b <= 10 ? raddoppiaO("carta") : "carta";
  if (t === 10) return b <= 9 ? raddoppiaO("carta") : "carta";
  if (t === 9) return b >= 3 && b <= 6 ? raddoppiaO("carta") : "carta";
  return "carta";
}

export default creaBlackjack({
  id: "blackjack",
  nome: T("Blackjack", "Blackjack"),
  regole: T(
    "Fai più punti del banco senza superare 21 (figure 10, asso 1 o 11). Si gioca con 6 mazzi; il banco sta su 17 anche morbido e controlla subito se ha blackjack (niente assicurazione). Vincita 1:1, blackjack pagato 3:2, pari = puntata restituita. Puoi raddoppiare su qualunque 2 carte (anche dopo uno split), dividere le coppie fino a 4 mani (assi divisi: una carta sola, senza ridividere) e arrenderti sulle prime 2 carte riprendendo metà puntata. Le vincite con decimali sono arrotondate per difetto.",
    "Beat the dealer without going over 21 (face cards 10, ace 1 or 11). Six decks; the dealer stands on all 17s and checks for blackjack at once (no insurance). Wins pay 1:1, blackjack pays 3:2, a push returns your bet. You may double on any 2 cards (also after a split), split pairs up to 4 hands (split aces get one card only, no resplit) and surrender on your first 2 cards getting half your bet back. Winnings with decimals are rounded down."
  ),
  mazzi: 6,
  spagnolo: false,
  strategiaBase: strategiaClassica,
  // letteratura: vantaggio del banco circa 0,3-0,4% della puntata iniziale con queste regole;
  // qui il ritorno è misurato su TUTTO il puntato (raddoppi e split compresi): calcolato con 4 milioni di mani
  rtpTeorico: 0.9965,
});

// Parte comune dei quattro video poker (vp_jacks, vp_deuces, vp_double_bonus, vp_joker).
// Non è un gioco: il registro (index.js) carica solo i file elencati per id, quindi questo file non compare in sala.
//
// Una partita: si ricevono 5 carte, si scelgono quelle da tenere (azioni "tieni1".."tieni5", che tengono o liberano
// una carta) e poi "cambia" sostituisce le carte non tenute. Paga la tabella del gioco, in volte la puntata.
//
// Strategia ottima ESATTA: per ogni mano si calcola il valore atteso di tutte le 32 scelte possibili con il metodo
// classico per inclusione-esclusione. Prima si prepara (una volta sola, alla prima richiesta, ~2-4 secondi) la somma
// delle vincite di tutte le mani finali che contengono ogni gruppo di 1..4 carte; poi per una mano bastano 32 letture.
import { VALORI, SEMI } from "../carte.js?v=mxp4ajd0";

// carta i (0..51): valore VALORI[i >> 2], seme SEMI[i & 3]; 52 = jolly "JK"
export const codice = (i) => (i === 52 ? "JK" : VALORI[i >> 2] + SEMI[i & 3]);
export const indice = (c) => (c === "JK" ? 52 : VALORI.indexOf(c[0]) * 4 + SEMI.indexOf(c[1]));

// Caratteristiche di 5 carte (indici), con le carte selvagge indicate da selvaggia(i).
// w = carte selvagge; colore/scala/reale = possibili usando le selvagge; max/secondo = gruppi più numerosi tra le naturali.
const cnt = new Int8Array(15);
export function caratteristiche(h, selvaggia) {
  cnt.fill(0);
  let w = 0, s0 = -1, colore = true, dup = false, mask = 0;
  for (let k = 0; k < 5; k++) {
    const i = h[k];
    if (selvaggia(i)) { w++; continue; }
    const r = (i >> 2) + 2, s = i & 3;
    if (cnt[r]++) dup = true;
    mask |= 1 << r;
    if (s0 < 0) s0 = s; else if (s !== s0) colore = false;
  }
  // scala possibile: tutte le carte naturali diverse e dentro una finestra di 5 valori (asso alto o basso)
  let scala = false, reale = false;
  if (!dup) {
    for (let lo = 10; lo >= 1 && !scala; lo--) {
      const m = lo === 1 ? ((mask & ~(1 << 14)) | (mask & (1 << 14) ? 2 : 0)) : mask;
      const fin = 31 << lo;
      if ((m & ~fin) === 0) { scala = true; reale = lo === 10; }
    }
  }
  let max = 0, secondo = 0, coppie = 0, rMax = 0, altaCoppia = 0, alta = 0;
  for (let r = 14; r >= 2; r--) {
    const n = cnt[r];
    if (!n) continue;
    if (!alta) alta = r;
    if (n >= 2) { coppie++; if (!altaCoppia) altaCoppia = r; }
    if (n > max) { secondo = max; max = n; rMax = r; } else if (n > secondo) secondo = n;
  }
  return { w, colore, scala, reale, max, secondo, coppie, rMax, altaCoppia, alta };
}

// coefficienti binomiali piccoli
const BIN = [];
for (let n = 0; n <= 53; n++) {
  BIN[n] = [1];
  for (let k = 1; k <= 5; k++) BIN[n][k] = n < k ? 0 : (n === k ? 1 : BIN[n - 1][k - 1] + (BIN[n - 1][k] || 0));
}

// Crea il gioco. def = { id, nome, regole, jolly (0|1), selvaggia(i), categorie:[{it,en,paga}], categoria(caratt) -> indice o -1,
//                       rtpTeorico, carteProva? }
export function creaVideoPoker(def) {
  const N = 52 + (def.jolly || 0);
  const CAT = def.categorie;
  const pagaIdx = (h) => {
    const c = def.categoria(caratteristiche(h, def.selvaggia));
    return c < 0 ? 0 : CAT[c].paga;
  };
  function pagamento(carte) {
    const h = carte.map(indice);
    const c = def.categoria(caratteristiche(h, def.selvaggia));
    return c < 0 ? { molt: 0, it: "Niente", en: "Nothing" } : { molt: CAT[c].paga, it: CAT[c].it, en: CAT[c].en };
  }

  // ---- tabelle per la strategia esatta (preparate alla prima richiesta) ----
  let tab = null;
  function prepara() {
    if (tab) return tab;
    const T0 = [0];
    const T1 = new Float64Array(N), T2 = new Float64Array(BIN[N][2]), T3 = new Float64Array(BIN[N][3]), T4 = new Float64Array(BIN[N][4]);
    const C2 = (x) => BIN[x][2], C3 = (x) => BIN[x][3], C4 = (x) => BIN[x][4];
    const h = [0, 0, 0, 0, 0];
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++)
      for (let d = c + 1; d < N; d++) for (let e = d + 1; e < N; e++) {
        h[0] = a; h[1] = b; h[2] = c; h[3] = d; h[4] = e;
        const p = pagaIdx(h);
        if (!p) continue;
        T0[0] += p;
        for (let i = 0; i < 5; i++) {
          T1[h[i]] += p;
          for (let j = i + 1; j < 5; j++) {
            T2[h[i] + C2(h[j])] += p;
            for (let k = j + 1; k < 5; k++) {
              T3[h[i] + C2(h[j]) + C3(h[k])] += p;
              for (let l = k + 1; l < 5; l++) T4[h[i] + C2(h[j]) + C3(h[k]) + C4(h[l])] += p;
            }
          }
        }
      }
    tab = { T0: T0[0], T1, T2, T3, T4 };
    return tab;
  }

  // valori attesi delle 32 scelte per la mano h (indici in ordine crescente); bit k = tengo h[k]
  const g = new Float64Array(32);
  function valoriAttesi(h) {
    const t = prepara();
    for (let m = 0; m < 32; m++) {
      const s = [];
      for (let k = 0; k < 5; k++) if (m & (1 << k)) s.push(h[k]);
      switch (s.length) {
        case 0: g[m] = t.T0; break;
        case 1: g[m] = t.T1[s[0]]; break;
        case 2: g[m] = t.T2[s[0] + BIN[s[1]][2]]; break;
        case 3: g[m] = t.T3[s[0] + BIN[s[1]][2] + BIN[s[2]][3]]; break;
        case 4: g[m] = t.T4[s[0] + BIN[s[1]][2] + BIN[s[2]][3] + BIN[s[3]][4]]; break;
        default: g[m] = pagaIdx(h);
      }
    }
    // inclusione-esclusione: tolgo le mani finali che contengono carte scartate
    for (let k = 0; k < 5; k++) for (let m = 0; m < 32; m++) if (!(m & (1 << k))) g[m] -= g[m | (1 << k)];
    const ev = new Array(32);
    for (let m = 0; m < 32; m++) {
      let n = 0;
      for (let k = 0; k < 5; k++) if (m & (1 << k)) n++;
      ev[m] = g[m] / BIN[N - 5][5 - n];
    }
    return ev;
  }

  // scelta migliore per 5 carte (codici, nell'ordine mostrato): array di 5 booleani (true = tieni)
  function sceltaMigliore(carte) {
    const ord = carte.map((c, pos) => [indice(c), pos]).sort((x, y) => x[0] - y[0]);
    const ev = valoriAttesi(ord.map((x) => x[0]));
    let best = 31;
    for (let m = 30; m >= 0; m--) if (ev[m] > ev[best] + 1e-12) best = m;
    const tieni = [false, false, false, false, false];
    for (let k = 0; k < 5; k++) if (best & (1 << k)) tieni[ord[k][1]] = true;
    return { tieni, valore: ev[best] };
  }

  // ritorno esatto con la strategia ottima: media su tutte le mani servite possibili
  function rtpEsatto() {
    let somma = 0, mani = 0;
    const h = [0, 0, 0, 0, 0];
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++)
      for (let d = c + 1; d < N; d++) for (let e = d + 1; e < N; e++) {
        h[0] = a; h[1] = b; h[2] = c; h[3] = d; h[4] = e;
        const ev = valoriAttesi(h);
        let best = ev[31];
        for (let m = 0; m < 31; m++) if (ev[m] > best) best = ev[m];
        somma += best; mani++;
      }
    return somma / mani;
  }

  const ultima = { chiave: null, tieni: null };
  const MAX_CAMBI = 15; // quante volte si può tenere/liberare una carta prima di dover cambiare
  const T = (it, en) => ({ it, en });
  const tabellaTesto = {
    it: "Paga: " + CAT.map((c) => `${c.it} x${c.paga}`).join(", "),
    en: "Pays: " + CAT.map((c) => `${c.en} x${c.paga}`).join(", "),
  };

  function controlla(puntate, min, max) {
    if (!Array.isArray(puntate) || puntate.length !== 1) throw new Error("Serve una sola puntata (base)");
    const p = puntate[0];
    if (!p || p.tipo !== "base") throw new Error("Tipo di puntata non valido: si punta solo la mano (base)");
    if (!Number.isInteger(p.importo) || p.importo < min || p.importo > max) throw new Error(`Importo non valido: da ${min} a ${max} crediti interi`);
    return p.importo;
  }

  const gioco = {
    id: def.id,
    famiglia: "videopoker",
    nome: def.nome,
    regole: def.regole,
    min: 1, max: 100,
    scommesse: [{ id: "base", nome: T("Puntata", "Bet"), obbligatoria: true }],
    categorie: CAT,
    pagamento,
    sceltaMigliore,
    rtpEsatto,
    prepara,

    nuova(rng, puntate) {
      const puntata = controlla(puntate, this.min, this.max);
      const carte = [];
      for (let i = 0; i < N; i++) carte.push(codice(i));
      rng.mescola(carte);
      return { finito: false, puntata, mano: carte.slice(0, 5), resto: carte.slice(5), tenute: [false, false, false, false, false], mosse: 0 };
    },
    azioni(s) {
      if (s.finito) return [];
      const az = [];
      if (s.mosse < MAX_CAMBI)
        s.mano.forEach((c, i) => az.push({ id: "tieni" + (i + 1), nome: s.tenute[i] ? T(`Libera ${c}`, `Release ${c}`) : T(`Tieni ${c}`, `Hold ${c}`), costo: 0 }));
      az.push({ id: "cambia", nome: T("Cambia le carte", "Draw"), costo: 0 });
      return az;
    },
    agisci(s, id, rng) {
      if (s.finito) throw new Error("La mano è già finita");
      // copia: le carte rimaste si copiano solo al cambio (prima non si toccano)
      const n = { ...s, mano: [...s.mano], tenute: [...s.tenute] };
      const m = /^tieni([1-5])$/.exec(id);
      if (m) {
        if (n.mosse >= MAX_CAMBI) throw new Error("Troppi cambi di scelta: ora si deve cambiare le carte");
        n.tenute[m[1] - 1] = !n.tenute[m[1] - 1];
        n.mosse++;
        return n;
      }
      if (id !== "cambia") throw new Error(`Azione sconosciuta: ${id}`);
      n.iniziali = [...n.mano];
      const resto = [...s.resto];
      for (let i = 0; i < 5; i++) if (!n.tenute[i]) n.mano[i] = resto.shift();
      delete n.resto;
      const p = pagamento(n.mano);
      n.molt = p.molt;
      n.combinazione = { it: p.it, en: p.en };
      n.restituito = n.puntata * p.molt;
      n.finito = true;
      return n;
    },
    vista(s) {
      const tenute = s.mano.filter((_, i) => s.tenute[i]);
      const zone = [];
      if (!s.finito) {
        zone.push({ tipo: "carte", titolo: T("La tua mano", "Your hand"), carte: [...s.mano],
          nota: tenute.length ? T("Tieni: " + tenute.join(" "), "Hold: " + tenute.join(" ")) : T("Nessuna carta tenuta", "No cards held") });
        zone.push({ tipo: "testo", testo: tabellaTesto });
        return { zone, messaggio: T("Scegli le carte da tenere, poi cambia le altre", "Choose the cards to hold, then draw") };
      }
      zone.push({ tipo: "carte", titolo: T("Mano servita", "Dealt hand"), carte: [...s.iniziali],
        nota: tenute.length ? T("Tenute: " + tenute.join(" "), "Held: " + tenute.join(" ")) : T("Cambiate tutte", "All drawn") });
      zone.push({ tipo: "carte", titolo: T("Mano finale", "Final hand"), carte: [...s.mano], nota: s.combinazione });
      zone.push({ tipo: "testo", testo: tabellaTesto });
      return {
        zone,
        messaggio: s.restituito > 0
          ? T(`${s.combinazione.it}: vinci ${s.restituito} crediti`, `${s.combinazione.en}: you win ${s.restituito} credits`)
          : T("Nessuna combinazione pagata", "No paying hand"),
      };
    },
    esito(s) {
      return {
        puntato: s.puntata, restituito: s.restituito,
        dettaglio: s.molt ? T(`${s.combinazione.it} (x${s.molt})`, `${s.combinazione.en} (x${s.molt})`) : T("Nessuna combinazione pagata", "No paying hand"),
      };
    },
    // strategia ottima: porta le carte tenute sulla scelta migliore, una alla volta, poi cambia
    strategia(s) {
      if (s.finito) return null;
      if (s.mosse >= MAX_CAMBI) return "cambia";
      // la scelta dipende solo dalle 5 carte: ricordo l'ultima per non ricalcolarla a ogni carta tenuta
      const chiave = s.mano.join();
      if (ultima.chiave !== chiave) { ultima.chiave = chiave; ultima.tieni = sceltaMigliore(s.mano).tieni; }
      const tieni = ultima.tieni;
      for (let i = 0; i < 5; i++) if (tieni[i] !== s.tenute[i]) return "tieni" + (i + 1);
      return "cambia";
    },
    rtpTeorico: def.rtpTeorico,
    puntateProva: [[{ tipo: "base", importo: 5 }]],
  };
  return gioco;
}

// Carte francesi. Codice carta = valore + seme, per esempio "AS" (asso di picche), "TH" (dieci di cuori).
// Valori: 2 3 4 5 6 7 8 9 T J Q K A. Semi: S picche, H cuori, D quadri, C fiori. Jolly: "JK". Coperta: "??".
export const VALORI = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
export const SEMI = ["S", "H", "D", "C"];

// rango numerico 2..14 (asso = 14)
export const rango = (c) => VALORI.indexOf(c[0]) + 2;
export const seme = (c) => c[1];

// Un mazzo (o più mazzi insieme). opzioni.senza: valori da togliere (es. ["T"] per lo Spanish 21);
// opzioni.jolly: numero di jolly da aggiungere.
export function nuovoMazzo(numMazzi = 1, opzioni = {}) {
  const senza = opzioni.senza || [];
  const m = [];
  for (let k = 0; k < numMazzi; k++) {
    for (const s of SEMI) for (const v of VALORI) if (!senza.includes(v)) m.push(v + s);
    for (let j = 0; j < (opzioni.jolly || 0); j++) m.push("JK");
  }
  return m;
}

export function mazzoMescolato(rng, numMazzi = 1, opzioni = {}) {
  return rng.mescola(nuovoMazzo(numMazzi, opzioni));
}

// Valore nel blackjack/baccarat
export function puntiBlackjack(carte) {
  let tot = 0, assi = 0;
  for (const c of carte) {
    const v = c[0];
    if (v === "A") { tot += 11; assi++; }
    else if ("TJQK".includes(v)) tot += 10;
    else tot += Number(v);
  }
  while (tot > 21 && assi > 0) { tot -= 10; assi--; }
  return { totale: tot, morbido: assi > 0 };
}

export function puntiBaccarat(carte) {
  let tot = 0;
  for (const c of carte) {
    const v = c[0];
    if (v === "A") tot += 1;
    else if ("TJQK".includes(v)) tot += 0;
    else tot += Number(v);
  }
  return tot % 10;
}

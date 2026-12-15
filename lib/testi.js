// Nei messaggi per il giocatore le carte si scrivono in chiaro: "3C" -> "3 di fiori" / "3 of clubs", "AS" -> "asso di picche".
// Si applica solo ai testi {it, en}; le liste di carte da disegnare restano con i codici.
const VALORE = {
  it: { A: "asso", K: "re", Q: "donna", J: "fante", T: "10" },
  en: { A: "ace", K: "king", Q: "queen", J: "jack", T: "10" },
};
const SEME = {
  it: { S: "picche", H: "cuori", D: "quadri", C: "fiori" },
  en: { S: "spades", H: "hearts", D: "diamonds", C: "clubs" },
};
const CODICE = /(?<![A-Za-z0-9])([2-9TJQKA])([SHDC])(?![A-Za-z0-9])/g;
const JOLLY = /(?<![A-Za-z0-9])JK(?![A-Za-z0-9])/g;

export function cartaInChiaro(codice, lingua) {
  const v = VALORE[lingua][codice[0]] || codice[0];
  return lingua === "it" ? `${v} di ${SEME.it[codice[1]]}` : `${v} of ${SEME.en[codice[1]]}`;
}

export function testoInChiaro(s, lingua) {
  if (typeof s !== "string") return s;
  // due carte di seguito separate da spazio: si mette la virgola ("7H 9D" -> "7 di cuori, 9 di quadri")
  const seguite = /(?<![A-Za-z0-9])([2-9TJQKA][SHDC]|JK) +(?=([2-9TJQKA][SHDC]|JK)(?![A-Za-z0-9]))/g;
  return s.replace(seguite, "$1, ").replace(CODICE, (m) => cartaInChiaro(m, lingua)).replace(JOLLY, lingua === "it" ? "jolly" : "joker");
}

// Percorre un oggetto (vista, esito, ...) e riscrive tutti i testi {it, en}
export function inChiaro(x) {
  if (Array.isArray(x)) return x.map(inChiaro);
  if (!x || typeof x !== "object") return x;
  if (typeof x.it === "string" && typeof x.en === "string") {
    return { ...x, it: testoInChiaro(x.it, "it"), en: testoInChiaro(x.en, "en") };
  }
  const out = {};
  for (const [k, v] of Object.entries(x)) out[k] = typeof v === "object" ? inChiaro(v) : v;
  return out;
}

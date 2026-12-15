// Giocatori bot: nomi e livelli. Al tavolo e in classifica sono sempre segnati come BOT.
import { profiloBot, LEZIONI_BOT, mossaTavolo } from "./allievo.js?v=mxp4n2ul";

const NOMI = [
  "Zio Tonino", "La Contessa", "Il Professore", "Baffo Nero", "Lady Fiche", "Mister Asso", "Nonna Rosa",
  "Il Ragioniere", "Sandokan", "Occhio di Lince", "Joe il Rapido", "Miss Picche", "Il Conte Max", "Dottor Dado",
  "Bella Ciccia", "Capitan Bluff",
];
export const LIVELLI = ["principiante", "esperto", "squalo"];

// n bot con nomi diversi da quelli già usati; livelli alternati
export function creaBot(n, rng, usati = []) {
  const liberi = NOMI.filter((x) => !usati.includes(x));
  rng.mescola(liberi);
  const out = [];
  for (let i = 0; i < n; i++) {
    const livello = LIVELLI[(i + rng.int(3)) % 3];
    out.push({ nome: liberi[i % liberi.length] + (i >= liberi.length ? " " + (i + 1) : ""), bot: true, livello });
  }
  return out;
}

// Decisione di un bot a un tavolo: usa la strategia del gioco se c'è, altrimenti il profilo bot dell'allievo
export function decisioneBot(modTavolo, info, livello, rng, memoria) {
  if (typeof modTavolo.strategiaBot === "function") {
    try { return modTavolo.strategiaBot(info, livello, rng); } catch { /* ripiego sotto */ }
  }
  return mossaTavolo(profiloBot(livello), info, LEZIONI_BOT[livello] || [], rng, memoria);
}

// La palestra gira in un thread a parte, così le simulazioni lunghe non rallentano i tavoli degli amici.
import { parentPort, workerData } from "node:worker_threads";
import { caricaGiochi } from "./giochi/index.js";
import { caricaTavoli } from "./tavoli/index.js";
import { palestraBlackjack, palestraTavolo } from "./palestra.js";

const { gioco, profili, lezioni, mani, livello, avversari, seme } = workerData;
try {
  let risultati;
  if (gioco === "blackjack") {
    const { giochi } = await caricaGiochi();
    if (!giochi.blackjack) throw new Error("gioco_non_disponibile");
    risultati = profili.map((p) => ({ versione: p.nome, ...palestraBlackjack(giochi.blackjack, p, lezioni, mani, seme) }));
  } else {
    const { tavoli } = await caricaTavoli();
    if (!tavoli[gioco]) throw new Error("gioco_non_disponibile");
    risultati = profili.map((p) => ({ versione: p.nome, ...palestraTavolo(tavoli[gioco], p, lezioni, mani, livello, avversari, seme) }));
  }
  parentPort.postMessage({ ok: true, risultati });
} catch (e) {
  parentPort.postMessage({ ok: false, errore: e.message });
}

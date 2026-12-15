// Palestra nel browser: gira in un worker, così la pagina resta libera mentre l'allievo si allena.
import { caricaGiochi } from "./lib/giochi/index.js?v=mxp4n2ul";
import { caricaTavoli } from "./lib/tavoli/index.js?v=mxp4n2ul";
import { palestraBlackjack, palestraTavolo } from "./lib/palestra.js?v=mxp4n2ul";

self.onmessage = async (e) => {
  const { gioco, profili, lezioni, mani, livello, avversari, seme } = e.data;
  try {
    let risultati;
    if (gioco === "blackjack") {
      const { giochi } = await caricaGiochi();
      risultati = profili.map((p) => ({ versione: p.nome, ...palestraBlackjack(giochi.blackjack, p, lezioni, mani, seme) }));
    } else {
      const { tavoli } = await caricaTavoli();
      if (!tavoli[gioco]) throw new Error("gioco_non_disponibile");
      risultati = profili.map((p) => ({ versione: p.nome, ...palestraTavolo(tavoli[gioco], p, lezioni, mani, livello, avversari, seme) }));
    }
    self.postMessage({ ok: true, risultati });
  } catch (err) {
    self.postMessage({ ok: false, errore: err.message });
  }
};

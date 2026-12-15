# Il Vecchio Baro – Casinò AI

Casinò virtuale tra amici, con **crediti solo virtuali** (si parte con 1000).
Sei un vecchio baro esiliato da tutti i casinò: forma il tuo allievo AI, insegnagli i trucchi e fallo vincere nei tornei.

**Gioca:** https://lorenz0gr4ssi83.github.io/il-vecchio-baro/

- 38 giochi nel free game (ruote, dadi, carte contro il banco, slot, video poker, lotterie, giochi orientali, poker e baccarat tra giocatori).
- Tornei di poker (Texas Hold'em, Omaha, 5 carte coperte, Stud a 7 carte) e blackjack a 8 posti: i posti liberi li prendono i bot.
- Bottega del baro (editor dell'allievo), palestra con simulazioni, classifica.
- Italiano o inglese secondo la lingua del dispositivo.

## Come funziona online
- `index.html` (GitHub Pages) apre il casinò all'indirizzo scritto in `url.json`.
- Il server (`app/`, Node, nessuna libreria esterna) gira in GitHub Actions (`.github/workflows/casino.yml`) e si pubblica con un tunnel Cloudflare; ogni turno dura circa 5 ore e 40 minuti, poi il turno successivo prende il posto.
- Crediti, allievi e tornei sono salvati nel ramo `dati` (ogni 5 minuti e al cambio di turno). Attenzione: il repository è pubblico, quindi anche i nomi dei giocatori e i crediti virtuali lo sono.

## In casa, senza internet
Scarica la cartella `app` e fai doppio click su `Avvia Il Vecchio Baro.cmd` (serve Node.js).

---
*English:* a casino among friends with virtual credits only. Train your AI pupil and win poker and blackjack tournaments (8 seats, empty seats filled by bots). The language follows the device.

// Salvataggio di giocatori, crediti, allievi e storico in un file JSON nella cartella "dati" dell'app.
// Ogni credito che un giocatore perde va al banco e ogni vincita esce dal banco:
// la somma (giocatori + banco + piatti aperti) resta sempre uguale.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

export const CREDITI_INIZIALI = 1000;
export const BANCO_INIZIALE = 10_000_000;

export function creaArchivio(cartella) {
  if (!existsSync(cartella)) mkdirSync(cartella, { recursive: true });
  const file = join(cartella, "stato.json");
  let s = {
    versione: 1,
    banco: BANCO_INIZIALE,
    jackpot: 0,
    giocatori: {},   // chiave = nome in minuscolo
    tornei: [],
    contatoreTornei: 0,
  };
  if (existsSync(file)) {
    try { s = { ...s, ...JSON.parse(readFileSync(file, "utf8")) }; } catch { /* file rovinato: si riparte, il vecchio resta come .rovinato */
      try { renameSync(file, file + ".rovinato"); } catch {}
    }
  }
  let timer = null;
  const salvaOra = () => {
    timer = null;
    const tmp = file + ".tmp";
    writeFileSync(tmp, JSON.stringify(s));
    renameSync(tmp, file);
  };
  const a = {
    get stato() { return s; },
    salva() { if (!timer) timer = setTimeout(salvaOra, 300); },
    salvaSubito() { if (timer) clearTimeout(timer); salvaOra(); },

    chiave: (nome) => String(nome).trim().toLowerCase(),
    giocatore(nome) { return s.giocatori[a.chiave(nome)] || null; },
    perToken(token) {
      if (!token) return null;
      for (const g of Object.values(s.giocatori)) if (g.token === token) return g;
      return null;
    },
    entra(nome, avatar) {
      const n = String(nome || "").trim().replace(/\s+/g, " ");
      if (n.length < 2 || n.length > 20 || !/^[\p{L}\p{N} ._'-]+$/u.test(n)) throw new Error("nome_non_valido");
      const k = a.chiave(n);
      let g = s.giocatori[k];
      if (!g) {
        g = s.giocatori[k] = {
          nome: n, avatar: avatar || "cilindro", crediti: CREDITI_INIZIALI, creato: Date.now(),
          token: randomBytes(16).toString("hex"),
          storico: [{ t: Date.now(), crediti: CREDITI_INIZIALI, causa: "inizio" }],
          partite: [], allievi: [], allievoAttivo: null, xp: 0, mani: 0,
          personalizza: { sala: {}, profilo: {} }, contesto: {},
        };
        s.banco -= 0; // i crediti iniziali sono un regalo della casa e non escono dal banco
      } else if (avatar) g.avatar = avatar;
      a.salva();
      return g;
    },
    // movimento di crediti tra un giocatore e il banco (importo > 0: il giocatore riceve)
    movimento(g, importo, causa) {
      importo = Math.trunc(importo);
      if (importo < 0 && g.crediti + importo < 0) throw new Error("crediti_insufficienti");
      g.crediti += importo;
      s.banco -= importo;
      g.storico.push({ t: Date.now(), crediti: g.crediti, causa });
      if (g.storico.length > 2000) g.storico.splice(0, g.storico.length - 2000);
      a.salva();
    },
    registraPartita(g, voce) {
      g.partite.unshift({ t: Date.now(), ...voce });
      if (g.partite.length > 300) g.partite.length = 300;
      a.salva();
    },
    totaleCrediti() {
      return Object.values(s.giocatori).reduce((x, g) => x + g.crediti, 0) + s.banco;
    },
  };
  return a;
}

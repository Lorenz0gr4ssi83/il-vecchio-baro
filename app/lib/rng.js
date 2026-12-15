// Generatori casuali.
// - rngSicuro(): per il gioco vero, basato su crypto (nessuno può prevederlo).
// - rngSeme(seme): ripetibile, per prove e simulazioni della palestra.
// Entrambi espongono: .num() in [0,1), .int(n) intero in [0,n), .scegli(arr), .mescola(arr)
import { randomInt, randomBytes } from "node:crypto";

function aggiungiMetodi(num) {
  const r = {
    num,
    int: (n) => Math.floor(num() * n),
    scegli: (arr) => arr[Math.floor(num() * arr.length)],
    mescola(arr) {
      // Fisher-Yates
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(num() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
  };
  return r;
}

export function rngSicuro() {
  const r = aggiungiMetodi(() => randomBytes(6).readUIntBE(0, 6) / 2 ** 48);
  r.int = (n) => (n <= 1 ? 0 : randomInt(n));
  return r;
}

// mulberry32: veloce e ripetibile
export function rngSeme(seme = 12345) {
  let a = seme >>> 0;
  return aggiungiMetodi(() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}

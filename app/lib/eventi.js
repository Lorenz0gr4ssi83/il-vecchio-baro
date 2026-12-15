// Collegamento in tempo reale server -> browser con Server-Sent Events (nessuna libreria esterna).
// Ogni browser apre /api/eventi e riceve messaggi { tipo, dati }.
export function creaEventi() {
  const clienti = new Map(); // id connessione -> { res, chi (chiave giocatore), dove }
  let prossimo = 1;

  function invia(res, tipo, dati) {
    try { res.write(`event: ${tipo}\ndata: ${JSON.stringify(dati)}\n\n`); } catch { /* connessione chiusa */ }
  }

  const ev = {
    collega(req, res, chi) {
      const id = prossimo++;
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      });
      res.write("retry: 2000\n\n");
      clienti.set(id, { res, chi, dove: "sala" });
      const ping = setInterval(() => { try { res.write(": ping\n\n"); } catch {} }, 20000);
      req.on("close", () => { clearInterval(ping); clienti.delete(id); ev.onCambio?.(); });
      ev.onCambio?.();
      return id;
    },
    // a tutti
    tutti(tipo, dati) { for (const c of clienti.values()) invia(c.res, tipo, dati); },
    // a un giocatore (tutte le sue finestre)
    a(chi, tipo, dati) { for (const c of clienti.values()) if (c.chi === chi) invia(c.res, tipo, dati); },
    // a ciascuno un messaggio diverso, calcolato dalla funzione (per le carte coperte dei tavoli)
    ognuno(filtro, tipo, calcola) {
      for (const c of clienti.values()) if (filtro(c)) invia(c.res, tipo, calcola(c.chi));
    },
    imposta(chi, dove) {
      for (const c of clienti.values()) if (c.chi === chi) c.dove = dove;
      ev.onCambio?.();
    },
    collegati() {
      const m = new Map();
      for (const c of clienti.values()) m.set(c.chi, c.dove);
      return m;
    },
    numero: () => clienti.size,
    onCambio: null,
  };
  return ev;
}

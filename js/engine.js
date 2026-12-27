// Stockfish in un Web Worker: una richiesta alla volta.
export class Engine {
  constructor() {
    this.listeners = [];
    this.coda = Promise.resolve();
    this.w = new Worker('engine/stockfish-19-lite-single.js');
    this.w.onmessage = e => this.listeners.forEach(f => f(String(e.data)));
    this.pronto = this.attendi('uci', l => l === 'uciok');
    this.errore = new Promise((_, no) => { this.w.onerror = () => no(new Error('motore non caricato')); });
  }

  attendi(cmd, fine, ogni) {
    return new Promise(ok => {
      const f = l => {
        if (ogni) ogni(l);
        if (fine(l)) { this.listeners = this.listeners.filter(x => x !== f); ok(l); }
      };
      this.listeners.push(f);
      this.w.postMessage(cmd);
    });
  }

  analizza(fen, { depth = 12, movetime, multipv = 1, skill = 20 } = {}) {
    const job = async () => {
      await this.pronto;
      this.w.postMessage(`setoption name MultiPV value ${multipv}`);
      this.w.postMessage(`setoption name Skill Level value ${skill}`);
      this.w.postMessage(`position fen ${fen}`);
      const lines = [];
      const best = await this.attendi(
        movetime ? `go movetime ${movetime}` : `go depth ${depth}`,
        l => l.startsWith('bestmove'),
        l => {
          const m = l.match(/^info .*?multipv (\d+) score (cp|mate) (-?\d+)(?!.*bound).* pv (.+)$/);
          if (m) lines[m[1] - 1] = { cp: m[2] === 'cp' ? +m[3] : null, mate: m[2] === 'mate' ? +m[3] : null, pv: m[4].trim().split(' ') };
        });
      // posizione finita: nessuna mossa da proporre
      if (!lines.length) lines.push({ cp: 0, mate: null, pv: [] });
      return { best: best.split(' ')[1], lines };
    };
    const p = this.coda.then(() => Promise.race([job(), this.errore]));
    this.coda = p.catch(() => {});
    return p;
  }
}

export const LIVELLI = [
  { nome: 'Primissimi passi', depth: 1, multipv: 12, caso: 0.6, temp: 400 },
  { nome: 'Principiante', depth: 2, multipv: 10, caso: 0.3, temp: 220 },
  { nome: 'Amatore', depth: 3, multipv: 8, caso: 0.12, temp: 130 },
  { nome: 'Appassionato', depth: 4, multipv: 6, caso: 0.05, temp: 70 },
  { nome: 'Circolo', depth: 6, skill: 5 },
  { nome: 'Esperto', depth: 8, skill: 9 },
  { nome: 'Maestro', depth: 11, skill: 14 },
  { nome: 'Campione', movetime: 1500, skill: 20 },
];

// Mossa dell'avversario al livello scelto (nei primi livelli sbaglia apposta).
export async function mossaAvversario(engine, fen, livello, legali) {
  const L = LIVELLI[livello - 1];
  if (L.caso && Math.random() < L.caso) return legali[Math.floor(Math.random() * legali.length)];
  const r = await engine.analizza(fen, L);
  if (!L.temp) return r.best;
  const righe = r.lines.filter(x => x && x.pv.length);
  if (!righe.length) return r.best;
  const val = x => (x.mate != null ? (x.mate > 0 ? 2000 : -2000) : x.cp);
  const top = Math.max(...righe.map(val));
  const pesi = righe.map(x => Math.exp((val(x) - top) / L.temp));
  let n = Math.random() * pesi.reduce((a, b) => a + b, 0);
  for (let i = 0; i < righe.length; i++) if ((n -= pesi[i]) <= 0) return righe[i].pv[0];
  return righe[0].pv[0];
}

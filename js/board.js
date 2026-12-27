// Scacchiera disegnata in SVG; si gioca toccando partenza e arrivo.
const FILES = 'abcdefgh';
const NS = 'http://www.w3.org/2000/svg';

export class Board {
  constructor(el, onTap) {
    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('viewBox', '0 0 320 320');
    this.svg.setAttribute('class', 'board');
    this.flip = false;
    this.svg.addEventListener('click', e => {
      const r = this.svg.getBoundingClientRect();
      let c = Math.floor((e.clientX - r.left) / r.width * 8);
      let y = Math.floor((e.clientY - r.top) / r.height * 8);
      if (c < 0 || c > 7 || y < 0 || y > 7) return;
      if (this.flip) { c = 7 - c; y = 7 - y; }
      onTap(FILES[c] + (8 - y));
    });
    el.replaceChildren(this.svg);
  }

  xy(sq) {
    let c = FILES.indexOf(sq[0]), y = 8 - +sq[1];
    if (this.flip) { c = 7 - c; y = 7 - y; }
    return [c * 40, y * 40];
  }

  draw(game, { sel, mosse = [], ultima, freccia, stelle = [] } = {}) {
    let h = '';
    for (let y = 0; y < 8; y++) for (let c = 0; c < 8; c++) {
      h += `<rect x="${c * 40}" y="${y * 40}" width="40" height="40" class="${(c + y) % 2 ? 'scura' : 'chiara'}"/>`;
    }
    const quad = (sq, cls) => { const [x, y] = this.xy(sq); return `<rect x="${x}" y="${y}" width="40" height="40" class="${cls}"/>`; };
    if (ultima) h += quad(ultima[0], 'ultima') + quad(ultima[1], 'ultima');
    if (sel) h += quad(sel, 'sel');
    if (game.inCheck()) {
      for (const row of game.board()) for (const p of row) if (p && p.type === 'k' && p.color === game.turn()) h += quad(p.square, 'scacco');
    }
    for (let i = 0; i < 8; i++) {
      const f = this.flip ? FILES[7 - i] : FILES[i], r = this.flip ? i + 1 : 8 - i;
      h += `<text x="${i * 40 + 37}" y="317" class="coord ${(i + 7) % 2 ? 'suScura' : 'suChiara'}" text-anchor="end">${f}</text>`;
      h += `<text x="2" y="${i * 40 + 9}" class="coord ${i % 2 ? 'suScura' : 'suChiara'}">${r}</text>`;
    }
    for (const s of stelle) { const [x, y] = this.xy(s); h += `<text x="${x + 20}" y="${y + 30}" class="stella" text-anchor="middle">⭐</text>`; }
    for (const row of game.board()) for (const p of row) {
      if (!p) continue;
      const [x, y] = this.xy(p.square);
      h += `<use href="pieces.svg#${p.color}${p.type}" x="${x}" y="${y}"/>`;
    }
    for (const to of mosse) {
      const [x, y] = this.xy(to);
      h += game.get(to) ? `<circle cx="${x + 20}" cy="${y + 20}" r="18" class="preda"/>` : `<circle cx="${x + 20}" cy="${y + 20}" r="6" class="punto"/>`;
    }
    if (freccia) {
      const [a, b] = freccia.map(s => this.xy(s).map(v => v + 20));
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const p = (d, s) => [b[0] - d * Math.cos(ang) - s * Math.sin(ang), b[1] - d * Math.sin(ang) + s * Math.cos(ang)];
      h += `<g class="freccia"><line x1="${a[0]}" y1="${a[1]}" x2="${p(12, 0)[0]}" y2="${p(12, 0)[1]}"/>` +
        `<polygon points="${[b, p(16, 10), p(16, -10)].join(' ')}"/></g>`;
    }
    this.svg.innerHTML = h;
  }
}

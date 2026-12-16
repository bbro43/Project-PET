// Story dialogue layout (F21, owner 16 Dec 2026): pages are laid out before they are shown, by the real pixel widths of
// the font that draws them. Nothing is squeezed, tightened or cut: a line that doesn't fit wraps, a page that doesn't fit
// becomes another A press. Each sentence starts on a new line and a page holds whole sentences where it can; a sentence
// that is wrapped is balanced over its lines (no single word left alone). Authored page breaks stay page breaks; a record
// marked `flow` is one paragraph (its stored pages were only a size limit).
//   layoutPages(pages, { measure(str) → px, maxW, lines = 3, askLast = false, flow = false }) → pages of lines

const ABBR = /(?:^|\s)(?:Mr|Mrs|Ms|Dr|St|vs)\.$/;
export function sentences(text) {
  const out = []; let cur = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    cur = cur ? cur + ' ' + word : word;
    if (/[.!?…]["'”’)]*$/.test(word) && !ABBR.test(cur)) { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out;
}

// greedy wrap of one sentence at width W; a word wider than W is broken by characters
function greedy(words, measure, W, space) {
  const lines = []; let line = '', lw = 0;
  for (let w of words) {
    let ww = measure(w);
    while (ww > W) { // a word too long for any line: break it where it must (never dropped)
      let k = w.length - 1; while (k > 1 && measure(w.slice(0, k)) > W) k--;
      if (line) { lines.push(line); line = ''; lw = 0; }
      lines.push(w.slice(0, k)); w = w.slice(k); ww = measure(w);
    }
    if (line && lw + space + ww > W) { lines.push(line); line = w; lw = ww; }
    else { line = line ? line + ' ' + w : w; lw = line === w ? ww : lw + space + ww; }
  }
  if (line) lines.push(line);
  return lines;
}

// the fewest lines, then the narrowest width that keeps that many (evenly balanced lines)
function wrapBalanced(text, measure, W, space) {
  const words = text.split(' ').filter(Boolean), base = greedy(words, measure, W, space);
  if (base.length < 2) return base;
  let lo = 1, hi = W, best = base;
  while (lo < hi) { const mid = (lo + hi) >> 1, t = greedy(words, measure, mid, space); if (t.length <= base.length && t.every(l => measure(l) <= mid || !l.includes(' '))) { best = t; hi = mid; } else lo = mid + 1; }
  return best;
}

export function layoutPages(pages, { measure, maxW, lines: per = 3, askLast = false, flow = false } = {}) {
  const space = Math.max(1, measure('a a') - 2 * measure('a'));
  const paras = flow ? [pages.flat().join(' ')] : pages.map(p => p.join(' '));
  const out = [];
  for (const para of paras.map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean)) {
    const S = sentences(para).map(s => wrapBalanced(s, measure, maxW, space));
    let page = [];
    for (const L of S) {
      if (page.length && page.length + L.length > per) { out.push(page); page = []; }
      if (L.length <= per) { page.push(...L); continue; }
      for (let i = 0; i < L.length; i += per) { const chunk = L.slice(i, i + per); if (i + per < L.length) out.push(chunk); else page = chunk; } // a sentence longer than a page: page by lines
    }
    if (page.length) out.push(page);
  }
  if (askLast && out.length && out[out.length - 1].length > per - 1) { const last = out.pop(); out.push(last.slice(0, per - 1)); out.push(last.slice(per - 1)); } // the Yes / No needs its line
  return out.length ? out : [['']];
}

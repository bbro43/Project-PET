// Dedicated gateway landings (Phase 4M, owner 22 Dec 2026): small platforms added to a few Net maps whose own layout has no
// square to spare for a gateway. Nothing is drawn by the app and no game graphics are shipped: each landing is a list of
// copies of the same map's own floor art (a platform, a piece of walkway) to an empty part of that map, made on the device
// when the map is decoded, plus the walls round it in the game's own wall shapes, so the game's own collision code runs on
// it like on any floor. Data: data/registry.json overworld.sources.*.landings["<group>-<map>"] (made by tools/landings.mjs).
//   copy: [x0, y0, x1, y1, dx, dy, up, down, top] — the floor rectangle (world units) to copy, where to (world units), how
//         many screen pixels above and below it belong to it (posts, the platform's side), top 1 = both map layers
//         (0: the floor layer alone, without what stands on it), 2 = its empty points too (an empty rectangle clears)
//   grow: [columns, rows] of empty tiles added on each side where the map has no room left
//   walls: [cell x, cell y, …shape types] — the wall shapes of a cell (0 height base, 8 high); no types = open floor
const u16 = (b, o) => b[o] | b[o + 1] << 8, u32 = (b, o) => (b[o] | b[o + 1] << 8 | b[o + 2] << 16 | b[o + 3] << 24) >>> 0;

// The art. rgba, pix and the two layers are the decoded map's (W × H). Every source is read before anything is written, so a
// copy never picks up another landing.
export function landingArt(L, { W, H, rgba, pix, layers }) {
  const cut = L.copy.map(([x0, y0, x1, y1, dx, dy, up = 0, down = 0, top = 0]) => {
    const X0 = Math.floor(x0 + y0 + W / 2), X1 = Math.ceil(x1 + y1 + W / 2), Y0 = Math.floor((y0 - x1) / 2 + H / 2) - up, Y1 = Math.ceil((y1 - x0) / 2 + H / 2) + down, px = [];
    for (let Y = Math.max(0, Y0); Y < Math.min(H, Y1); Y++) for (let X = Math.max(0, X0); X < Math.min(W, X1); X++) {
      const s = X + 0.5 - W / 2, t = 2 * (Y + 0.5 - H / 2); // world: x = (s − t') / 2, y = (s + t') / 2 for a point of the floor
      let inside = false; for (let k = -up; k <= down && !inside; k++) { const q = t - 2 * k, x = (s - q) / 2, y = (s + q) / 2; inside = x >= x0 && x < x1 && y >= y0 && y < y1; }
      if (!inside) continue;
      const i = Y * W + X, p = i * 4, a = layers[0][p + 3], b = top ? layers[1][p + 3] : 0; if (!a && !b && top < 2) continue;
      const c = l => l && !b || !l && !a ? -1 : layers[l][p] | layers[l][p + 1] << 8 | layers[l][p + 2] << 16;
      px.push(X, Y, c(0), c(1), !top && layers[1][p + 3] ? 255 : pix[i]);
    }
    return { px, dx: dx + dy, dy: (dy - dx) / 2 };
  });
  for (const { px, dx, dy } of cut) for (let i = 0; i < px.length; i += 5) {
    const X = px[i] + dx, Y = px[i + 1] + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const j = Y * W + X, p = j * 4, put = (B, v) => { B[p] = v & 255; B[p + 1] = v >> 8 & 255; B[p + 2] = v >> 16; B[p + 3] = v < 0 ? 0 : 255; };
    put(layers[0], px[i + 2]); put(layers[1], px[i + 3]); put(rgba, px[i + 3] >= 0 ? px[i + 3] : px[i + 2]); pix[j] = px[i + 4];
  }
}

// A tilemap with px empty columns left and right and py empty rows above and below (every layer).
export function growTiles(T, w, h, px, py, layers) {
  const W = w + 2 * px, H = h + 2 * py, out = new Uint8Array(W * H * 2 * layers);
  for (let l = 0; l < layers; l++) { // filled with the layer's own empty entry: the one it uses most (tile 0 isn't blank in every tileset)
    const n = new Map(); for (let i = 0; i < w * h; i++) { const e = u16(T, 2 * (l * w * h + i)); n.set(e, (n.get(e) || 0) + 1); }
    const e = [...n].sort((a, b) => b[1] - a[1])[0][0]; for (let i = 0; i < W * H; i++) { out[2 * (l * W * H + i)] = e & 255; out[2 * (l * W * H + i) + 1] = e >> 8; }
  }
  for (let l = 0; l < layers; l++) for (let y = 0; y < h; y++) out.set(T.subarray(2 * (l * w * h + y * w), 2 * (l * w * h + y * w + w)), 2 * (l * W * H + (y + py) * W + px));
  return out;
}

// The map's coordinate data (four sections: a count, then sorted (cell key, shape offset) pairs, then the shapes) rebuilt with
// the landings' walls in section 0. key(cx, cy): a cell's key in the grown map; move(k): an original key's. Returns
// { D, at: [four offsets] } for the game's collision code.
export function landingWalls(L, D, AT, key, move) {
  const changed = new Set(L.walls.map(([x, y]) => key(x, y))), parts = [], at = []; let end = 0;
  const w16 = (b, o, v) => { b[o] = v & 255; b[o + 1] = v >> 8; }, w32 = (b, o, v) => { w16(b, o, v & 0xFFFF); w16(b, o + 2, v >>> 16); };
  for (let s = 0; s < 4; s++) {
    const a = AT[s], n = u32(D, a), pairs = [];
    for (let i = 0; i < n; i++) { const k = move(u16(D, a + 4 + 4 * i)); if (s || !changed.has(k)) pairs.push([k, u32(D, a + 4 + u16(D, a + 6 + 4 * i))]); }
    if (!s) for (const [x, y, ...types] of L.walls) for (const t of types) pairs.push([key(x, y), (8 << 16 | t << 24) >>> 0]);
    pairs.sort((p, q) => p[0] - q[0]);
    const shapes = [...new Set(pairs.map(p => p[1]))], idx = new Map(shapes.map((v, i) => [v, i])), base = pairs.length * 4, out = new Uint8Array(4 + base + shapes.length * 4);
    w32(out, 0, pairs.length); pairs.forEach(([k, v], i) => { w16(out, 4 + 4 * i, k); w16(out, 6 + 4 * i, base + 4 * idx.get(v)); }); shapes.forEach((v, i) => w32(out, 4 + base + 4 * i, v));
    at.push(end); parts.push(out); end += out.length;
  }
  const all = new Uint8Array(end); parts.forEach((p, i) => all.set(p, at[i])); return { D: all, at };
}

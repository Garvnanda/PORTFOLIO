/** What a ray through a pile of triangles hits first. Boxes in boxes, split at the middle of the longer side. */
const LEAF = 4;

export class Rays {
  constructor(position, index) {
    this.p = position;
    const count = index.length / 3;
    this.index = index;
    this.order = Uint32Array.from({ length: count }, (_, i) => i);
    const mid = new Float64Array(count * 3);
    for (let t = 0; t < count; t++) for (let c = 0; c < 3; c++) mid[t * 3 + c] = (position[index[t * 3] * 3 + c] + position[index[t * 3 + 1] * 3 + c] + position[index[t * 3 + 2] * 3 + c]) / 3;
    this.box = [];
    this.kids = [];
    this.root = this.split(0, count, mid);
  }

  split(from, to, mid) {
    const id = this.kids.length;
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) {
      const v = this.p[this.index[this.order[i] * 3 + k] * 3 + c];
      if (v < b[c]) b[c] = v;
      if (v > b[c + 3]) b[c + 3] = v;
    }
    this.box.push(b);
    this.kids.push([from, to, true]);
    if (to - from <= LEAF) return id;
    const side = [0, 1, 2].reduce((m, c) => (b[c + 3] - b[c] > b[m + 3] - b[m] ? c : m), 0);
    const sorted = this.order.subarray(from, to).sort((x, y) => mid[x * 3 + side] - mid[y * 3 + side]);
    const half = from + (sorted.length >> 1);
    this.kids[id] = [this.split(from, half, mid), this.split(half, to, mid), false];
    return id;
  }

  /** @returns m to the nearest triangle, from either side of it, or Infinity if there is none within `far`. */
  first(o, d, far = Infinity) {
    const stack = [this.root];
    const inv = [1 / d.x, 1 / d.y, 1 / d.z];
    const at = [o.x, o.y, o.z];
    let best = far;
    let hit = false;
    while (stack.length) {
      const id = stack.pop();
      const b = this.box[id];
      let near = 0;
      let away = best;
      for (let c = 0; c < 3; c++) {
        const s = (b[c] - at[c]) * inv[c];
        const t = (b[c + 3] - at[c]) * inv[c];
        near = Math.max(near, Math.min(s, t));
        away = Math.min(away, Math.max(s, t));
      }
      if (near > away) continue;
      const [x, y, leaf] = this.kids[id];
      if (!leaf) {
        stack.push(x, y);
        continue;
      }
      for (let i = x; i < y; i++) {
        const t = this.meets(this.order[i] * 3, o, d);
        if (t >= 0 && t < best) [best, hit] = [t, true];
      }
    }
    return hit ? best : Infinity;
  }

  meets(t, o, d) {
    const { p, index } = this;
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
    const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const [hx, hy, hz] = [d.y * vz - d.z * vy, d.z * vx - d.x * vz, d.x * vy - d.y * vx];
    const det = ux * hx + uy * hy + uz * hz;
    if (Math.abs(det) < 1e-14) return -1;
    const [sx, sy, sz] = [o.x - p[a], o.y - p[a + 1], o.z - p[a + 2]];
    const u = (sx * hx + sy * hy + sz * hz) / det;
    if (u < 0 || u > 1) return -1;
    const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
    const v = (d.x * qx + d.y * qy + d.z * qz) / det;
    if (v < 0 || u + v > 1) return -1;
    return (vx * qx + vy * qy + vz * qz) / det;
  }
}

/** Growable buffers for building a shape. Free of the 3D library, so a background thread can use it without loading one. */
export class Shape {
  pos: number[] = []; nor: number[] = []; wall: number[] = []; idx: number[] = [];
  get count() { return this.pos.length / 3; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = -1, v = -1) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.wall.push(u, v); return this.count - 1; }
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, a, c, d); }
}

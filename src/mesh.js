import * as THREE from 'three'
import {
  SIZE,
  HEIGHT,
  WATER,
  GLASS,
  isPlant,
  GRASS,
  LEAF,
  opaque,
  hash,
  index,
  chunkOf,
  key,
} from './world.js'
import { sunX, sunZ } from './shadow.js'
import { tile, ROWS } from './textures.js'

const stride = SIZE * 3 * HEIGHT
const offset = (x, y, z) => x * HEIGHT + y + z * stride
const halo = new Uint8Array(stride * SIZE * 3)
const faces = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0], 0.9],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 0.68],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0], 0.77],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 0.85],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1], 1.03],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1], 0.56],
].map(([n, u, v, light]) => ({
  n,
  light,
  step: offset(...n),
  corners: [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([s, t]) => {
    const a = s * 2 - 1,
      b = t * 2 - 1
    const [x, y, z] = n.map((c, i) => (1 + c + a * u[i] + b * v[i]) / 2)
    return { x, y, z, s, t, du: a * offset(...u), dv: b * offset(...v) }
  }),
}))

class Geometry {
  positions = []
  tex = []
  tint = []
  indices = []
  quad(flip = false) {
    const a = this.positions.length / 3 - 4
    if (flip) this.indices.push(a, a + 1, a + 3, a + 1, a + 2, a + 3)
    else this.indices.push(a, a + 1, a + 2, a, a + 2, a + 3)
  }
  vertex(x, y, z, tile, s, t, light, shadow) {
    this.positions.push(x, y, z)
    // Normalized integer attributes keep the larger view radius affordable.
    this.tex.push(
      ((tile % 8) + 0.002 + s * 0.996) * (65535 / 8),
      (Math.floor(tile / 8) + 0.998 - t * 0.996) * (65535 / ROWS),
    )
    const intensity = light * 224
    this.tint.push(
      intensity * (1 - shadow * 0.36),
      intensity * (1 - shadow * 0.27),
      intensity * (1 - shadow * 0.1),
    )
  }
  finish() {
    if (!this.indices.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('uv', new THREE.Uint16BufferAttribute(this.tex, 2, true))
    g.setAttribute('tint', new THREE.Uint8BufferAttribute(this.tint, 3, true))
    g.setIndex(this.indices)
    return g
  }
}

const shadowRange = 12
const shadowWidth = Math.round(shadowRange * sunX)
const shadowDepth = Math.round(shadowRange * -sunZ)
function inShade(p, y) {
  for (let i = 1; i <= shadowRange && y + i < HEIGHT; i++) {
    if (opaque(halo[p + offset(Math.round(i * sunX), i, Math.round(i * sunZ))])) return 1
  }
  return 0
}

function plant(g, id, x, y, z, shade) {
  for (const sign of [-1, 1]) {
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      g.vertex(x + 0.5 + (s - 0.5) * sign, y + t, z + s, id, s, t, t ? 1.1 : 0.78, shade)
    }
    g.quad()
  }
}

// Copy the nine chunks to a scratch array once, keeping neighbour, shadow
// and corner occlusion lookups in the hot loop to simple integer offsets.
export function meshChunk(world, cx, cz) {
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const neighbour = world.load(cx + i - 1, cz + j - 1)
      for (let z = 0; z < SIZE; z++) {
        const start = index(0, 0, z)
        halo.set(neighbour.subarray(start, start + SIZE * HEIGHT), offset(i * SIZE, 0, j * SIZE + z))
      }
    }
  const land = new Geometry(),
    liquid = new Geometry(),
    plants = new Geometry()
  for (let lx = 0; lx < SIZE; lx++)
    for (let lz = 0; lz < SIZE; lz++) {
      const x = cx * SIZE + lx,
        z = cz * SIZE + lz,
        base = offset(lx + SIZE, 0, lz + SIZE)
      const variation = 0.95 + hash(x, z, 83) * 0.09
      let high = HEIGHT - 1
      while (high > 0 && !halo[base + high]) high--
      for (let y = high; y >= 0; y--) {
        const p = base + y,
          id = halo[p]
        if (!id) continue
        if (isPlant(id)) {
          plant(plants, id, x, y, z, inShade(p, y))
          continue
        }
        const water = id === WATER,
          g = water || id === GLASS ? liquid : land
        let shade
        for (const { n, step, light, corners } of faces) {
          if (n[1] === -1 && y === 0) continue
          const q = p + step,
            next = y === HEIGHT - 1 && n[1] === 1 ? 0 : halo[q]
          if (opaque(next) || next === id || (water && next === GLASS)) continue
          shade ??= inShade(p, y)
          const tex = tile(id, n[1])
          const brightness = light * (id === GRASS || id === LEAF ? variation : 1)
          let diagonal = 0
          for (const c of corners) {
            const a = opaque(halo[q + c.du]),
              b = opaque(halo[q + c.dv])
            const occlusion =
              water || y >= HEIGHT - 1
                ? 0
                : a && b
                  ? 3
                  : Number(a) + Number(b) + Number(opaque(halo[q + c.du + c.dv]))
            diagonal += (c.s === c.t ? 1 : -1) * occlusion
            const dy = water && c.y && halo[p + 1] !== WATER ? 0.85 : c.y
            g.vertex(
              x + c.x,
              y + dy,
              z + c.z,
              tex,
              c.s,
              c.t,
              brightness * (1 - occlusion * 0.115),
              shade,
            )
          }
          g.quad(diagonal > 0)
        }
      }
    }
  return [land.finish(), liquid.finish(), plants.finish()]
}

export class Landscape {
  loaded = new Map()
  pending = []
  constructor(scene, world, materials, radius) {
    Object.assign(this, { scene, world, materials, radius })
  }
  remove(k) {
    const group = this.loaded.get(k)
    if (!group) return
    for (const child of group.children) child.geometry.dispose()
    this.scene.remove(group)
    this.loaded.delete(k)
  }
  build(cx, cz) {
    const k = key(cx, cz)
    this.remove(k)
    const group = new THREE.Group()
    meshChunk(this.world, cx, cz).forEach((geo, i) => {
      if (!geo) return
      const mesh = new THREE.Mesh(geo, this.materials[i])
      if (i === 2) group.userData.plants = mesh
      group.add(mesh)
    })
    this.setDetail(group, cx, cz)
    this.scene.add(group)
    this.loaded.set(k, group)
  }
  setDetail(group, cx, cz) {
    const plants = group.userData.plants
    if (plants) plants.visible = Math.hypot(cx - this.cx, cz - this.cz) <= 6
  }
  refresh(x, z) {
    // An edit affects adjoining faces and the shadow cast towards -X, +Z.
    for (let i = chunkOf(x - shadowWidth); i <= chunkOf(x + 1); i++)
      for (let j = chunkOf(z - 1); j <= chunkOf(z + shadowDepth); j++) {
        if (this.loaded.has(key(i, j))) this.build(i, j)
      }
  }
  // Keep fog just inside the next unfinished ring during initial loading.
  get visibleRadius() {
    const next = this.pending.at(-1)
    return next ? Math.sqrt(next[2]) : this.radius
  }
  update(x, z, initial = false) {
    const cx = chunkOf(x),
      cz = chunkOf(z),
      r = this.radius
    if (cx !== this.cx || cz !== this.cz || r !== this.prevRadius) {
      this.cx = cx
      this.cz = cz
      this.prevRadius = r
      this.pending.length = 0
      const targets = new Set()
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          const distance = i * i + j * j
          if (distance > r * r) continue
          const k = key(cx + i, cz + j)
          targets.add(k)
          const group = this.loaded.get(k)
          if (group) this.setDetail(group, cx + i, cz + j)
          else this.pending.push([cx + i, cz + j, distance])
        }
      this.pending.sort((a, b) => b[2] - a[2])
      for (const k of this.loaded.keys()) if (!targets.has(k)) this.remove(k)
      for (const k of this.world.chunks.keys()) {
        const [i, j] = k.split(',').map(Number)
        if (Math.hypot(i - cx, j - cz) > r + 2) this.world.chunks.delete(k)
      }
    }
    const deadline = performance.now() + (initial ? 85 : 6)
    while (this.pending.length && (performance.now() < deadline || this.pending.at(-1)[2] <= 4)) {
      const [i, j] = this.pending.pop()
      this.build(i, j)
    }
  }
}

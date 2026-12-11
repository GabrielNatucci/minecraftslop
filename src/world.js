// Coordinates refer to the lower corner of a block. Y increases upwards.
export const SIZE = 16,
  HEIGHT = 96,
  SEA = 8
export const AIR = 0,
  GRASS = 1,
  DIRT = 2,
  ROCK = 3,
  LOG = 4,
  PLANK = 5,
  LEAF = 6,
  SAND = 7,
  BRICK = 8,
  GLASS = 9,
  CRYSTAL = 10,
  WATER = 11,
  BLOSSOM = 12,
  PINE = 13,
  SNOW = 14,
  BEDROCK = 15,
  HERB = 16,
  DAISY = 17,
  POPPY = 18,
  BUTTERCUP = 19,
  LAVENDER = 20,
  MASONRY = 21,
  GRANITE = 22,
  MARBLE = 23,
  BASALT = 24,
  WALNUT = 25,
  BIRCH = 26,
  COPPER = 27,
  ROOF = 28,
  GOLD = 29,
  LANTERN = 30,
  MOSS = 31,
  ICE = 32,
  OBSIDIAN = 33,
  RED = 34,
  YELLOW = 35,
  TURQUOISE = 36,
  BLUE = 37,
  BOOKS = 38,
  CRATE = 39,
  BAMBOO = 40,
  STRAW = 41,
  PARQUET = 42,
  PAVERS = 43,
  SANDSTONE = 44,
  SLATE = 45,
  TERRACOTTA = 46,
  MOSAIC = 47,
  SILVER = 48,
  EMERALD = 49,
  RUBY = 50,
  SAPPHIRE = 51,
  QUARTZ = 52,
  PINK = 53,
  ORANGE = 54,
  VIOLET = 55,
  GREEN = 56,
  BLACK = 57

// Keep the saved world IDs independent of hotbar order.
export const palette = [
  [GRASS, 'Grama'],
  [DIRT, 'Terra'],
  [ROCK, 'Pedra'],
  [LOG, 'Tronco'],
  [PLANK, 'Tábuas'],
  [LEAF, 'Folhas'],
  [SAND, 'Areia'],
  [BRICK, 'Tijolos'],
  [GLASS, 'Vidro'],
  [CRYSTAL, 'Ametista'],
  [MASONRY, 'Pedra talhada'],
  [GRANITE, 'Granito'],
  [MARBLE, 'Mármore'],
  [BASALT, 'Basalto'],
  [WALNUT, 'Nogueira'],
  [BIRCH, 'Bétula'],
  [COPPER, 'Cobre'],
  [ROOF, 'Telhas'],
  [GOLD, 'Ouro'],
  [LANTERN, 'Lanterna'],
  [SNOW, 'Neve'],
  [BLOSSOM, 'Cerejeira'],
  [PINE, 'Pinheiro'],
  [MOSS, 'Musgo'],
  [ICE, 'Gelo'],
  [OBSIDIAN, 'Obsidiana'],
  [RED, 'Lã vermelha'],
  [YELLOW, 'Lã amarela'],
  [TURQUOISE, 'Lã turquesa'],
  [BLUE, 'Lã azul'],
  [BOOKS, 'Estante'],
  [CRATE, 'Caixote'],
  [BAMBOO, 'Bambu'],
  [STRAW, 'Feno'],
  [PARQUET, 'Tacos'],
  [PAVERS, 'Calçamento'],
  [SANDSTONE, 'Arenito'],
  [SLATE, 'Ardósia'],
  [TERRACOTTA, 'Terracota'],
  [MOSAIC, 'Mosaico'],
  [SILVER, 'Prata'],
  [EMERALD, 'Esmeralda'],
  [RUBY, 'Rubi'],
  [SAPPHIRE, 'Safira'],
  [QUARTZ, 'Quartzo'],
  [PINK, 'Lã rosa'],
  [ORANGE, 'Lã laranja'],
  [VIOLET, 'Lã lilás'],
  [GREEN, 'Lã verde'],
  [BLACK, 'Lã preta'],
]
export const isPlant = (id) => id >= HERB && id <= LAVENDER
export const solid = (id) => id > AIR && id !== WATER && !isPlant(id)
export const opaque = (id) => solid(id) && id !== GLASS
export const chunkOf = (n) => Math.floor(n / SIZE)
export const key = (cx, cz) => cx + ',' + cz
export const index = (x, y, z) => ((z & 15) * SIZE + (x & 15)) * HEIGHT + y

export function hash(x, z, salt = 0) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(salt, 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
const fade = (t) => t * t * (3 - 2 * t)
const smooth = (t) => fade(Math.min(1, Math.max(0, t)))
const mix = (a, b, t) => a + (b - a) * t
function noise(x, z, s, seed) {
  x /= s
  z /= s
  const a = Math.floor(x),
    b = Math.floor(z),
    u = fade(x - a)
  return mix(
    mix(hash(a, b, seed), hash(a + 1, b, seed), u),
    mix(hash(a, b + 1, seed), hash(a + 1, b + 1, seed), u),
    fade(z - b),
  )
}

export function terrain(x, z) {
  const d = 0.37 * x - 0.929 * z,
    r = 0.929 * x + 0.37 * z
  const river =
    1 + 11 * Math.sin((d - 23) / 10) + 15 * Math.sin((d - 23) / 31) + 7 * (noise(x, z, 13, 31) - 0.5)
  // Beyond the starting valley, warp successive river beds independently.
  const bend = 78 * (noise(x, z, 140, 52) - 0.5) * smooth((Math.abs(r) - 95) / 100)
  const across = r - river + bend
  const bank = Math.abs(across - Math.round(across / 260) * 260) - 6.4 - 4 * noise(x, z, 23, 75)
  const hill = 2 + 9 * noise(x, z, 32, 14) + 4 * noise(x, z, 14, 5)
  const mountains = smooth((noise(x, z, 68, 47) - 0.42) * 2.2)
  const ridge = 13 + 17 * noise(x, z, 23, 35) + 6 * noise(x, z, 7, 56)
  const crags = mountains * ridge * smooth((Math.hypot(x, z) - 39) / 48)
  const detail = (noise(x, z, 5, 70) - 0.5) * 1.6 + (hash(x, z, 365) - 0.5) * 0.36
  const delta =
    bank < 0
      ? Math.max(-4, bank * 0.63)
      : Math.min(1, bank * 0.33) + smooth(bank / 18) * hill + crags * smooth(bank / 12)
  // Blend a flat lookout into the valley around the starting point.
  const lookout = z === -4 && x >= -1 && x <= 1
  const blend = smooth((Math.hypot(x - 1, z - 1) - 3.85) / 3.8)
  const h = lookout ? 17 : Math.floor(mix(17.2, SEA + delta + detail, blend))
  const top =
    h <= SEA + noise(x, z, 9, 20) * 1.65
      ? SAND
      : h > 34 + noise(x, z, 12, 1) * 5
        ? SNOW
        : h > 24 + noise(x, z, 9, 21) * 8
          ? ROCK
          : GRASS
  return { h, top }
}

// Each tree belongs to one cell of a jittered grid. Neighbouring chunks also
// consider the cell so crowns crossing a boundary are independent of load order.
function trees(x0, z0, put) {
  for (let a = Math.floor((x0 - 3) / 5); a <= Math.floor((x0 + SIZE + 2) / 5); a++) {
    for (let b = Math.floor((z0 - 3) / 5); b <= Math.floor((z0 + SIZE + 2) / 5); b++) {
      const x = a * 5 + Math.floor(hash(a, b, 7) * 4),
        z = b * 5 + Math.floor(hash(a, b, 9) * 4)
      if (
        x * x + z * z < 36 ||
        (Math.abs(0.929 * x + 0.37 * z) < 10 && -z > 0 && -z < 18) ||
        hash(a, b, 35) > 0.12 + noise(x, z, 26, 25) * 0.51
      )
        continue
      const { top, h } = terrain(x, z)
      if (top !== GRASS) continue
      const type = hash(x, z, 43)
      const leaf = h > 21 || type < 0.18 ? PINE : type > 0.89 ? BLOSSOM : LEAF
      plant(x, h, z, leaf, 4 + Math.floor(hash(a, b, 20) * 3), put)
    }
  }
}

function plant(x, h, z, leaf, height, put) {
  const pine = leaf === PINE
  const crown = h + height
  for (let dy = -2; dy <= (pine ? 4 : 1); dy++) {
    const radius = pine ? [2, 2, 1, 2, 1, 1, 0][dy + 2] : [2, 2, 2, 1][dy + 2]
    for (let i = -radius; i <= radius; i++)
      for (let j = -radius; j <= radius; j++) {
        const edge = Math.abs(i) + Math.abs(j)
        if (edge > radius && (pine || edge === 4 || hash(x + i, z + j, dy + 85) < 0.33)) continue
        put(x + i, crown + dy, z + j, leaf)
      }
  }
  for (let y = h; y < crown; y++) put(x, y, z, LOG)
}

export function generate(cx, cz) {
  const data = new Uint8Array(SIZE * SIZE * HEIGHT)
  const x0 = cx * SIZE,
    z0 = cz * SIZE
  for (let x = x0; x < x0 + SIZE; x++)
    for (let z = z0; z < z0 + SIZE; z++) {
      const p = index(x, 0, z)
      const { h, top } = terrain(x, z)
      data[p] = BEDROCK
      data.fill(ROCK, p + 1, p + h - 3)
      data.fill(top === GRASS ? DIRT : top, p + Math.max(1, h - 3), p + h - 1)
      data[p + h - 1] = top
      if (h < SEA) data.fill(WATER, p + h, p + SEA)

      if (top === GRASS && hash(x, z, 18) < 0.15) {
        const flower = hash(x, z, 32)
        data[p + h] =
          flower < 0.7
            ? HERB
            : flower < 0.8
              ? DAISY
              : flower < 0.88
                ? POPPY
                : flower < 0.96
                  ? BUTTERCUP
                  : LAVENDER
      }
      if (z === -4 && x === 0) data[p + h] = DAISY
      if (z === -4 && x === -1) data[p + h] = POPPY
      if (z === -3 && x === 3) data[p + h] = HERB
    }
  trees(x0, z0, (x, y, z, id) => {
    if (chunkOf(x) !== cx || chunkOf(z) !== cz) return
    const p = index(x, y, z)
    if (!solid(data[p]) || id === LOG) data[p] = id
  })
  return data
}

export class World {
  constructor(storage, onError = () => {}) {
    this.chunks = new Map()
    this.changes = new Map()
    this.storage = storage
    this.onError = onError
  }
  load(cx, cz) {
    const k = key(cx, cz)
    let data = this.chunks.get(k)
    if (data) return data
    data = generate(cx, cz)
    let edits = this.changes.get(k)
    if (!edits && this.storage) {
      try {
        edits = JSON.parse(this.storage.getItem('cubora.v1.' + k))
      } catch {
        this.onError()
      }
    }
    if (edits) {
      this.changes.set(k, edits)
      for (const [p, id] of Object.entries(edits)) data[p] = id
    }
    this.chunks.set(k, data)
    return data
  }
  get(x, y, z) {
    if (y < 0 || y >= HEIGHT) return AIR
    return this.load(chunkOf(x), chunkOf(z))[index(x, y, z)]
  }
  set(x, y, z, id) {
    if (y <= 0 || y >= HEIGHT) return false
    const cx = chunkOf(x),
      cz = chunkOf(z),
      k = key(cx, cz)
    const data = this.load(cx, cz)
    const edits = this.changes.get(k) ?? {}
    const p = index(x, y, z)
    edits[p] = data[p] = id
    if (!solid(id) && y + 1 < HEIGHT && isPlant(data[p + 1])) edits[p + 1] = data[p + 1] = AIR
    this.changes.set(k, edits)
    try {
      this.storage?.setItem('cubora.v1.' + k, JSON.stringify(edits))
    } catch {
      this.onError()
    }
    return true
  }
}

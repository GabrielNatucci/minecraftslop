import test from 'node:test'
import assert from 'node:assert/strict'
import {
  World,
  palette,
  solid,
  AIR,
  GLASS,
  GRASS,
  BRICK,
  BEDROCK,
  WATER,
  HEIGHT,
  SEA,
  SIZE,
  chunkOf,
  index,
  generate,
} from '../src/world.js'
import { Player } from '../src/player.js'
import { Landscape, meshChunk } from '../src/mesh.js'
import { Scene } from 'three'
import { ROWS } from '../src/textures.js'
import { restoreOrder, equip } from '../src/inventory.js'

test('o mundo é determinístico e mantém a base sob o rio', () => {
  assert.deepEqual(generate(-13, 108), generate(-13, 108))
  assert.notDeepEqual(generate(-13, 108), generate(-12, 108))
  const water = generate(0, -2)
  let river = false
  for (let x = 0; x < SIZE; x++)
    for (let z = 0; z < SIZE; z++) {
      assert.equal(water[index(x, 0, z)], BEDROCK)
      if (water[index(x, SEA - 1, z)] === WATER) river = true
    }
  assert.ok(river)
})
test('as edições atravessam o zero e sobrevivem ao descarregamento e à recarga', () => {
  const data = new Map()
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }
  const world = new World(storage)
  for (const x of [-17, -16, -1, 0, 15, 16]) {
    assert.equal(chunkOf(x), Math.floor(x / 16))
    world.set(x, 70, -1, GLASS)
    world.set(x, 2, -1, AIR)
  }
  world.chunks.clear()
  for (const loaded of [world, new World(storage)]) {
    for (const x of [-17, -16, -1, 0, 15, 16]) {
      assert.equal(loaded.get(x, 70, -1), GLASS)
      assert.equal(loaded.get(x, 2, -1), AIR)
    }
    assert.equal(loaded.get(1, 70, -1), AIR)
    assert.equal(loaded.set(0, 0, 0, AIR), false)
    assert.equal(loaded.set(0, HEIGHT, 0, GRASS), false)
  }
})
test('a mira alcança a face correta sem permitir um bloco dentro do jogador', () => {
  const world = new World()
  const player = new Player(world)
  player.x = -0.5
  player.y = 70
  player.z = 1.5
  player.yaw = player.pitch = 0
  world.set(-1, 71, -8, GRASS)
  assert.equal(player.target(), null)
  world.set(-1, 71, -1, GRASS)
  assert.deepEqual(player.target(), { x: -1, y: 71, z: -1, side: [-1, 71, 0], distance: 1.5 })
  assert.deepEqual(player.edit(true, BRICK), { x: -1, y: 71, z: 0 })
  assert.equal(world.get(-1, 71, 0), BRICK)
  assert.equal(player.edit(true, BRICK), null)
  assert.deepEqual(player.edit(false), { x: -1, y: 71, z: 0 })
  assert.equal(world.get(-1, 71, 0), AIR)
})
test('voo, colisão e aterrissagem', () => {
  const world = new World()
  const p = new Player(world)
  const tick = (code, n) => {
    for (let i = 0; i < n; i++) p.update(1 / 120, new Set([code]), { x: 0, y: 0 })
  }
  const ground = p.y
  p.toggleFlight()
  tick('Space', 120)
  assert.ok(p.y > ground + 8)
  world.set(2, Math.floor(p.y + 1), -2, BRICK)
  p.yaw = 0
  tick('KeyD', 30)
  assert.ok(p.x < 1.701)
  p.toggleFlight()
  tick('', 240)
  assert.ok(p.grounded && Math.abs(ground - p.y) < 0.001)
})
test('uma face interna desaparece e volta na borda entre duas regiões', () => {
  const world = new World()
  world.set(15, 65, 4, BRICK)
  const count = () => meshChunk(world, 0, 0)[0].index.count
  const before = count()
  world.set(16, 65, 4, GRASS)
  assert.equal(count(), before - 6)
  world.set(16, 65, 4, AIR)
  assert.equal(count(), before)
})
test('ao viajar, as regiões distantes saem da memória e a construção volta', () => {
  const world = new World()
  const landscape = new Landscape(new Scene(), world, [], 3)
  world.set(0, 70, 0, BRICK)
  landscape.update(0, 0)
  landscape.update(-4000, 1800)
  assert.ok(!world.chunks.has('0,0'))
  assert.ok(!landscape.loaded.has('0,0'))
  landscape.update(0, 0)
  assert.equal(world.get(0, 70, 0), BRICK)
  assert.ok(landscape.loaded.has('0,0'))
})

test('os 50 blocos da barra são sólidos, têm IDs únicos e mantêm a textura na malha', () => {
  const ids = palette.map(([id]) => id)
  assert.equal(ids.length, 50)
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual(ids.slice(0, 10), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  const world = new World()
  for (const [i, id] of ids.entries()) {
    assert.ok(solid(id))
    const x = (i % 8) * 2,
      z = Math.floor(i / 8) * 2
    world.set(x, 70, z, id)
    world.set(x, 69, z, BRICK)
    world.set(x, 69, z, AIR)
    assert.equal(world.get(x, 70, z), id)
  }
  const tiles = new Set()
  for (const geometry of meshChunk(world, 0, 0)) {
    if (!geometry) continue
    const { position, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) < 70) continue
      tiles.add(Math.floor(uv.getX(i) * 8) + Math.floor(uv.getY(i) * ROWS) * 8)
    }
  }
  for (const id of ids) assert.ok(tiles.has(id), 'Textura ausente para o bloco ' + id)
})

test('o alcance longo carrega regiões distantes e libera as malhas ao reduzir o raio', () => {
  const world = new World()
  const landscape = new Landscape(new Scene(), world, [], 12)
  do landscape.update(0, 0, true)
  while (landscape.pending.length)
  assert.ok(landscape.loaded.has('0,-12'))
  assert.equal(landscape.visibleRadius, 12)
  landscape.radius = 4
  landscape.update(0, 0)
  assert.equal(landscape.visibleRadius, 4)
  assert.ok(!landscape.loaded.has('0,-12'))
  assert.ok(!world.chunks.has('0,-12'))
})

test('o inventário troca posições e restaura a barra sem perder blocos', () => {
  const order = restoreOrder()
  const [id] = order.at(-1)
  equip(order, 2, id)
  assert.equal(order[2][0], id)
  assert.equal(order.at(-1)[0], palette[2][0])
  assert.deepEqual(restoreOrder(JSON.parse(JSON.stringify(order.map(([block]) => block)))), order)
  assert.deepEqual(restoreOrder([1, 1, 255]), palette)
})

test('Ctrl e R aceleram a mesma passada lateral', () => {
  const speed = (key) => {
    const p = new Player(new World())
    p.y = 70
    p.yaw = 0
    p.update(1 / 120, new Set([key, 'KeyD']), { x: 0, y: 0 })
    return p.strafe
  }
  assert.ok(speed('ControlLeft') > speed('') * 1.7)
  assert.equal(speed('ControlLeft'), speed('KeyR'))
})

test('Shift + W corre no chão, Shift desce no voo e R acelera nos dois modos', () => {
  function move(flying, ...keys) {
    const p = new Player(new World())
    p.yaw = 0
    if (flying) {
      p.y = 70
      p.toggleFlight()
    }
    p.update(1 / 120, new Set(['KeyW', ...keys]), { x: 0, y: 0 })
    return p
  }
  const walk = move(false)
  const run = move(false, 'ShiftLeft')
  assert.ok(run.forward > walk.forward * 1.7)
  assert.equal(run.forward, move(false, 'KeyR').forward)
  assert.equal(run.forward, move(false, 'ShiftRight').forward)
  const fly = move(true)
  const descend = move(true, 'ShiftLeft')
  assert.ok(descend.vy < 0)
  assert.equal(descend.forward, fly.forward)
  assert.ok(move(true, 'KeyR').forward > fly.forward * 1.7)
})

test('uma parede encurta a câmera e bloqueia a interação pela lateral', () => {
  const world = new World(),
    p = new Player(world)
  p.x = p.z = 0.5
  p.y = 70
  assert.equal(p.cameraClearance(0, 0, 4), 1)
  world.set(0, 71, 2, BRICK)
  assert.ok(p.cameraClearance(0, 0, 4) < 0.38)
  const ray = { origin: [1.5, 71.65, 3], direction: [0, 0, -1] }
  world.set(1, 71, -4, BRICK)
  assert.equal(p.target(8, ray).z, -4)
  world.set(0, 71, -1, BRICK)
  assert.equal(p.target(8, ray), null)
  world.set(0, 71, -1, AIR)
  assert.equal(p.target(2, ray), null)
})

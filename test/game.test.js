import test from 'node:test'
import assert from 'node:assert/strict'
import {
  World,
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
  assert.deepEqual(player.target(), { x: -1, y: 71, z: -1, side: [-1, 71, 0] })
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

import { HEIGHT, WATER, terrain, solid, AIR } from './world.js'

const R = 0.3,
  H = 1.81
const floor = Math.floor
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
export class Player {
  constructor(world) {
    this.world = world
    this.thirdPerson = false
    this.reset()
  }
  reset() {
    this.x = 1.5
    this.z = -1.15
    this.y = terrain(1, -2).h
    this.pitch = -0.208
    this.yaw = -0.32
    this.speed = this.vy = this.forward = this.strafe = 0
    this.flying = this.grounded = false
    while (this.collides() && this.y < HEIGHT) this.y++
  }
  look(dx, dy) {
    this.yaw -= dx
    this.pitch = clamp(this.pitch - dy, -Math.PI / 2 + 0.001, Math.PI / 2 - 0.001)
  }
  inside(x, y, z) {
    return (
      this.x + R > x &&
      this.x - R < x + 1 &&
      this.z + R > z &&
      this.z - R < z + 1 &&
      this.y + H > y &&
      this.y < y + 1
    )
  }
  collides() {
    for (let x = floor(this.x - R); x <= floor(this.x + R); x++)
      for (let z = floor(this.z - R); z <= floor(this.z + R); z++)
        for (let y = floor(this.y); y <= floor(this.y + H); y++)
          if (solid(this.world.get(x, y, z))) return true
    return false
  }
  move(axis, d) {
    if (d === 0) return
    this[axis] += d
    if (!this.collides()) return
    const vertical = axis === 'y'
    const size = vertical ? (d > 0 ? H : 0) : R
    const edge = this[axis] + Math.sign(d) * size
    this[axis] = d > 0 ? floor(edge) - size - 0.00001 : floor(edge) + 1 + size + 0.00001
    if (vertical) {
      this.grounded = d < 0
      this.vy = 0
    }
  }
  toggleFlight() {
    this.flying = !this.flying
    this.vy = 0
  }
  update(dt, keys, stick) {
    const f = +keys.has('KeyW') - keys.has('KeyS') - stick.y
    const r = +keys.has('KeyD') - keys.has('KeyA') + stick.x
    const scale = Math.max(1, Math.hypot(f, r))
    const swim = this.world.get(floor(this.x), floor(this.y + 0.95), floor(this.z)) === WATER
    const shift = keys.has('ShiftLeft') || keys.has('ShiftRight')
    const sprint =
      (!this.flying && shift) || keys.has('KeyR') || keys.has('ControlLeft') || keys.has('ControlRight')
    const speed = (sprint ? 1.75 : 1) * (this.flying ? 9 : swim ? 3 : 5.3)
    const oldX = this.x,
      oldZ = this.z
    const jump = keys.has('Space')
    if (this.flying) this.vy = (+jump - shift) * speed
    else if (swim) this.vy = jump ? 8.2 : -1.9
    else if (jump && this.grounded) this.vy = 8.7
    else this.vy = Math.max(-35, this.vy - 25 * dt)
    const s = Math.sin(this.yaw),
      c = Math.cos(this.yaw)
    this.move('x', ((r * c - f * s) * speed * dt) / scale)
    this.move('z', ((-f * c - r * s) * speed * dt) / scale)
    // Derive animation from actual displacement, including sliding along walls.
    const dx = (this.x - oldX) / dt,
      dz = (this.z - oldZ) / dt
    this.forward = -s * dx - c * dz
    this.strafe = c * dx - s * dz
    this.speed = Math.hypot(dx, dz)
    this.grounded = false
    this.move('y', this.vy * dt)
    this.y = clamp(this.y, 1, HEIGHT + 18)
  }
  // Sweep a small volume behind the eye so even the corners of the camera
  // stay clear of walls. The camera falls back to the eye in tight spaces.
  cameraClearance(dx, dy, dz) {
    const steps = Math.ceil(Math.hypot(dx, dy, dz) / 0.1)
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const x = this.x + dx * t,
        y = this.y + 1.65 + dy * t,
        z = this.z + dz * t
      for (let a = floor(x - 0.12); a <= floor(x + 0.12); a++)
        for (let b = floor(y - 0.12); b <= floor(y + 0.12); b++)
          for (let c = floor(z - 0.12); c <= floor(z + 0.12); c++)
            if (solid(this.world.get(a, b, c))) return (i - 1) / steps
    }
    return 1
  }
  target(reach = 8, cameraRay = null) {
    const p = [this.x, this.y + 1.65, this.z]
    if (cameraRay) {
      // Trace the center of the screen, then validate the interaction from
      // the player's eye. Looking over a wall must not extend the reach.
      const { origin, direction } = cameraRay
      const hit = this.raycast(origin, direction, reach + 5)
      if (!hit) return null
      const toHit = origin.map((n, i) => n + direction[i] * (hit.distance + 0.0001) - p[i])
      const distance = Math.hypot(...toHit)
      if (distance > reach || distance === 0) return null
      const visible = this.raycast(
        p,
        toHit.map((n) => n / distance),
        distance + 0.0001,
      )
      return visible && visible.x === hit.x && visible.y === hit.y && visible.z === hit.z ? hit : null
    }
    const v = [
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    ]
    return this.raycast(p, v, reach)
  }
  // Traverse cells in order of the next grid plane crossed by the sight line.
  raycast(p, v, reach) {
    const cell = p.map(floor),
      step = v.map(Math.sign)
    const delta = v.map((n) => Math.abs(1 / n))
    const next = v.map((n, i) => (n === 0 ? Infinity : ((n > 0 ? cell[i] + 1 : cell[i]) - p[i]) / n))
    while (true) {
      const axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2
      if (next[axis] > reach) return null
      const distance = next[axis]
      const side = [...cell]
      cell[axis] += step[axis]
      next[axis] += delta[axis]
      const [x, y, z] = cell
      if (solid(this.world.get(x, y, z))) return { x, y, z, side, distance }
    }
  }
  edit(place, id, target = this.target()) {
    if (!target) return null
    const [x, y, z] = place ? target.side : [target.x, target.y, target.z]
    if (place && (this.inside(x, y, z) || solid(this.world.get(x, y, z)))) return null
    return this.world.set(x, y, z, place ? id : AIR) ? { x, y, z } : null
  }
}

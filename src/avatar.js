import * as THREE from 'three'

function joint(parent, x, y, z) {
  const node = new THREE.Object3D()
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

// The local joint hierarchy drives both the visible explorer and its shadow.
export function createAvatar(hand) {
  const parts = []
  function box(parent, color, x, y, z, w, h, d) {
    const node = joint(parent, x, y, z)
    node.scale.set(w, h, d)
    parts.push({ node, color })
    return node
  }
  const root = new THREE.Object3D()
  const hips = joint(root, 0, 0.77, 0)
  const chest = joint(hips, 0, 0, 0)
  const head = joint(chest, 0, 0.56, 0)
  const teal = 0x209998,
    dark = 0x114d5a,
    ink = 0x192534,
    blue = 0x344465
  const amber = 0xffaf27,
    orange = 0xe6662a,
    leather = 0x874326,
    trim = 0x522e29
  const hair = 0x452829,
    skin = 0xcf8450
  // A broad jacket, square sleeves and boots share the same block grid.
  // Keep joint pivots unscaled so the hands still follow the elbows.
  const shoulder = 0.395,
    hip = 0.135
  box(chest, teal, 0, 0.29, 0, 0.535, 0.55, 0.33)
  box(chest, dark, 0, 0.065, 0, 0.54, 0.12, 0.335)
  box(chest, trim, 0, 0.12, 0, 0.55, 0.067, 0.345)
  box(chest, amber, 0, 0.12, -0.18, 0.105, 0.067, 0.025)
  box(chest, orange, 0, 0.54, 0, 0.55, 0.106, 0.38)
  box(chest, amber, 0, 0.58, 0.012, 0.56, 0.085, 0.39)
  // Leather daypack with a rolled blanket and brass fasteners.
  box(chest, trim, 0, 0.3, 0.203, 0.43, 0.405, 0.176)
  box(chest, leather, 0, 0.28, 0.25, 0.397, 0.335, 0.15)
  box(chest, 0xbe6a34, 0, 0.375, 0.325, 0.408, 0.14, 0.05)
  box(chest, trim, 0, 0.3, 0.355, 0.09, 0.14, 0.02)
  box(chest, amber, 0, 0.3, 0.37, 0.062, 0.06, 0.02)
  box(chest, 0x73d1b6, 0, 0.51, 0.265, 0.55, 0.133, 0.143)
  box(head, skin, 0, 0.213, -0.023, 0.49, 0.42, 0.46)
  box(head, hair, 0, 0.239, 0.118, 0.53, 0.394, 0.282)
  box(head, 0x65342a, 0, 0.406, -0.025, 0.54, 0.132, 0.495)
  box(head, teal, 0, 0.472, 0, 0.565, 0.12, 0.55)
  box(head, dark, 0, 0.416, -0.28, 0.57, 0.043, 0.155)
  box(head, 0x3eb7ab, 0, 0.53, 0.02, 0.44, 0.048, 0.44)
  box(head, amber, 0, 0.46, 0.28, 0.13, 0.055, 0.02)
  box(head, trim, 0, 0.116, -0.254, 0.11, 0.026, 0.016)
  const limbs = []
  for (const side of [-1, 1]) {
    box(head, ink, side * 0.117, 0.211, -0.255, 0.059, 0.08, 0.021)
    box(head, hair, side * 0.24, 0.318, -0.103, 0.05, 0.144, 0.198)
    box(head, skin, side * 0.258, 0.18, 0.0, 0.05, 0.09, 0.07)
    box(head, 0x59312b, side * 0.16, 0.35, 0.26, 0.106, 0.117, 0.008)
    box(head, 0x38252a, side * 0.105, 0.096, 0.26, 0.106, 0.109, 0.008)
    box(chest, trim, side * 0.175, 0.34, -0.165, 0.07, 0.37, 0.025)
    box(chest, trim, side * 0.165, 0.51, 0.266, 0.059, 0.142, 0.149)
    const arm = joint(chest, side * shoulder, 0.461, 0)
    box(arm, teal, 0, -0.094, 0, 0.252, 0.326, 0.27)
    box(arm, dark, 0, -0.232, 0, 0.256, 0.08, 0.274)
    box(arm, amber, 0, -0.195, 0, 0.258, 0.035, 0.276)
    const elbow = joint(arm, 0, -0.265, 0)
    box(elbow, skin, 0, -0.105, 0, 0.232, 0.245, 0.24)
    box(elbow, trim, 0, -0.23, 0, 0.25, 0.088, 0.258)
    box(elbow, leather, 0, -0.319, 0, 0.241, 0.137, 0.245)
    const thigh = joint(hips, side * hip, 0, 0)
    box(thigh, blue, 0, -0.175, 0, 0.255, 0.38, 0.275)
    const knee = joint(thigh, 0, -0.344, 0)
    box(knee, 0x2b3857, 0, -0.133, 0, 0.251, 0.297, 0.268)
    box(knee, leather, 0, -0.243, 0, 0.26, 0.083, 0.28)
    box(knee, trim, 0, -0.332, -0.025, 0.262, 0.135, 0.33)
    box(knee, ink, 0, -0.397, -0.025, 0.266, 0.053, 0.338)
    limbs.push({ side, arm, elbow, thigh, knee })
  }
  const grip = joint(limbs[1].elbow, 0, -0.45, -0.195)
  grip.scale.setScalar(0.275)
  const held = hand.clone()
  held.matrixAutoUpdate = false

  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial(),
    parts.length,
  )
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  parts.forEach(({ color }, i) => mesh.setColorAt(i, new THREE.Color(color)))
  const group = new THREE.Group()
  group.add(mesh, held)

  let clock = 0,
    phase = 0,
    moving = 0,
    running = 0,
    flight = 0,
    jump = 0,
    lean = 0,
    strafe = 0
  function animate(p, dt, hit) {
    clock += dt
    const ease = (v, to) => THREE.MathUtils.damp(v, to, 13, dt)
    const speed = p.speed
    const active = Math.min(speed / 3, 1)
    moving = ease(moving, active)
    running = ease(running, Math.min(1, Math.max(0, (speed - 5) / 4)))
    flight = ease(flight, p.flying ? 1 : 0)
    jump = ease(jump, !p.grounded && !p.flying && Math.abs(p.vy) > 0.2 ? 1 : 0)
    lean = ease(lean, p.forward / Math.max(speed, 3))
    strafe = ease(strafe, p.strafe / Math.max(speed, 3))
    phase += dt * (6 + speed * 0.98) * active * (p.forward < -0.2 ? -1 : 1)
    const gait = moving * (1 - flight) * (1 - jump)
    const step = Math.sin(phase) * gait
    const drift = Math.sin(clock * 3)
    root.rotation.y = p.yaw
    hips.position.y =
      0.77 +
      gait * ((0.025 + 0.034 * running) * Math.sin(phase) ** 2 - 0.024) +
      flight * (0.04 * drift + 0.06)
    hips.rotation.y = step * 0.12 - strafe * 0.32
    chest.rotation.set(
      -lean * (0.12 + 0.17 * running + 0.6 * flight) - 0.065 * flight,
      -0.24 * step + 0.19 * strafe,
      -strafe * (0.1 + 0.29 * flight) + 0.04 * step,
    )
    chest.position.y = 0.009 * Math.sin(clock * 2.7)
    head.rotation.set(
      THREE.MathUtils.clamp(p.pitch * 0.62 - chest.rotation.x, -0.68, 0.72),
      -hips.rotation.y - chest.rotation.y,
      -chest.rotation.z * 0.6,
    )
    for (const { side, arm, elbow, thigh, knee } of limbs) {
      const stride = step * side
      const lift = Math.max(0, Math.cos(phase) * side) * gait
      const use = side === 1 ? hit : 0
      thigh.rotation.x =
        stride * (0.53 + running * 0.32) +
        lift * 0.51 +
        jump * (0.26 + side * 0.46) +
        flight * (-0.12 - 0.48 * lean + side * (0.22 + 0.1 * drift))
      thigh.rotation.z = side * (0.008 + 0.12 * flight) + stride * strafe * 0.33
      knee.rotation.x =
        -0.055 -
        lift * (0.77 + running * 0.56) -
        jump * (0.66 + side * 0.22) -
        flight * (0.39 + 0.16 * drift * side)
      arm.rotation.x =
        -stride * (0.54 + 0.28 * running) +
        jump * (0.25 - side * 0.47) +
        flight * (0.41 + 0.22 * drift * side) +
        use * 1.28
      arm.rotation.z =
        side * (0.035 + 0.13 * gait + 0.34 * jump + flight * (0.84 + 0.13 * drift)) -
        stride * strafe * 0.24
      elbow.rotation.x =
        0.16 +
        running * gait * 0.62 +
        Math.max(0, -stride) * 0.33 +
        0.24 * flight +
        (side === 1 ? 0.35 : 0) -
        0.24 * use
    }
    root.updateMatrixWorld(true)
    parts.forEach(({ node }, i) => mesh.setMatrixAt(i, node.matrixWorld))
    mesh.instanceMatrix.needsUpdate = true
    held.matrix.copy(grip.matrixWorld)
    held.matrixWorldNeedsUpdate = true
    group.position.set(p.x, p.y, p.z)
  }
  return { group, mesh, animate }
}

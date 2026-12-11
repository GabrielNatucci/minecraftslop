import * as THREE from 'three'
import { hash, WATER, LANTERN, HERB, LAVENDER, SIZE } from './world.js'
import { createAvatar } from './avatar.js'
import { shadowShader, createShadow } from './shadow.js'
import { tile, ROWS } from './textures.js'
import { Landscape } from './mesh.js'

const skyVertex = `
varying vec3 dir;
void main() {
  dir = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
  gl_Position.z = gl_Position.w;
}`
const skyFragment = `
varying vec3 dir;
void main() {
  vec3 d = normalize(dir);
  vec3 sky = mix(vec3(.85,.95,1.),vec3(.19,.60,.96),pow(smoothstep(-.04,.57,d.y),.55));
  vec3 sun = normalize(vec3(.507,.258,-.86));
  vec3 p = d-sun;
  float a = max(abs(dot(p,normalize(vec3(.86,0.,.507)))),abs(p.y));
  sky += vec3(1.,.74,.29)*(.54*exp(-length(p)*8.)+.15*step(a,.074));
  gl_FragColor = vec4(mix(sky,vec3(1.,1.,.94),step(a,.052)),1.);
}`
const vertexShader = `
attribute vec3 tint;
centroid varying vec2 vUv;
varying vec3 rgb, pos;
void main() {
  vUv = uv;
  rgb = tint * (255./224.);
  pos = position;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader = `
uniform sampler2D sheet;
uniform float distanceLimit, time;
uniform bool underwater;
${shadowShader}
centroid varying vec2 vUv;
varying vec3 rgb, pos;
void main(){
  vec4 col = texture2D(sheet,vUv);
  float id = floor(vUv.x*8.) + floor(vUv.y*${ROWS}.0)*8.;
  bool plant = id >= ${HERB}.0 && id <= ${LAVENDER}.0;
  if (col.a < .08 || (plant && col.a < .45)) discard;
  vec3 delta = pos-cameraPosition;
  float dist = length(delta);
  if (id == ${WATER}.0) {
    vec2 p = floor(pos.xz*16.)/16.;
    float wave = sin(4.*p.x+time+sin(p.y*7.))+cos(p.y*20.+2.*sin(p.x*3.-time));
    float glint = step(1.77,wave);
    col = vec4(mix(vec3(.055,.61,.84),vec3(.46,.88,.99),glint*.58+wave*.065),.74);
    col.rgb += vec3(.12,.11,.09)*smoothstep(0.,.85,1.-abs(delta.y)/dist);
  }
  if (plant) col.a = 1.;
  if (id != ${LANTERN}.0) {
    col.rgb *= rgb;
    // The blue tint of existing shade reduces the player's shadow under cover.
    float sunlight = 1. - smoothstep(.0,.2,rgb.b-rgb.r);
    col.rgb *= 1. - vec3(.47,.39,.26) * playerShadow(pos) * sunlight;
  }
  float fog = smoothstep(.22,1.,length(delta.xz)/distanceLimit);
  vec3 haze = mix(vec3(.57,.79,.96),vec3(.84,.94,1.),fog);
  if (underwater) {
    fog = .37+.63*smoothstep(0.,23.,dist);
    haze=vec3(.045,.43,.59);
  }
  gl_FragColor = vec4(mix(col.rgb,haze,fog),col.a);
}`

function clouds() {
  const box = new THREE.BoxGeometry(1, 1, 1)
  const shade = new THREE.MeshBasicMaterial()
  const layer = new THREE.InstancedMesh(box, shade, 300)
  const matrix = new THREE.Matrix4()
  let i = 0
  for (let n = 0; n < 33; n++) {
    const x = hash(n, 3) * 440 - 220,
      z = hash(n, 17) * 440 - 220
    const y = 32 + Math.floor(hash(n, 7) * 4) * 8
    for (let k = 0; k < 4; k++) {
      const h = 1.5 + Math.floor(3 * hash(n, k))
      matrix.makeScale(8 + hash(n, k + 30) * 16, h, 6 + hash(k, n) * 9)
      matrix.setPosition(x + k * 6, y + h / 2, z + Math.floor(hash(k + 30, n) * 3) * 6)
      layer.setMatrixAt(i++, matrix)
    }
  }
  layer.count = i
  const color = []
  for (let j = 0; j < box.attributes.normal.count; j++) {
    const y = box.attributes.normal.getY(j)
    color.push(...(y < 0 ? [0.74, 0.86, 1] : [1, 1, 1]))
  }
  box.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  shade.vertexColors = true
  return layer
}

export function createView(canvas, world, sheet, radius) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  renderer.autoClear = false
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(69, 1, 0.035, 430)
  camera.rotation.order = 'YXZ'
  const sky = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -2
  const cloud = clouds()
  cloud.renderOrder = -1
  scene.add(sky, cloud)
  scene.fog = new THREE.Fog(0xdff5ff, 100, 235)
  const texture = new THREE.CanvasTexture(sheet)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestMipmapLinearFilter
  texture.flipY = false
  const uniforms = {
    sheet: { value: texture },
    time: { value: 0 },
    distanceLimit: { value: 0 },
    underwater: { value: false },
    playerPosition: { value: new THREE.Vector3() },
    silhouette: { value: null },
  }
  const common = { vertexShader, fragmentShader, uniforms }
  const landscape = new Landscape(
    scene,
    world,
    [
      new THREE.ShaderMaterial(common),
      new THREE.ShaderMaterial({ ...common, transparent: true, depthWrite: false }),
      new THREE.ShaderMaterial({ ...common, side: THREE.DoubleSide }),
    ],
    radius,
  )
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
    new THREE.LineBasicMaterial({ color: 0x192216, transparent: true, opacity: 0.83 }),
  )
  scene.add(outline)

  // Render the carried block in a second pass so it never clips into terrain.
  const handScene = new THREE.Scene(),
    handCamera = new THREE.PerspectiveCamera(48, 1, 0.01, 10)
  const handTexture = texture.clone()
  handTexture.colorSpace = THREE.SRGBColorSpace
  const cube = new THREE.BoxGeometry(1, 1, 1),
    uv = cube.attributes.uv.clone()
  const hand = new THREE.Mesh(
    cube,
    Array.from(
      [0.76, 0.76, 1.1, 0.55, 0.93, 0.93],
      (light) =>
        new THREE.MeshBasicMaterial({
          map: handTexture,
          color: new THREE.Color().setScalar(light ** 2.2),
          transparent: true,
        }),
    ),
  )
  handScene.add(hand)
  const avatar = createAvatar(hand)
  const shadow = createShadow(avatar.mesh)
  uniforms.silhouette.value = shadow.texture
  const sun = new THREE.DirectionalLight(0xffedd6, 2.1)
  sun.position.set(4.2, 10, -7.2)
  scene.add(avatar.group, new THREE.HemisphereLight(0xfffaff, 0xdbcaca, 1.94), sun)
  const offset = new THREE.Vector3(),
    focus = new THREE.Vector3()
  let pullback = 1
  function follow(player, dt) {
    const { x, y, z, yaw, pitch } = player
    camera.position.set(x, y + 1.65, z)
    camera.rotation.set(pitch, yaw, 0)
    if (!player.thirdPerson) return false
    // A fixed convergence distance keeps the view steady when blocks change.
    focus.set(0, 0, -6.5).applyQuaternion(camera.quaternion).add(camera.position)
    offset
      .set(THREE.MathUtils.clamp(camera.aspect * 1.05, 0.92, 1.48), 0.24, 4.35)
      .applyQuaternion(camera.quaternion)
    const clearance = player.cameraClearance(offset.x, offset.y, offset.z)
    pullback = Math.min(clearance, THREE.MathUtils.damp(pullback, clearance, 10, dt))
    if (pullback < 0.3) return false
    camera.position.addScaledVector(offset, pullback)
    camera.lookAt(focus)
    return true
  }
  function select(id) {
    for (let i = 0; i < uv.count; i++) {
      const t = tile(id, cube.attributes.normal.getY(i))
      cube.attributes.uv.setXY(
        i,
        ((t % 8) + 0.002 + uv.getX(i) * 0.996) / 8,
        (Math.floor(t / 8) + 0.998 - uv.getY(i) * 0.996) / ROWS,
      )
    }
    cube.attributes.uv.needsUpdate = true
  }
  function resize() {
    camera.aspect = handCamera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    handCamera.updateProjectionMatrix()
    renderer.setPixelRatio(
      Math.min(1.75, window.devicePixelRatio, Math.sqrt(3100000 / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  resize()
  window.addEventListener('resize', resize)
  let swing = 0,
    walk = 0
  function target(player, dt = 0) {
    const third = follow(player, dt)
    avatar.group.visible = third
    if (!third) return player.target()
    return player.target(8, {
      origin: camera.position.toArray(),
      direction: camera.getWorldDirection(focus).toArray(),
    })
  }
  function draw(player, dt, time) {
    const { x, y, z } = player
    const block = target(player, dt)
    landscape.update(x, z)
    const eye = camera.position
    const wet = world.get(Math.floor(eye.x), Math.floor(eye.y), Math.floor(eye.z)) === WATER
    uniforms.underwater.value = wet
    swing = Math.max(0, swing - dt * 5)
    const hit = Math.sin(swing * Math.PI)
    walk += dt * player.speed * 1.8
    avatar.animate(player, dt, hit)
    uniforms.playerPosition.value.copy(avatar.group.position)
    shadow.render(renderer)
    uniforms.distanceLimit.value = (landscape.visibleRadius - 1) * SIZE
    uniforms.time.value = time
    cloud.position.set(x - 19 + Math.sin(time * 0.016) * 12, y + 1.65, z)
    cloud.visible = sky.visible = !wet
    outline.visible = !!block
    if (block) outline.position.set(block.x + 0.5, block.y + 0.5, block.z + 0.5)
    renderer.setClearColor(0x0b6e96)
    renderer.clear()
    renderer.render(scene, camera)
    if (avatar.group.visible) return
    renderer.clearDepth()
    const size = Math.min(0.49, 0.33 * camera.aspect)
    hand.visible = handCamera.aspect > 0.8
    hand.scale.setScalar(size)
    hand.rotation.set(0.22 - hit * 0.5, -1.06, 0.015 + hit * 0.23)
    hand.position.set(
      0.89 * camera.aspect - size * 0.78 - hit * 0.18,
      -0.85 + size * 0.19 + Math.sin(walk) * 0.015 + hit * 0.1,
      -2,
    )
    renderer.render(handScene, handCamera)
  }
  return {
    landscape,
    target,
    draw,
    select,
    hit() {
      swing = 1
    },
  }
}

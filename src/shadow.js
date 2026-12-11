import * as THREE from 'three'

export const sunX = 0.42
export const sunZ = -0.72

// Project the animated mesh along the same light direction used on terrain.
// The red channel stores the height of the highest occluder at each texel.
const projection = `
vec2 shadowCoord(vec3 p) {
  return .5 + (p.xz - (p.y - .9) * vec2(${sunX}, ${sunZ})) / 3.8;
}
float shadowHeight(float y) { return (y + .6) / 3.2; }
`

export const shadowShader = `
uniform vec3 playerPosition;
uniform sampler2D silhouette;
${projection}
float playerShadow(vec3 pos) {
  vec3 p = pos - playerPosition;
  vec2 uv = shadowCoord(p);
  if (p.y > 2.5 || any(greaterThan(abs(uv-.5),vec2(.5)))) return 0.;
  vec2 mask = texture2D(silhouette, uv).rg;
  return mask.g * smoothstep(.0,.012,mask.r/max(mask.g,.001)-shadowHeight(p.y));
}
`

export function createShadow(mesh) {
  const target = new THREE.WebGLRenderTarget(512, 512)
  const scene = new THREE.Scene()
  const camera = new THREE.Camera()
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      ${projection}
      varying float height;
      void main(){
        vec3 p = (instanceMatrix * vec4(position,1.)).xyz;
        height = shadowHeight(p.y);
        gl_Position = vec4(shadowCoord(p)*2.-1., 1.-height*2., 1.);
      }`,
    fragmentShader: `
      varying float height;
      void main(){gl_FragColor=vec4(height,1.,0.,1.);}`,
  })
  const caster = new THREE.InstancedMesh(mesh.geometry, material, mesh.count)
  caster.instanceMatrix = mesh.instanceMatrix
  caster.frustumCulled = false
  scene.add(caster)
  return {
    texture: target.texture,
    render(renderer) {
      renderer.setRenderTarget(target)
      renderer.setClearColor(0)
      renderer.clear()
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
    },
  }
}

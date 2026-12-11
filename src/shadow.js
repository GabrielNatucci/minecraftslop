// Both the baked terrain lighting and the moving silhouette use the same
// horizontal displacement per vertical block towards the light.
export const sunX = 0.42
export const sunZ = -0.72

// Test the ray from a visible surface towards the sun against six boxes in
// the player's local coordinates. No projected planes or extra draw calls.
export const shadowShader = `
uniform vec2 orientation;
uniform float stride;
uniform float swing;
const vec2 sunSlope = vec2(${sunX}, ${sunZ});

float boxHit(vec3 p, vec3 inv, vec3 halfSize) {
  vec3 center = -p * inv;
  vec3 extent = abs(inv) * halfSize;
  vec3 a = center - extent;
  vec3 b = center + extent;
  float entry = max(0., max(a.x, max(a.y, a.z)));
  float exitTime = min(b.x, min(b.y, b.z));
  return smoothstep(0., .024, exitTime - entry);
}

float playerShadow(vec3 delta) {
  vec3 feet = delta + vec3(0., 1.65, 0.);
  vec2 projected = feet.xz - (feet.y - .9) * sunSlope;
  if (feet.y > 1.82 || dot(projected, projected) > 2.3) return 0.;
  mat2 turn = mat2(orientation, -orientation.y, orientation.x);
  vec2 dir = turn * sunSlope;
  vec2 safe = mix(vec2(-1.), vec2(1.), step(vec2(0.), dir)) * max(abs(dir), vec2(.0001));
  vec3 inv = vec3(1./safe.x, 1., 1./safe.y);
  vec3 p = feet;
  p.xz = turn * feet.xz;
  float hit = boxHit(p - vec3(0., 1.585, 0.), inv, vec3(.235,.225,.235));
  hit = max(hit, boxHit(p - vec3(0.,1.04,0.), inv, vec3(.24,.32,.145)));
  for (int i=0; i<2; i++) {
    float side = i == 0 ? -1. : 1.;
    float reach = i == 0 ? 0. : swing;
    hit = max(hit, boxHit(p - vec3(.125*side,.36,stride*side), inv, vec3(.109,.36,.134)));
    hit = max(hit, boxHit(p - vec3(.328*side,1.03+.14*reach,-stride*side-.29*reach),
                           inv, vec3(.092,.31-.12*reach,.114+.12*reach)));
  }
  return hit;
}
`

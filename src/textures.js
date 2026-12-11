import { GRASS, LOG, hash, HERB, DAISY, POPPY, BUTTERCUP } from './world.js'

const N = 16,
  GRASS_SIDE = 21,
  RINGS = 22
export function tile(id, ny) {
  if (id === GRASS) return ny === 1 ? GRASS : ny === -1 ? 2 : GRASS_SIDE
  if (id === LOG && ny) return RINGS
  return id
}

// A small pixel palette per material keeps adjacent faces readable in shadow.
export const colors = [
  [],
  ['78bb46', '86c94c', '93d451', 'a3dc59', '6db13f'],
  ['a46842', 'bb8051', '985a39', 'b07247', '865336', 'cb9464'],
  ['929498', 'a3a4a5', 'b1b2af', '8c9096', '797f88'],
  ['75452b', '915632', 'a8653b', '834c2a', '663b28'],
  ['c58646', 'e2a45e', 'd59551', 'efb671'],
  ['389044', '52aa3c', '469d37', '79bd40', '31813a', '88c846'],
  ['efd392', 'fce7ae', 'f6df9f', 'e9cb85', 'fff0ba'],
  ['b45238', 'd86641', 'c85537', 'e6794f'],
  [],
  ['7b4bc7', '9754dc', 'ad72ec', 'c889f4', '683ab7'],
  ['36afcf'],
  ['f281a0', 'f990aa', 'ffb1bf', 'ed7098', 'dc648d', 'ffc7cf'],
  ['236448', '2f7851', '3a8d55', '31784a', '295d43', '529756'],
  ['e4f2fc', 'effaff', 'd5e8ff'],
  ['44434d', '333443', '535260'],
]

export function atlas() {
  const sheet = document.createElement('canvas')
  sheet.width = 8 * N
  sheet.height = 3 * N
  const pen = sheet.getContext('2d')
  const rect = (x, y, w, h, c) => {
    pen.fillStyle = '#' + c
    pen.fillRect(x, y, w, h)
  }
  for (let t = 1; t <= RINGS; t++) {
    pen.setTransform(1, 0, 0, 1, (t % 8) * N, Math.floor(t / 8) * N)
    const rand = (x, y) => hash(x, y, t + 200)
    const sample = (id, x, y) => {
      const palette = colors[id]
      return palette[Math.floor(rand(x, y) * palette.length)]
    }
    if (t >= HERB && t <= 20) {
      if (t === HERB) {
        for (let x = 1; x < 16; x += 2) {
          const h = 2 + Math.floor(rand(x, 0) * 6)
          rect(x, 16 - h, 1, h, x % 3 ? '6ca531' : '4e942f')
          rect(x + (x > 8 ? 1 : -1), 15 - h, 1, 3, 'acd94a')
        }
      } else {
        rect(7, 7, 2, 9, '418433')
        rect(4, 11, 3, 2, '73b237')
        rect(9, 10, 3, 2, '5e9b26')
        const [petal, light] =
          t === DAISY
            ? ['ffebcd', 'ffffff']
            : t === POPPY
              ? ['df3435', 'ff5944']
              : t === BUTTERCUP
                ? ['ffab19', 'ffe443']
                : ['9d57d6', 'df88ff']
        rect(5, 5, 6, 3, petal)
        rect(6, 4, 4, 5, light)
        rect(7, 6, 2, 2, t === POPPY ? '69213d' : 'ff9623')
      }
      continue
    }
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = rand(x, y)
        let c
        if (t === GRASS_SIDE) {
          const edge = 3 + Math.floor(rand(x >> 1, 55) * 3)
          c = y < edge ? sample(1, x, y) : y === edge ? '845635' : sample(2, x, y)
        } else if (t === LOG) {
          c = sample(t, x, Math.floor((y + rand(x, 0) * 8) / 9))
          if (u < 0.12) c = '734229'
        } else if (t === RINGS) {
          const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5))
          c = d > 6 ? '794327' : d % 2 === 1.5 ? 'b7743c' : 'e5a962'
        } else if (t === 5) {
          c = y % 4 === 3 ? '8b532e' : (x + (y >> 2) * 5) % 16 === 0 ? 'ad6e38' : sample(t, x >> 2, y)
        } else if (t === 8) {
          const bx = (x + 4 * (y >> 2)) % 8
          c = y % 4 === 3 || bx === 0 ? 'edb58e' : sample(t, Math.floor((x + 4 * (y >> 2)) / 8), y >> 2)
          if (y % 4 === 0 && bx) c = 'e88761'
        } else if (t === 9) {
          if (x === 0 || y === 0 || x === 15 || y === 15) c = 'baedfa'
          else if ((x + y === 7 || x + y === 10 || x + y === 24) && x > 1 && y > 1) c = 'edffff'
          else c = '75d6f13a'
        } else if (t === 10) {
          c = sample(t, (x + y) >> 2, (y - x) >> 2)
          if (u < 0.055) c = 'ebbfff'
        } else if (t === 1 || t === 3 || t === 7 || t === 14) {
          c = sample(t, u < 0.33 ? x : x >> 1, y)
          if (u < 0.42) c = colors[t][1]
        } else c = sample(t, x, y)
        rect(x, y, 1, 1, c)
      }
  }
  return sheet
}

export function drawIcon(canvas, sheet, id) {
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  function face(t, transform, shade) {
    ctx.setTransform(...transform)
    ctx.drawImage(sheet, (t % 8) * N, Math.floor(t / 8) * N, N, N, 0, 0, N, N)
    ctx.fillStyle = 'rgba(25,14,40,' + shade + ')'
    ctx.fillRect(0, 0, N, N)
  }
  face(tile(id, 0), [2.5, 1.3, 0, 2.95, 8, 23], 0.08)
  face(tile(id, 0), [2.5, -1.3, 0, 2.95, 48, 43.8], 0.32)
  face(tile(id, 1), [2.5, 1.3, -2.5, 1.3, 48, 2.2], 0)
}

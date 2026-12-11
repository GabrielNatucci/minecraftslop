import './style.css'
import { World } from './world.js'
import { createInventory, pageSize, restoreOrder, equip } from './inventory.js'
import { atlas, drawIcon } from './textures.js'
import { Player } from './player.js'
import { createView } from './render.js'

const $ = (selector) => document.querySelector(selector)
const canvas = $('#game'),
  dialog = $('dialog'),
  keys = new Set(),
  stick = { x: 0, y: 0 }
const touch = matchMedia('(pointer:coarse)').matches
let timer
function toast(message) {
  $('#toast').textContent = message
  clearTimeout(timer)
  timer = setTimeout(() => ($('#toast').textContent = ''), 1950)
}
function saveError() {
  toast('Sem espaço ou acesso ao armazenamento. Alterações só nesta sessão.')
}
let storage
const options = { sound: true, sensitivity: 100, radius: 12, coords: true, tips: true }
try {
  storage = localStorage
  Object.assign(options, JSON.parse(storage.getItem('cubora.options')))
} catch {
  saveError()
}
// Upgrade the old default and long range. Keep explicit short-range settings.
if (![4, 8, 12, 16].includes(options.radius)) options.radius = 12
const world = new World(storage, saveError),
  player = new Player(world)
const sheet = atlas()
const view = createView(canvas, world, sheet, options.radius)
view.landscape.update(player.x, player.z, true)
let selected = 0,
  audio
function beep(hz, duration = 0.065, type = 'sine') {
  if (!options.sound || !window.AudioContext) return
  audio ??= new AudioContext()
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime
  osc.type = type
  osc.frequency.setValueAtTime(hz, now)
  osc.frequency.exponentialRampToValueAtTime(hz * 0.43, now + duration)
  gain.gain.setValueAtTime(0.14, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(now + duration)
}
const palette = restoreOrder(options.order)
let page = -1
const slots = Array.from({ length: pageSize }, (_, i) => {
  const button = document.createElement('button')
  button.innerHTML = '<canvas></canvas><span>' + ((i + 1) % 10) + '</span>'
  button.onclick = () => select(page * pageSize + i)
  $('#bar').append(button)
  return button
})
function select(index) {
  index = (index + palette.length) % palette.length
  if (index !== selected) beep(580)
  selected = index
  const newPage = Math.floor(index / pageSize)
  if (page !== newPage) {
    page = newPage
    slots.forEach((button, i) => {
      const [id, name] = palette[page * pageSize + i]
      button.title = button.ariaLabel = name
      drawIcon(button.firstChild, sheet, id)
    })
    $('#page-number').textContent = page + 1 + '/' + palette.length / pageSize
  }
  slots.forEach((slot, i) => slot.setAttribute('aria-pressed', index % pageSize === i))
  const [id, name] = palette[index]
  $('#item').textContent = name
  view.select(id)
}
$('#previous').onclick = () => select(selected - pageSize)
$('#next').onclick = () => select(selected + pageSize)
select(0)

function applyOptions() {
  $('#sound').setAttribute('aria-pressed', options.sound)
  $('#position').hidden = !options.coords
  $('#hints').hidden = !options.tips
  view.landscape.radius = options.radius
  try {
    storage?.setItem('cubora.options', JSON.stringify(options))
  } catch {
    saveError()
  }
}
for (const name of ['sensitivity', 'radius', 'coords', 'tips']) {
  const el = $('#' + name),
    checkbox = el.type === 'checkbox'
  el[checkbox ? 'checked' : 'value'] = options[name]
  el.oninput = () => {
    options[name] = checkbox ? el.checked : Number(el.value)
    applyOptions()
  }
}
applyOptions()
$('#sound').onclick = () => {
  options.sound = !options.sound
  applyOptions()
  beep(720)
}

let action = null,
  repeat = 0,
  lastJump = -Infinity,
  drag = null
// Some browsers close the tab without dispatching the W key to the page.
// Only ask for confirmation during an active Ctrl combination in play.
function confirmCtrlExit(event) {
  event.preventDefault()
  event.returnValue = true
}
function cancel() {
  window.removeEventListener('beforeunload', confirmCtrlExit)
  keys.clear()
  lastJump = -Infinity
  stick.x = stick.y = 0
  $('#stick div').style.transform = ''
  action = drag = null
}
function locked() {
  return document.pointerLockElement === canvas
}
const capture = $('#capture')
const lockError = $('#lock-error')
const standalone = $('#lock-error a')
standalone.href = location.href
standalone.hidden = window.self === window.top
let usingTouch = touch
function syncCapture() {
  const active = locked()
  canvas.classList.toggle('captured', active)
  capture.hidden = active || usingTouch || dialog.open
  if (active) lockError.hidden = true
}
function setInputMode(e) {
  usingTouch = e.pointerType === 'touch'
  syncCapture()
}
syncCapture()
document.addEventListener('pointerdown', setInputMode, true)
document.addEventListener('pointerlockchange', () => {
  cancel()
  syncCapture()
})
dialog.addEventListener('close', syncCapture)
function lockFailed() {
  if (locked()) return
  lockError.hidden = false
  syncCapture()
}
document.addEventListener('pointerlockerror', lockFailed)
async function lock() {
  if (usingTouch || locked() || dialog.open) return
  lockError.hidden = true
  try {
    await canvas.requestPointerLock()
  } catch {
    lockFailed()
  }
}
$('#start').onclick = lock
const prepareCatalog = createInventory(sheet, palette, (index, id) => {
  equip(palette, index, id)
  options.order = palette.map(([block]) => block)
  applyOptions()
  page = -1
  select(index)
  dialog.close()
  lock()
})
function openMenu(section) {
  cancel()
  if (locked()) document.exitPointerLock()
  const catalog = section === 'catalog'
  $('h1').textContent = { guide: 'Controles', options: 'Configurações', catalog: 'Inventário' }[section]
  for (const panel of dialog.querySelectorAll('section')) panel.hidden = panel.id !== section
  dialog.classList.toggle('catalog-open', catalog)
  $('#play').hidden = catalog
  if (catalog) prepareCatalog(selected)
  dialog.showModal()
  syncCapture()
}
if (touch) {
  $('#guide').innerHTML =
    '<p>Toque na mochila para escolher blocos e na câmera para mudar de perspectiva. Use o direcional para andar e arraste a tela para olhar. Toque nas setas ao lado do nome para trocar de página e na barra para selecionar um bloco.</p><p>Aponte a mira e use Quebrar ou Colocar. Toque em ↑ para pular. Ative Voar e use as setas para mudar de altura.</p>'
}
$('#backpack').onclick = () => openMenu('catalog')
$('#help').onclick = () => openMenu('guide')
$('#settings').onclick = () => openMenu('options')
$('#close').onclick = () => dialog.close()
$('#play').onclick = () => {
  dialog.close()
  lock()
}
$('#home').onclick = () => {
  player.reset()
  updateFlight()
  dialog.close()
  toast('De volta ao início')
}
function updateFlight() {
  $('#fly').textContent = player.flying ? 'Pousar' : 'Voar'
  $('#flight-name').textContent = $('#fly').textContent
  $('#sprint-key').textContent = player.flying ? 'R' : 'Shift'
  $('#sprint-name').textContent = player.flying ? 'Acelerar' : 'Correr'
}
function flight() {
  player.toggleFlight()
  updateFlight()
  toast(player.flying ? 'Voo ativado' : 'Voo desativado')
}
$('#fly').onclick = flight
function toggleCamera() {
  player.thirdPerson = !player.thirdPerson
  $('#camera').setAttribute('aria-pressed', player.thirdPerson)
  toast(player.thirdPerson ? 'Terceira pessoa' : 'Primeira pessoa')
}
$('#camera').onclick = toggleCamera
window.addEventListener('keydown', (e) => {
  if (
    dialog.open &&
    !$('#catalog').hidden &&
    e.code === 'KeyI' &&
    e.target.tagName !== 'INPUT' &&
    !e.repeat
  ) {
    dialog.close()
    lock()
    return
  }
  if (dialog.open || e.metaKey || e.altKey) return
  // Cancel browser shortcuts on the combination itself (also on key repeat).
  if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight') {
    if (!locked() || !/^Key[WASDFQEVIRBM]$|^Digit[0-9]$|^Space$/.test(e.code)) return
    e.preventDefault()
  }
  if (e.code === 'Escape' && locked()) {
    document.exitPointerLock()
    return
  }
  if (e.code === 'Space' || e.key === 'Control' || (e.code === 'F5' && locked())) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyV' || (e.code === 'F5' && locked())) {
    e.preventDefault()
    toggleCamera()
  }
  if (e.code === 'KeyM') $('#sound').click()
  if (e.code === 'KeyH' || e.code === 'KeyP') openMenu(e.code === 'KeyH' ? 'guide' : 'options')
  if (e.code === 'KeyI') openMenu('catalog')
  if (/^Digit\d$/.test(e.code)) select(page * pageSize + (Number(e.code.at(-1)) || 10) - 1)
  if (e.code === 'KeyQ') select(selected - pageSize)
  if (e.code === 'KeyE') select(selected + pageSize)
  if (dialog.open || (!usingTouch && !locked())) return
  keys.add(e.code)
  if (locked() && e.key === 'Control') {
    window.addEventListener('beforeunload', confirmCtrlExit)
    toast(
      player.flying ? 'Use R para acelerar no voo' : 'Use Shift para correr sem atalhos do navegador',
    )
  }
  if (e.code === 'KeyF') flight()
  if (e.code === 'Space') {
    if (performance.now() - lastJump < 290) {
      flight()
      lastJump = -Infinity
    } else lastJump = performance.now()
  }
})
window.addEventListener('keyup', (e) => {
  keys.delete(e.code)
  if (!e.ctrlKey) window.removeEventListener('beforeunload', confirmCtrlExit)
})
window.addEventListener('blur', cancel)
window.addEventListener('wheel', (e) => {
  if (!dialog.open && e.deltaY) select(selected + Math.sign(e.deltaY))
})
function edit(place, first = false) {
  $('#toast').textContent = ''
  const target = view.target(player)
  const changed = player.edit(place, palette[selected][0], target)
  if (!changed) {
    if (first && !target) toast('Aproxime-se. A mira alcança 8 blocos.')
    else if (first) toast(place ? 'Sem espaço para colocar aqui' : 'A base do mundo é indestrutível')
    return
  }
  view.hit()
  view.landscape.refresh(changed.x, changed.z)
  beep(place ? 210 : 125, 0.12, place ? 'sine' : 'triangle')
}
function hold(place) {
  action = place
  repeat = 0.32
  edit(place, true)
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  if (e.pointerType === 'touch') {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    canvas.setPointerCapture(e.pointerId)
  } else if (locked()) {
    if (e.button === 0 || e.button === 2) hold(e.button === 2)
  } else if (e.button === 0 || e.button === 2) {
    lock()
  }
}
function look(dx, dy) {
  const speed = options.sensitivity * 0.000022
  player.look(dx * speed, dy * speed)
}
document.addEventListener('mousemove', (e) => {
  if (locked()) look(e.movementX, e.movementY)
})
canvas.onpointermove = (e) => {
  if (locked() || !drag || e.pointerId !== drag.id) return
  look((e.clientX - drag.x) * 2, (e.clientY - drag.y) * 2)
  drag.x = e.clientX
  drag.y = e.clientY
}
function release(e) {
  if (drag?.id === e.pointerId) drag = null
  if (e.pointerType === 'mouse') action = null
}
window.addEventListener('pointerup', release)
window.addEventListener('pointercancel', release)
const pad = $('#stick')
function steer(e) {
  const box = pad.getBoundingClientRect(),
    r = box.width * 0.35
  const dx = e.clientX - box.x - box.width / 2,
    dy = e.clientY - box.y - box.height / 2
  const len = Math.max(r, Math.hypot(dx, dy))
  stick.x = dx / len
  stick.y = dy / len
  pad.firstChild.style.transform = 'translate(' + stick.x * r + 'px,' + stick.y * r + 'px)'
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId)
  steer(e)
}
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) steer(e)
}
pad.onlostpointercapture = () => {
  stick.x = stick.y = 0
  pad.firstChild.style.transform = ''
}
for (const button of document.querySelectorAll('[data-key],[data-action]')) {
  const { key, action: kind } = button.dataset
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId)
    if (key) keys.add(key)
    else hold(kind === 'place')
  }
  button.onlostpointercapture = () => {
    if (key) keys.delete(key)
    else action = null
  }
}
const coordEls = document.querySelectorAll('#position b')
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (!dialog.open && (usingTouch || locked())) {
    const steps = Math.ceil(dt * 120)
    for (let i = 0; i < steps; i++) player.update(dt / steps, keys, stick)
    if (action !== null && (repeat -= dt) <= 0) {
      edit(action)
      repeat = 0.16
    }
  }
  coordEls.forEach((el, i) => {
    const value = String(Math.floor(player['xyz'[i]] + 0.0001))
    if (el.textContent !== value) el.textContent = value
  })
  view.draw(player, dialog.open || (!usingTouch && !locked()) ? 0 : dt, now / 1000)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

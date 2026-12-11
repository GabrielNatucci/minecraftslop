import { palette } from './world.js'
import { drawIcon } from './textures.js'

export const pageSize = 10
const byId = new Map(palette.map((entry) => [entry[0], entry]))
const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

// Each material occupies one slot, even after customizing the hotbar.
export function restoreOrder(saved) {
  const ids = new Set(Array.isArray(saved) ? saved : [])
  return [...ids]
    .filter((id) => byId.has(id))
    .map((id) => byId.get(id))
    .concat(palette.filter(([id]) => !ids.has(id)))
}

export function equip(order, index, id) {
  const previous = order.findIndex((entry) => entry[0] === id)
  if (previous < 0 || !order[index]) return
  const old = order[index]
  order[index] = order[previous]
  order[previous] = old
}

export function createInventory(sheet, order, choose) {
  const panel = document.querySelector('#catalog')
  const search = panel.querySelector('input')
  const grid = panel.querySelector('#materials')
  const label = panel.querySelector('#material-name')
  const count = panel.querySelector('#matches')
  const destination = panel.querySelector('#destination')
  let page = 0,
    slot = 0
  const buttons = palette.map(([id, name]) => {
    const button = document.createElement('button')
    button.ariaLabel = name
    button.title = name
    const icon = document.createElement('canvas')
    drawIcon(icon, sheet, id)
    button.append(icon)
    button.onpointerenter = button.onfocus = () => {
      label.textContent = name
    }
    button.onclick = () => choose(page * pageSize + slot, id)
    grid.append(button)
    return button
  })
  const slots = Array.from({ length: pageSize }, (_, i) => {
    const button = document.createElement('button')
    button.innerHTML = '<canvas></canvas><span>' + ((i + 1) % 10) + '</span>'
    button.onclick = () => selectSlot(i)
    destination.append(button)
    return button
  })
  function selectSlot(i) {
    slot = i
    const [selectedId, name] = order[page * pageSize + i]
    label.textContent = name
    slots.forEach((button, j) => button.setAttribute('aria-pressed', j === slot))
    buttons.forEach((button, j) => button.setAttribute('aria-pressed', palette[j][0] === selectedId))
    panel.querySelector('#slot-number').textContent = (i + 1) % 10
  }
  function filter() {
    let n = 0
    const query = normalize(search.value.trim())
    for (const button of buttons) {
      button.hidden = !normalize(button.title).includes(query)
      if (!button.hidden) n++
    }
    count.textContent = n + ' / ' + buttons.length
    panel.querySelector('#empty').hidden = n > 0
    grid.scrollTop = 0
  }
  panel.closest('dialog').addEventListener('keydown', (event) => {
    if (panel.hidden || event.target === search || !/^Digit[0-9]$/.test(event.code)) return
    selectSlot((Number(event.code.at(-1)) || 10) - 1)
  })
  search.oninput = filter
  search.onkeydown = (e) => {
    if (e.key === 'Enter') buttons.find((button) => !button.hidden)?.click()
  }
  return (index) => {
    page = Math.floor(index / pageSize)
    search.value = ''
    filter()
    slots.forEach((button, i) => {
      const [id, name] = order[page * pageSize + i]
      button.ariaLabel = 'Posição ' + ((i + 1) % 10) + ' · ' + name
      drawIcon(button.firstChild, sheet, id)
    })
    selectSlot(index % pageSize)
  }
}

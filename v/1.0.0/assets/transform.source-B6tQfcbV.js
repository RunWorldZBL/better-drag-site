var e={ts:`import { drag } from 'better-drag'
import {
  alignRect,
  createGestures,
  type GestureOptions,
  type GesturePoint,
  type GestureRect,
  type GestureTransform,
  gestures,
  inverseTransform,
  resizeRect,
  resizeSplit,
  rotatePoint,
  transformGroup,
  transformPoint,
} from 'better-drag/gestures'

type Options = Record<string, number | boolean | string>
type Tools = {
  t: (key: string) => string
  emit: (type: string, data: Options) => void
  onSettingChange?: (key: string, value: number) => void
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const rounded = (n: number) => Math.round(n * 100) / 100
function add<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  cls: string,
  text?: string,
) {
  const el = document.createElement(tag)
  el.className = cls
  if (text !== undefined) el.textContent = text
  parent.append(el)
  return el
}
function arrows(e: KeyboardEvent) {
  const step = e.shiftKey ? 25 : 5
  const delta: Record<string, GesturePoint> = {
    ArrowLeft: { x: -step, y: 0 },
    ArrowRight: { x: step, y: 0 },
    ArrowUp: { x: 0, y: -step },
    ArrowDown: { x: 0, y: step },
  }
  const point = delta[e.key]
  if (point) e.preventDefault()
  return point
}
const toolPaths = {
  zoomOut: 'M5 12h14',
  zoomIn: 'M5 12h14M12 5v14',
  counter: 'M4 5v6h6M4 11a8 8 0 1 1 2 7',
  clockwise: 'M20 5v6h-6M20 11a8 8 0 1 0 -2 7',
  fit: 'M5 12a7 7 0 1 0 14 0 7 7 0 1 0 -14 0M2 12h5m10 0h5M12 2v5m0 10v5',
}

const star = 'M0 -8V8M-8 0H8M-5.7 -5.7L5.7 5.7M5.7 -5.7L-5.7 5.7'

function poster() {
  const rings = Array.from(
    { length: 10 },
    (_, i) =>
      \`<ellipse cx="99" cy="133" rx="\${15 + i * 6}" ry="84" transform="rotate(\${-38 + i * 7} 99 133)" fill="none" stroke="#e5f34a" stroke-width="1.4"/>\`,
  ).join('')
  return \`<svg viewBox="0 0 200 242" width="100%" height="100%" aria-hidden="true">
 <path fill="#3858fa" d="M0 0h200v242H0z"/>
 <g fill="#faf8ee" style="font-family:var(--display,sans-serif)" font-weight="900">
 <text x="9" y="40" font-size="42" letter-spacing="-3">ORBIT</text>
 <text x="190" y="20" text-anchor="end" font-size="11">06/26</text>
 <path transform="translate(184 32) scale(.75)" d="\${star}" stroke="#faf8ee" stroke-width="2.5"/>
 </g>
 <circle cx="100" cy="133" r="52" fill="#111625"/>
 \${rings}
 <circle cx="146" cy="89" r="23" fill="#ff652e"/>
 <circle cx="59" cy="193" r="10" fill="#e5f34a"/>
 <path stroke="#f6f2ec" d="M10 225h180M10 230h180" stroke-width="1.5"/>
 </svg>\`
}

function scene(root: HTMLElement, id: string, options: Options, tools: Tools) {
  const shell = add(root, 'div', 'bd-transform')
  shell.dataset.example = id
  const t = (key: string) => tools.t(\`transform.\${key}\`)
  const stage = add(shell, 'div', 'bdx-stage')
  const bar = add(shell, 'div', 'bdx-bar')
  const hint = add(bar, 'p', 'bdx-hint', t(id))
  const controls = add(bar, 'div', 'bdx-tools')
  const readout = add(id === 'resize' || id === 'group' ? bar : stage, 'output', 'bdx-readout')
  const lifetime = new AbortController()
  const { signal } = lifetime
  const clean: Array<() => void> = []
  const track = (binding: { destroy: () => void }) => clean.push(() => binding.destroy())
  const emit: Tools['emit'] = (type, values) => {
    if (!signal.aborted) tools.emit(type, values)
  }
  const num = (key: string, fallback: number) =>
    typeof options[key] === 'number' && Number.isFinite(options[key]) ? options[key] : fallback
  function button(key: keyof typeof toolPaths, action: () => void) {
    const el = add(controls, 'button', 'bdx-tool')
    el.innerHTML = \`<svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="\${toolPaths[key]}"/></svg>\`
    el.type = 'button'
    el.dataset.tool = key
    el.title = t(key)
    el.setAttribute('aria-label', el.title)
    el.addEventListener('click', action, { signal })
    return el
  }
  function focusable() {
    stage.setAttribute('role', 'group')
    stage.setAttribute('aria-label', hint.textContent ?? '')
    stage.tabIndex = 0
  }
  function dispose() {
    lifetime.abort()
    for (const fn of clean) fn()
    shell.remove()
  }
  return {
    stage,
    bar,
    controls,
    readout,
    hint,
    t,
    signal,
    track,
    emit,
    num,
    button,
    focusable,
    dispose,
    options,
  }
}
type Scene = ReturnType<typeof scene>
function center(stage: HTMLElement) {
  return { x: stage.clientWidth / 2, y: stage.clientHeight / 2 }
}
const identity = (): GestureTransform => ({ x: 0, y: 0, scale: 1, rotation: 0 })
function transformDemo(ui: Scene) {
  const { stage, options, num, readout, emit, track, button, focusable, signal } = ui
  focusable()
  const sheet = add(stage, 'div', 'bdx-print')
  sheet.innerHTML = poster()
  const rotation = options.rotation !== false
  const maxScale = num('maxScale', 3)
  let pose = identity(),
    start = identity(),
    previous = identity()
  function draw(next: GestureTransform, type?: string) {
    const half = center(stage)
    pose = {
      ...next,
      x: clamp(next.x, 24 - half.x, half.x - 24),
      y: clamp(next.y, 24 - half.y, half.y - 24),
    }
    const { x, y, scale, rotation } = pose
    sheet.style.transform = \`translate(-50%,-50%) translate(\${x}px,\${y}px) rotate(\${rotation}deg) scale(\${scale})\`
    readout.value = \`\${Math.round(scale * 100)}%   /   \${Math.round(rotation)}°\`
    if (type)
      emit(type, {
        x: rounded(x),
        y: rounded(y),
        scale: rounded(scale),
        rotation: rounded(rotation),
      })
  }
  function adjust(factor: number, degrees: number, pivot = center(stage), type = 'transform') {
    const half = center(stage)
    const scale = clamp(pose.scale * factor, 0.35, maxScale)
    const ratio = scale / pose.scale
    const offset = rotatePoint(
      { x: half.x + pose.x - pivot.x, y: half.y + pose.y - pivot.y },
      degrees,
    )
    draw(
      {
        x: pivot.x - half.x + offset.x * ratio,
        y: pivot.y - half.y + offset.y * ratio,
        scale,
        rotation: pose.rotation + degrees,
      },
      type,
    )
  }
  track(
    gestures(stage, {
      recognizers: ['transform', 'wheel'],
      local: true,
      preventWheel: true,
      onGesture(e) {
        if (e.name === 'wheel') {
          adjust(Math.exp(-e.delta.y * num('sensitivity', 0.002)), 0, e.center, 'wheel')
          return
        }
        if (e.phase === 'start') {
          start = pose
          previous = identity()
        }
        if (e.phase === 'cancel') {
          draw(start, 'cancel')
          return
        }
        const half = center(stage)
        // Apply the change since the last sample to the visible position. A clamped zoom
        // or disabled rotation must not be reapplied around a new center after a finger lifts.
        const point = transformPoint(
          { x: half.x + pose.x, y: half.y + pose.y },
          inverseTransform(previous),
        )
        const anchor = transformPoint(point, e.transform)
        const angle = e.rotation - previous.rotation
        const proposed = pose.scale * (e.scale / previous.scale)
        const scale = clamp(proposed, 0.35, maxScale)
        previous = e.transform
        const correction = rotatePoint(
          { x: anchor.x - e.center.x, y: anchor.y - e.center.y },
          rotation ? 0 : -angle,
        )
        const ratio = scale / proposed
        draw(
          {
            x: e.center.x + correction.x * ratio - half.x,
            y: e.center.y + correction.y * ratio - half.y,
            scale,
            rotation: pose.rotation + (rotation ? angle : 0),
          },
          \`transform.\${e.phase}\`,
        )
      },
    }),
  )
  stage.addEventListener(
    'keydown',
    (e) => {
      const delta = arrows(e)
      if (delta) draw({ ...pose, x: pose.x + delta.x, y: pose.y + delta.y }, 'pan')
    },
    { signal },
  )
  button('zoomOut', () => adjust(1 / 1.2, 0))
  button('zoomIn', () => adjust(1.2, 0))
  if (rotation) {
    button('counter', () => adjust(1, -15))
    button('clockwise', () => adjust(1, 15))
  }
  button('fit', () => draw(identity(), 'reset'))
  draw(pose)
  watchSize(ui, () => draw(pose))
}

export function mount(root: HTMLElement, id: string, options: Options, tools: Tools): () => void {
  const ui = scene(root, id, options, tools)
  if (id === 'resize') return Object.assign(ui.dispose, { update: resizeDemo(ui, tools) })
  if (id === 'group') groupDemo(ui)
  else if (id === 'split') splitDemo(ui)
  else if (id === 'recognizers') recognizersDemo(ui)
  else transformDemo(ui)
  const hints: Record<string, string | undefined> = {
    group: 'group',
    split: 'touchSplit',
    recognizers: options.mode === 'sequence' ? 'touchSequence' : undefined,
    transform: 'touchMove',
  }
  const touchHint = hints[id]
  if (touchHint) {
    ui.hint.classList.add('bdx-keys')
    const text = add(ui.bar, 'p', 'bdx-hint bdx-touch', ui.t(touchHint))
    ui.hint.after(text)
  }
  if (id !== 'group') return ui.dispose
  return Object.assign(ui.dispose, {
    update(next: Options) {
      Object.assign(options, next)
      const hint = ui.t(options.snap === false ? 'group' : 'keyboardAlign')
      ui.hint.textContent = hint
      for (const item of ui.stage.querySelectorAll('.bdx-piece'))
        item.setAttribute('aria-description', hint)
    },
  })
}

function watchSize(ui: Scene, refresh: () => void) {
  let width = ui.stage.clientWidth,
    height = ui.stage.clientHeight
  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = ui.stage
    if (width === clientWidth && height === clientHeight) return
    width = clientWidth
    height = clientHeight
    refresh()
  })
  observer.observe(ui.stage)
  ui.track({ destroy: () => observer.disconnect() })
}

function movable<T>(
  ui: Scene,
  el: HTMLElement,
  read: () => T,
  apply: (start: T, delta: GesturePoint, phase: string, accelerated?: boolean) => void,
) {
  let initial: T
  ui.track(
    drag(el, {
      mode: 'events',
      keyboard: false,
      onDown: () => {
        initial = read()
      },
      onDragMove: (e) => apply(initial, e.displacement, 'move'),
      onRelease: (e) => apply(initial, e.displacement, 'end'),
      onCancel: () => apply(initial, { x: 0, y: 0 }, 'cancel'),
    }),
  )
  el.addEventListener(
    'keydown',
    (e) => {
      const delta = arrows(e)
      if (delta) apply(read(), delta, 'keyboard', e.shiftKey)
    },
    { signal: ui.signal },
  )
}
function position(el: HTMLElement, box: GestureRect, angle = 0) {
  Object.assign(el.style, {
    left: \`\${box.x}px\`,
    top: \`\${box.y}px\`,
    width: \`\${box.width}px\`,
    height: \`\${box.height}px\`,
    transform: \`rotate(\${angle}deg)\`,
  })
}
function boxCenter(box: GestureRect) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

function resizeDemo(ui: Scene, tools: Tools) {
  const { stage, options, num, t, readout, controls, signal, emit } = ui
  const art = add(stage, 'div', 'bdx-art')
  const artboard = add(art, 'div', 'bdx-figure')
  const lines = Array.from(
    { length: 10 },
    (_, i) =>
      \`<path d="M\${-68 + i * 13} 150l100-100h100" fill="none" stroke="#14151b" stroke-width="6"/>\`,
  ).join('')
  artboard.innerHTML = \`<svg viewBox="0 0 240 150" preserveAspectRatio="none" aria-hidden="true"><path fill="#e5f34a" d="M0 0h240v150H0z"/><circle cx="165" cy="72" r="59" fill="#ff652e"/>\${lines}<text x="10" y="28" style="font-family:var(--display,sans-serif)" font-weight="900" font-size="24" letter-spacing="-1.5">02</text><path transform="translate(48 19)" d="\${star}" stroke="black" stroke-width="3"/></svg>\`
  const w = Math.min(stage.clientWidth - 76, 270)
  let rect = {
    x: (stage.clientWidth - w) / 2,
    y: (stage.clientHeight - w * 0.625) / 2,
    width: w,
    height: w * 0.625,
  }
  // A temporary fit at one angle or screen size must not shrink the next rotation.
  let requested = rect
  let angle = num('angle', 0)
  const slider = add(controls, 'input', 'bdx-angle')
  slider.type = 'range'
  slider.min = '-90'
  slider.max = '90'
  slider.step = '5'
  slider.value = String(angle)
  slider.setAttribute('aria-label', t('angle'))
  function draw(proposal: GestureRect, phase?: string) {
    // Reserve touch targets along all four edges even when the artwork is rotated.
    const rad = (angle * Math.PI) / 180
    const c = Math.abs(Math.cos(rad)),
      s = Math.abs(Math.sin(rad))
    const boundW = proposal.width * c + proposal.height * s,
      boundH = proposal.width * s + proposal.height * c
    const scale = Math.max(
      0.1,
      Math.min(1, (stage.clientWidth - 48) / boundW, (stage.clientHeight - 48) / boundH),
    )
    const width = proposal.width * scale,
      height = proposal.height * scale
    const mid = boxCenter(proposal)
    const dx = (boundW * scale) / 2 + 24,
      dy = (boundH * scale) / 2 + 24
    rect = {
      x: clamp(mid.x, dx, stage.clientWidth - dx) - width / 2,
      y: clamp(mid.y, dy, stage.clientHeight - dy) - height / 2,
      width,
      height,
    }
    position(art, rect, angle)
    readout.value = \`\${Math.round(width)} × \${Math.round(height)}  /  \${angle}°\`
    if (phase) emit('resize', { phase, width: rounded(width), height: rounded(height), angle })
  }
  slider.addEventListener(
    'input',
    () => {
      angle = slider.valueAsNumber
      draw(requested, 'rotate')
      tools.onSettingChange?.('angle', angle)
    },
    { signal },
  )
  for (const edge of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const) {
    const knob = add(art, 'button', 'bdx-knob')
    knob.type = 'button'
    knob.dataset.edge = edge
    knob.setAttribute('aria-label', \`\${t('handle')} · \${t(\`edge.\${edge}\`)}\`)
    knob.style.cursor = \`\${edge}-resize\`
    knob.style.top = edge.includes('n') ? '0' : edge.includes('s') ? '100%' : '50%'
    knob.style.left = edge.includes('w') ? '0' : edge.includes('e') ? '100%' : '50%'
    movable(
      ui,
      knob,
      () => rect,
      (start, delta, phase) => {
        const next = resizeRect(start, edge, rotatePoint(delta, -angle), {
          minWidth: 68,
          minHeight: 48,
          aspectRatio: options.aspectRatio !== false,
          fromCenter: options.fromCenter === true,
        })
        const mid = rotatePoint(boxCenter(next), angle, boxCenter(start))
        draw({ ...next, x: mid.x - next.width / 2, y: mid.y - next.height / 2 }, phase)
        requested = rect
      },
    )
  }
  draw(requested)
  watchSize(ui, () => draw(requested))
  return (next: Options) => {
    Object.assign(options, next)
    const degrees = num('angle', 0)
    if (degrees === angle) return
    angle = degrees
    slider.value = String(angle)
    draw(requested)
  }
}

type Piece = GestureRect & { rotation: number }
function extent(items: Piece[]): GestureRect {
  const margins = items.map((item) => {
    const radians = (item.rotation * Math.PI) / 180
    const half = (item.width * (Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)))) / 2
    return { ...boxCenter(item), half }
  })
  const x = Math.min(...margins.map((p) => p.x - p.half)),
    y = Math.min(...margins.map((p) => p.y - p.half))
  return {
    x,
    y,
    width: Math.max(...margins.map((p) => p.x + p.half)) - x,
    height: Math.max(...margins.map((p) => p.y + p.half)) - y,
  }
}
function groupDemo(ui: Scene) {
  const { stage, readout, options, t, button, signal, emit, num } = ui
  if (options.snap !== false) ui.hint.textContent = t('keyboardAlign')
  const selected = new Set([0, 1])
  const outline = add(stage, 'div', 'bdx-selection')
  const guideX = add(stage, 'div', 'bdx-guide bdx-vertical')
  const guideY = add(stage, 'div', 'bdx-guide bdx-horizontal')
  const unit = () =>
    Math.max(1, Math.min(98, stage.clientWidth / 4.6, (stage.clientHeight - 28) / 2.5))
  let mid = center(stage)
  let size = unit()
  function initial() {
    return [
      [-1.68, -1.08],
      [-0.39, -1.08],
      [-1.03, 0.26],
      [0.85, -0.12],
    ].map(([x = 0, y = 0]) => ({
      x: mid.x + x * size,
      y: mid.y + y * size,
      width: size,
      height: size,
      rotation: 0,
    }))
  }
  let pieces = initial()
  const buttons = pieces.map((_, id) => {
    const node = add(stage, 'button', 'bdx-piece')
    node.type = 'button'
    node.setAttribute('aria-label', \`\${t('shape')} \${id + 1}\`)
    node.setAttribute('aria-description', ui.hint.textContent ?? '')
    add(node, 'span', 'bdx-check').setAttribute('aria-hidden', 'true')
    node.dataset.index = String(id)
    node.addEventListener(
      'click',
      () => {
        if (selected.has(id)) selected.delete(id)
        else selected.add(id)
        render()
        emit('select', { count: selected.size })
      },
      { signal },
    )
    movable(
      ui,
      node,
      () => pieces,
      (before, delta, phase, accelerated) => {
        if (!selected.has(id)) {
          selected.clear()
          selected.add(id)
        }
        move(before, { ...identity(), ...delta }, phase, accelerated)
      },
    )
    return node
  })
  const active = (list: Piece[]) => list.filter((_, id) => selected.has(id))
  function render() {
    buttons.forEach((btn, id) => {
      const piece = pieces[id]
      if (piece) position(btn, piece, piece.rotation)
      btn.setAttribute('aria-pressed', String(selected.has(id)))
    })
    readout.value = \`\${t('selected')}   \${selected.size} / \${pieces.length}\`
    outline.hidden = !selected.size
    if (selected.size) position(outline, extent(active(pieces)))
    for (const control of actions) control.disabled = !selected.size
    guideX.hidden = guideY.hidden = true
  }
  function move(before: Piece[], delta: GestureTransform, phase: string, accelerated = false) {
    if (!selected.size) return
    if (phase === 'cancel') {
      pieces = before
      render()
      return
    }
    const transformed = transformGroup(before, delta)
    const box = extent(active(transformed))
    if (
      box.width > stage.clientWidth - 28 ||
      box.height > stage.clientHeight - 28 ||
      (delta.scale < 1 && active(transformed).some((p) => p.width < 36))
    )
      return
    const others = before.filter((_, id) => !selected.has(id)).map((p) => extent([p]))
    const snap = options.snap !== false && (phase === 'move' || phase === 'end' || accelerated)
    const aligned = snap
      ? alignRect(box, others, { threshold: num('threshold', 8), gap: num('gap', 12) })
      : box
    const x = clamp(aligned.x, 14, stage.clientWidth - 14 - box.width),
      y = clamp(aligned.y, 14, stage.clientHeight - 14 - box.height)
    const shift = { x: x - box.x, y: y - box.y }
    pieces = before.map((piece, id) => {
      const next = transformed[id]
      return selected.has(id) && next
        ? { ...next, x: next.x + shift.x, y: next.y + shift.y }
        : piece
    })
    render()
    if (snap && phase === 'move') {
      guideX.hidden = aligned.x === box.x
      guideY.hidden = aligned.y === box.y
      guideX.style.left = \`\${x}px\`
      guideY.style.top = \`\${y}px\`
    }
    emit('group', {
      phase,
      count: selected.size,
      x: rounded(x),
      y: rounded(y),
      rotation: delta.rotation,
      scale: delta.scale,
      snapped: aligned.x !== box.x || aligned.y !== box.y,
    })
  }
  function adjust(scale: number, rotation: number) {
    if (!selected.size) return
    const pivot = boxCenter(extent(active(pieces)))
    const offset = rotatePoint(pivot, rotation)
    move(
      pieces,
      { x: pivot.x - offset.x * scale, y: pivot.y - offset.y * scale, scale, rotation },
      'transform',
    )
  }
  const actions = [
    button('zoomOut', () => adjust(1 / 1.1, 0)),
    button('zoomIn', () => adjust(1.1, 0)),
    button('counter', () => adjust(1, -15)),
    button('clockwise', () => adjust(1, 15)),
  ]
  render()
  watchSize(ui, () => {
    if (!stage.clientWidth || !stage.clientHeight) return
    // The same stage moves into the parameter sheet. Keep edits relative to its center.
    const next = center(stage)
    const ratio = unit() / size
    pieces = pieces.map((piece) => {
      const side = piece.width * ratio
      const half = (extent([piece]).width * ratio) / 2
      const p = boxCenter(piece)
      return {
        ...piece,
        x: clamp(next.x + (p.x - mid.x) * ratio, half, 2 * next.x - half) - side / 2,
        y: clamp(next.y + (p.y - mid.y) * ratio, half, 2 * next.y - half) - side / 2,
        width: side,
        height: side,
      }
    })
    mid = next
    size = unit()
    render()
  })
}

function splitDemo(ui: Scene) {
  const { stage, readout, num, t, signal, emit, controls } = ui
  const left = add(stage, 'div', 'bdx-pane bdx-sky')
  const right = add(stage, 'div', 'bdx-pane bdx-sun')
  const divider = add(stage, 'div', 'bdx-divider')
  const dimensions = add(controls, 'output', 'bdx-units')
  const arcs = Array.from(
    { length: 12 },
    (_, i) =>
      \`<ellipse cx="140" cy="256" rx="\${15 + i * 14}" ry="122" stroke="#f7f5ec" fill="none" stroke-width="1.5"/>\`,
  ).join('')
  left.innerHTML = \`<svg viewBox="0 0 280 290" aria-hidden="true"><circle cx="140" cy="105" r="53" fill="#e5f34a"/><path d="M0 152h280v138H0z" fill="#3858fa"/>\${arcs}</svg>\`
  const rays = Array.from(
    { length: 26 },
    (_, i) =>
      \`<path d="M140 145l-8 -115h16z" fill="#16171c" transform="rotate(\${(i * 360) / 26} 140 145)"/>\`,
  ).join('')
  right.innerHTML = \`<svg viewBox="0 0 280 290" aria-hidden="true">\${rays}<circle cx="140" cy="145" r="44" fill="#f9f6ed"/></svg>\`
  add(left, 'span', 'bdx-num', '01')
  add(right, 'span', 'bdx-num', '02')
  divider.setAttribute('role', 'separator')
  divider.tabIndex = 0
  divider.setAttribute('aria-label', t('divider'))
  divider.setAttribute('aria-orientation', 'vertical')
  let ratio = num('start', 42) / 100
  function update(start: number, delta: number, phase?: string) {
    const width = stage.clientWidth
    if (!width) return
    const min = Math.min(num('min', 64), width / 2)
    const [a = 0, b = 0] = resizeSplit([width * start, width * (1 - start)], 0, delta, { min })
    ratio = a / width
    left.style.width = \`\${a}px\`
    right.style.width = \`\${b}px\`
    divider.style.left = \`\${a}px\`
    divider.setAttribute('aria-valuenow', String(Math.round(ratio * 100)))
    divider.setAttribute('aria-valuemin', String(Math.round((min / width) * 100)))
    divider.setAttribute('aria-valuemax', String(Math.round(((width - min) / width) * 100)))
    readout.value = \`\${Math.round(ratio * 100)}% / \${100 - Math.round(ratio * 100)}%\`
    dimensions.value = \`\${Math.round(a)} px  /  \${Math.round(b)} px\`
    if (phase) emit('split', { phase, left: rounded(a), right: rounded(b) })
  }
  movable(
    ui,
    divider,
    () => ratio,
    (base, delta, phase) => update(base, delta.x, phase),
  )
  divider.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Home' && e.key !== 'End') return
      e.preventDefault()
      update(ratio, e.key === 'Home' ? -stage.clientWidth : stage.clientWidth, 'keyboard')
    },
    { signal },
  )
  watchSize(ui, () => update(ratio, 0))
  update(ratio, 0)
}

function recognizersDemo(ui: Scene) {
  const { focusable, stage, hint, controls, readout, t, track, emit, options, num, signal } = ui
  const mode =
    options.mode === 'race' || options.mode === 'sequence' || options.mode === 'exclusive'
      ? options.mode
      : 'simultaneous'
  if (mode === 'sequence') hint.textContent = t('sequence')
  focusable()
  if (mode !== 'sequence') add(stage, 'div', 'bdx-edge', '›')
  const radar = add(stage, 'div', 'bdx-radar')
  radar.setAttribute('aria-hidden', 'true')
  const dial = Array.from(
    { length: 32 },
    (_, index) =>
      \`<path d="M100 8v\${index % 4 ? 5 : 13}" transform="rotate(\${index * 11.25} 100 100)" stroke="\${index % 4 ? '#898d99' : '#f7f6eb'}" stroke-width="2"/>\`,
  ).join('')
  radar.innerHTML = \`<svg viewBox="0 0 200 200">\${dial}<circle cx="100" cy="100" r="68" fill="none" stroke="#525764"/><circle cx="100" cy="100" r="52" fill="#e5f34a"/><path d="M77 123l45-45m-42 0h42v42" fill="none" stroke="#17191f" stroke-width="12"/></svg>\`
  const status = add(stage, 'div', 'bdx-signal', t('ready'))
  status.setAttribute('role', 'status')
  const key = add(controls, 'button', 'bdx-kbd', t('keys'))
  key.type = 'button'
  key.addEventListener('click', () => stage.focus(), { signal })
  readout.value = '0 px/s'
  const matches = new Set<string>()
  const begin = () => {
    matches.clear()
    status.textContent = '…'
    readout.value = '0 px/s'
  }
  stage.addEventListener('pointerdown', begin, { signal })
  const hold = { name: 'longPress' as const, delay: num('delay', 450) }
  const config: GestureOptions = {
    mode,
    recognizers:
      mode === 'sequence'
        ? [hold, 'pan']
        : [
            { name: 'edge', inset: 30, priority: 4 },
            { name: 'flick', minSpeed: num('minSpeed', 500), priority: 3 },
            { name: 'swipe', priority: 2 },
            hold,
            'doubleTap',
            'tap',
            'pan',
          ],
    onGesture(e) {
      if (signal.aborted) return
      if (e.phase === 'cancel') matches.delete(e.name)
      else matches.add(e.name)
      status.textContent = [...matches].map(t).join(' · ') || t('cancel')
      const speed = Math.round(e.speed)
      readout.value = \`\${speed} px/s\`
      const { x, y } = e.translation
      radar.style.transform = \`translate(\${clamp(x / 4, -40, 40)}px,\${clamp(y / 4, -25, 25)}px)\`
      const angle = speed ? (Math.atan2(e.velocity.y, e.velocity.x) * 180) / Math.PI + 45 : 0
      const arrow = radar.querySelector('svg')
      if (arrow && speed) arrow.style.transform = \`rotate(\${angle}deg)\`
      emit(e.name, { phase: e.phase, speed, x: rounded(x), y: rounded(y), mode })
    },
  }
  track(gestures(stage, { ...config, local: true }))
  // A keyboard contact uses real key timing and the same recognizers as pointer input.
  const keys = createGestures(config)
  let cursor: GesturePoint | undefined
  let timer: number | undefined
  function schedule() {
    window.clearTimeout(timer)
    const due = keys.nextDeadline()
    if (due !== undefined)
      timer = window.setTimeout(
        () => {
          keys.advance(performance.now())
          schedule()
        },
        Math.max(0, due - performance.now()),
      )
  }
  function send(type: 'down' | 'move' | 'up') {
    if (!cursor) return
    keys.input({ type, id: 1, pointerType: 'keyboard', ...cursor, time: performance.now() })
    schedule()
  }
  function cancel() {
    if (!cursor) return
    cursor = undefined
    window.clearTimeout(timer)
    keys.cancel('keyboard')
  }
  stage.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        cancel()
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        if (cursor) return
        begin()
        cursor = event.shiftKey ? { x: 0, y: stage.clientHeight / 2 } : center(stage)
        send('down')
      } else if (cursor) {
        const delta = arrows(event)
        if (!delta) return
        cursor = { x: cursor.x + delta.x * 10, y: cursor.y + delta.y * 10 }
        send('move')
      }
    },
    { signal },
  )
  stage.addEventListener(
    'keyup',
    (event) => {
      if (event.code !== 'Space') return
      event.preventDefault()
      send('up')
      cursor = undefined
    },
    { signal },
  )
  stage.addEventListener('blur', cancel, { signal })
  track({
    destroy() {
      window.clearTimeout(timer)
      keys.destroy()
    },
  })
}
`,js:`import { drag } from 'better-drag';
import { alignRect, createGestures, gestures, inverseTransform, resizeRect, resizeSplit, rotatePoint, transformGroup, transformPoint, } from 'better-drag/gestures';
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const rounded = (n) => Math.round(n * 100) / 100;
function add(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text !== undefined)
        el.textContent = text;
    parent.append(el);
    return el;
}
function arrows(e) {
    const step = e.shiftKey ? 25 : 5;
    const delta = {
        ArrowLeft: { x: -step, y: 0 },
        ArrowRight: { x: step, y: 0 },
        ArrowUp: { x: 0, y: -step },
        ArrowDown: { x: 0, y: step },
    };
    const point = delta[e.key];
    if (point)
        e.preventDefault();
    return point;
}
const toolPaths = {
    zoomOut: 'M5 12h14',
    zoomIn: 'M5 12h14M12 5v14',
    counter: 'M4 5v6h6M4 11a8 8 0 1 1 2 7',
    clockwise: 'M20 5v6h-6M20 11a8 8 0 1 0 -2 7',
    fit: 'M5 12a7 7 0 1 0 14 0 7 7 0 1 0 -14 0M2 12h5m10 0h5M12 2v5m0 10v5',
};
const star = 'M0 -8V8M-8 0H8M-5.7 -5.7L5.7 5.7M5.7 -5.7L-5.7 5.7';
function poster() {
    const rings = Array.from({ length: 10 }, (_, i) => \`<ellipse cx="99" cy="133" rx="\${15 + i * 6}" ry="84" transform="rotate(\${-38 + i * 7} 99 133)" fill="none" stroke="#e5f34a" stroke-width="1.4"/>\`).join('');
    return \`<svg viewBox="0 0 200 242" width="100%" height="100%" aria-hidden="true">
 <path fill="#3858fa" d="M0 0h200v242H0z"/>
 <g fill="#faf8ee" style="font-family:var(--display,sans-serif)" font-weight="900">
 <text x="9" y="40" font-size="42" letter-spacing="-3">ORBIT</text>
 <text x="190" y="20" text-anchor="end" font-size="11">06/26</text>
 <path transform="translate(184 32) scale(.75)" d="\${star}" stroke="#faf8ee" stroke-width="2.5"/>
 </g>
 <circle cx="100" cy="133" r="52" fill="#111625"/>
 \${rings}
 <circle cx="146" cy="89" r="23" fill="#ff652e"/>
 <circle cx="59" cy="193" r="10" fill="#e5f34a"/>
 <path stroke="#f6f2ec" d="M10 225h180M10 230h180" stroke-width="1.5"/>
 </svg>\`;
}
function scene(root, id, options, tools) {
    const shell = add(root, 'div', 'bd-transform');
    shell.dataset.example = id;
    const t = (key) => tools.t(\`transform.\${key}\`);
    const stage = add(shell, 'div', 'bdx-stage');
    const bar = add(shell, 'div', 'bdx-bar');
    const hint = add(bar, 'p', 'bdx-hint', t(id));
    const controls = add(bar, 'div', 'bdx-tools');
    const readout = add(id === 'resize' || id === 'group' ? bar : stage, 'output', 'bdx-readout');
    const lifetime = new AbortController();
    const { signal } = lifetime;
    const clean = [];
    const track = (binding) => clean.push(() => binding.destroy());
    const emit = (type, values) => {
        if (!signal.aborted)
            tools.emit(type, values);
    };
    const num = (key, fallback) => typeof options[key] === 'number' && Number.isFinite(options[key]) ? options[key] : fallback;
    function button(key, action) {
        const el = add(controls, 'button', 'bdx-tool');
        el.innerHTML = \`<svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="\${toolPaths[key]}"/></svg>\`;
        el.type = 'button';
        el.dataset.tool = key;
        el.title = t(key);
        el.setAttribute('aria-label', el.title);
        el.addEventListener('click', action, { signal });
        return el;
    }
    function focusable() {
        stage.setAttribute('role', 'group');
        stage.setAttribute('aria-label', hint.textContent ?? '');
        stage.tabIndex = 0;
    }
    function dispose() {
        lifetime.abort();
        for (const fn of clean)
            fn();
        shell.remove();
    }
    return {
        stage,
        bar,
        controls,
        readout,
        hint,
        t,
        signal,
        track,
        emit,
        num,
        button,
        focusable,
        dispose,
        options,
    };
}
function center(stage) {
    return { x: stage.clientWidth / 2, y: stage.clientHeight / 2 };
}
const identity = () => ({ x: 0, y: 0, scale: 1, rotation: 0 });
function transformDemo(ui) {
    const { stage, options, num, readout, emit, track, button, focusable, signal } = ui;
    focusable();
    const sheet = add(stage, 'div', 'bdx-print');
    sheet.innerHTML = poster();
    const rotation = options.rotation !== false;
    const maxScale = num('maxScale', 3);
    let pose = identity(), start = identity(), previous = identity();
    function draw(next, type) {
        const half = center(stage);
        pose = {
            ...next,
            x: clamp(next.x, 24 - half.x, half.x - 24),
            y: clamp(next.y, 24 - half.y, half.y - 24),
        };
        const { x, y, scale, rotation } = pose;
        sheet.style.transform = \`translate(-50%,-50%) translate(\${x}px,\${y}px) rotate(\${rotation}deg) scale(\${scale})\`;
        readout.value = \`\${Math.round(scale * 100)}%   /   \${Math.round(rotation)}°\`;
        if (type)
            emit(type, {
                x: rounded(x),
                y: rounded(y),
                scale: rounded(scale),
                rotation: rounded(rotation),
            });
    }
    function adjust(factor, degrees, pivot = center(stage), type = 'transform') {
        const half = center(stage);
        const scale = clamp(pose.scale * factor, 0.35, maxScale);
        const ratio = scale / pose.scale;
        const offset = rotatePoint({ x: half.x + pose.x - pivot.x, y: half.y + pose.y - pivot.y }, degrees);
        draw({
            x: pivot.x - half.x + offset.x * ratio,
            y: pivot.y - half.y + offset.y * ratio,
            scale,
            rotation: pose.rotation + degrees,
        }, type);
    }
    track(gestures(stage, {
        recognizers: ['transform', 'wheel'],
        local: true,
        preventWheel: true,
        onGesture(e) {
            if (e.name === 'wheel') {
                adjust(Math.exp(-e.delta.y * num('sensitivity', 0.002)), 0, e.center, 'wheel');
                return;
            }
            if (e.phase === 'start') {
                start = pose;
                previous = identity();
            }
            if (e.phase === 'cancel') {
                draw(start, 'cancel');
                return;
            }
            const half = center(stage);
            // Apply the change since the last sample to the visible position. A clamped zoom
            // or disabled rotation must not be reapplied around a new center after a finger lifts.
            const point = transformPoint({ x: half.x + pose.x, y: half.y + pose.y }, inverseTransform(previous));
            const anchor = transformPoint(point, e.transform);
            const angle = e.rotation - previous.rotation;
            const proposed = pose.scale * (e.scale / previous.scale);
            const scale = clamp(proposed, 0.35, maxScale);
            previous = e.transform;
            const correction = rotatePoint({ x: anchor.x - e.center.x, y: anchor.y - e.center.y }, rotation ? 0 : -angle);
            const ratio = scale / proposed;
            draw({
                x: e.center.x + correction.x * ratio - half.x,
                y: e.center.y + correction.y * ratio - half.y,
                scale,
                rotation: pose.rotation + (rotation ? angle : 0),
            }, \`transform.\${e.phase}\`);
        },
    }));
    stage.addEventListener('keydown', (e) => {
        const delta = arrows(e);
        if (delta)
            draw({ ...pose, x: pose.x + delta.x, y: pose.y + delta.y }, 'pan');
    }, { signal });
    button('zoomOut', () => adjust(1 / 1.2, 0));
    button('zoomIn', () => adjust(1.2, 0));
    if (rotation) {
        button('counter', () => adjust(1, -15));
        button('clockwise', () => adjust(1, 15));
    }
    button('fit', () => draw(identity(), 'reset'));
    draw(pose);
    watchSize(ui, () => draw(pose));
}
export function mount(root, id, options, tools) {
    const ui = scene(root, id, options, tools);
    if (id === 'resize')
        return Object.assign(ui.dispose, { update: resizeDemo(ui, tools) });
    if (id === 'group')
        groupDemo(ui);
    else if (id === 'split')
        splitDemo(ui);
    else if (id === 'recognizers')
        recognizersDemo(ui);
    else
        transformDemo(ui);
    const hints = {
        group: 'group',
        split: 'touchSplit',
        recognizers: options.mode === 'sequence' ? 'touchSequence' : undefined,
        transform: 'touchMove',
    };
    const touchHint = hints[id];
    if (touchHint) {
        ui.hint.classList.add('bdx-keys');
        const text = add(ui.bar, 'p', 'bdx-hint bdx-touch', ui.t(touchHint));
        ui.hint.after(text);
    }
    if (id !== 'group')
        return ui.dispose;
    return Object.assign(ui.dispose, {
        update(next) {
            Object.assign(options, next);
            const hint = ui.t(options.snap === false ? 'group' : 'keyboardAlign');
            ui.hint.textContent = hint;
            for (const item of ui.stage.querySelectorAll('.bdx-piece'))
                item.setAttribute('aria-description', hint);
        },
    });
}
function watchSize(ui, refresh) {
    let width = ui.stage.clientWidth, height = ui.stage.clientHeight;
    const observer = new ResizeObserver(() => {
        const { clientWidth, clientHeight } = ui.stage;
        if (width === clientWidth && height === clientHeight)
            return;
        width = clientWidth;
        height = clientHeight;
        refresh();
    });
    observer.observe(ui.stage);
    ui.track({ destroy: () => observer.disconnect() });
}
function movable(ui, el, read, apply) {
    let initial;
    ui.track(drag(el, {
        mode: 'events',
        keyboard: false,
        onDown: () => {
            initial = read();
        },
        onDragMove: (e) => apply(initial, e.displacement, 'move'),
        onRelease: (e) => apply(initial, e.displacement, 'end'),
        onCancel: () => apply(initial, { x: 0, y: 0 }, 'cancel'),
    }));
    el.addEventListener('keydown', (e) => {
        const delta = arrows(e);
        if (delta)
            apply(read(), delta, 'keyboard', e.shiftKey);
    }, { signal: ui.signal });
}
function position(el, box, angle = 0) {
    Object.assign(el.style, {
        left: \`\${box.x}px\`,
        top: \`\${box.y}px\`,
        width: \`\${box.width}px\`,
        height: \`\${box.height}px\`,
        transform: \`rotate(\${angle}deg)\`,
    });
}
function boxCenter(box) {
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
function resizeDemo(ui, tools) {
    const { stage, options, num, t, readout, controls, signal, emit } = ui;
    const art = add(stage, 'div', 'bdx-art');
    const artboard = add(art, 'div', 'bdx-figure');
    const lines = Array.from({ length: 10 }, (_, i) => \`<path d="M\${-68 + i * 13} 150l100-100h100" fill="none" stroke="#14151b" stroke-width="6"/>\`).join('');
    artboard.innerHTML = \`<svg viewBox="0 0 240 150" preserveAspectRatio="none" aria-hidden="true"><path fill="#e5f34a" d="M0 0h240v150H0z"/><circle cx="165" cy="72" r="59" fill="#ff652e"/>\${lines}<text x="10" y="28" style="font-family:var(--display,sans-serif)" font-weight="900" font-size="24" letter-spacing="-1.5">02</text><path transform="translate(48 19)" d="\${star}" stroke="black" stroke-width="3"/></svg>\`;
    const w = Math.min(stage.clientWidth - 76, 270);
    let rect = {
        x: (stage.clientWidth - w) / 2,
        y: (stage.clientHeight - w * 0.625) / 2,
        width: w,
        height: w * 0.625,
    };
    // A temporary fit at one angle or screen size must not shrink the next rotation.
    let requested = rect;
    let angle = num('angle', 0);
    const slider = add(controls, 'input', 'bdx-angle');
    slider.type = 'range';
    slider.min = '-90';
    slider.max = '90';
    slider.step = '5';
    slider.value = String(angle);
    slider.setAttribute('aria-label', t('angle'));
    function draw(proposal, phase) {
        // Reserve touch targets along all four edges even when the artwork is rotated.
        const rad = (angle * Math.PI) / 180;
        const c = Math.abs(Math.cos(rad)), s = Math.abs(Math.sin(rad));
        const boundW = proposal.width * c + proposal.height * s, boundH = proposal.width * s + proposal.height * c;
        const scale = Math.max(0.1, Math.min(1, (stage.clientWidth - 48) / boundW, (stage.clientHeight - 48) / boundH));
        const width = proposal.width * scale, height = proposal.height * scale;
        const mid = boxCenter(proposal);
        const dx = (boundW * scale) / 2 + 24, dy = (boundH * scale) / 2 + 24;
        rect = {
            x: clamp(mid.x, dx, stage.clientWidth - dx) - width / 2,
            y: clamp(mid.y, dy, stage.clientHeight - dy) - height / 2,
            width,
            height,
        };
        position(art, rect, angle);
        readout.value = \`\${Math.round(width)} × \${Math.round(height)}  /  \${angle}°\`;
        if (phase)
            emit('resize', { phase, width: rounded(width), height: rounded(height), angle });
    }
    slider.addEventListener('input', () => {
        angle = slider.valueAsNumber;
        draw(requested, 'rotate');
        tools.onSettingChange?.('angle', angle);
    }, { signal });
    for (const edge of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
        const knob = add(art, 'button', 'bdx-knob');
        knob.type = 'button';
        knob.dataset.edge = edge;
        knob.setAttribute('aria-label', \`\${t('handle')} · \${t(\`edge.\${edge}\`)}\`);
        knob.style.cursor = \`\${edge}-resize\`;
        knob.style.top = edge.includes('n') ? '0' : edge.includes('s') ? '100%' : '50%';
        knob.style.left = edge.includes('w') ? '0' : edge.includes('e') ? '100%' : '50%';
        movable(ui, knob, () => rect, (start, delta, phase) => {
            const next = resizeRect(start, edge, rotatePoint(delta, -angle), {
                minWidth: 68,
                minHeight: 48,
                aspectRatio: options.aspectRatio !== false,
                fromCenter: options.fromCenter === true,
            });
            const mid = rotatePoint(boxCenter(next), angle, boxCenter(start));
            draw({ ...next, x: mid.x - next.width / 2, y: mid.y - next.height / 2 }, phase);
            requested = rect;
        });
    }
    draw(requested);
    watchSize(ui, () => draw(requested));
    return (next) => {
        Object.assign(options, next);
        const degrees = num('angle', 0);
        if (degrees === angle)
            return;
        angle = degrees;
        slider.value = String(angle);
        draw(requested);
    };
}
function extent(items) {
    const margins = items.map((item) => {
        const radians = (item.rotation * Math.PI) / 180;
        const half = (item.width * (Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)))) / 2;
        return { ...boxCenter(item), half };
    });
    const x = Math.min(...margins.map((p) => p.x - p.half)), y = Math.min(...margins.map((p) => p.y - p.half));
    return {
        x,
        y,
        width: Math.max(...margins.map((p) => p.x + p.half)) - x,
        height: Math.max(...margins.map((p) => p.y + p.half)) - y,
    };
}
function groupDemo(ui) {
    const { stage, readout, options, t, button, signal, emit, num } = ui;
    if (options.snap !== false)
        ui.hint.textContent = t('keyboardAlign');
    const selected = new Set([0, 1]);
    const outline = add(stage, 'div', 'bdx-selection');
    const guideX = add(stage, 'div', 'bdx-guide bdx-vertical');
    const guideY = add(stage, 'div', 'bdx-guide bdx-horizontal');
    const unit = () => Math.max(1, Math.min(98, stage.clientWidth / 4.6, (stage.clientHeight - 28) / 2.5));
    let mid = center(stage);
    let size = unit();
    function initial() {
        return [
            [-1.68, -1.08],
            [-0.39, -1.08],
            [-1.03, 0.26],
            [0.85, -0.12],
        ].map(([x = 0, y = 0]) => ({
            x: mid.x + x * size,
            y: mid.y + y * size,
            width: size,
            height: size,
            rotation: 0,
        }));
    }
    let pieces = initial();
    const buttons = pieces.map((_, id) => {
        const node = add(stage, 'button', 'bdx-piece');
        node.type = 'button';
        node.setAttribute('aria-label', \`\${t('shape')} \${id + 1}\`);
        node.setAttribute('aria-description', ui.hint.textContent ?? '');
        add(node, 'span', 'bdx-check').setAttribute('aria-hidden', 'true');
        node.dataset.index = String(id);
        node.addEventListener('click', () => {
            if (selected.has(id))
                selected.delete(id);
            else
                selected.add(id);
            render();
            emit('select', { count: selected.size });
        }, { signal });
        movable(ui, node, () => pieces, (before, delta, phase, accelerated) => {
            if (!selected.has(id)) {
                selected.clear();
                selected.add(id);
            }
            move(before, { ...identity(), ...delta }, phase, accelerated);
        });
        return node;
    });
    const active = (list) => list.filter((_, id) => selected.has(id));
    function render() {
        buttons.forEach((btn, id) => {
            const piece = pieces[id];
            if (piece)
                position(btn, piece, piece.rotation);
            btn.setAttribute('aria-pressed', String(selected.has(id)));
        });
        readout.value = \`\${t('selected')}   \${selected.size} / \${pieces.length}\`;
        outline.hidden = !selected.size;
        if (selected.size)
            position(outline, extent(active(pieces)));
        for (const control of actions)
            control.disabled = !selected.size;
        guideX.hidden = guideY.hidden = true;
    }
    function move(before, delta, phase, accelerated = false) {
        if (!selected.size)
            return;
        if (phase === 'cancel') {
            pieces = before;
            render();
            return;
        }
        const transformed = transformGroup(before, delta);
        const box = extent(active(transformed));
        if (box.width > stage.clientWidth - 28 ||
            box.height > stage.clientHeight - 28 ||
            (delta.scale < 1 && active(transformed).some((p) => p.width < 36)))
            return;
        const others = before.filter((_, id) => !selected.has(id)).map((p) => extent([p]));
        const snap = options.snap !== false && (phase === 'move' || phase === 'end' || accelerated);
        const aligned = snap
            ? alignRect(box, others, { threshold: num('threshold', 8), gap: num('gap', 12) })
            : box;
        const x = clamp(aligned.x, 14, stage.clientWidth - 14 - box.width), y = clamp(aligned.y, 14, stage.clientHeight - 14 - box.height);
        const shift = { x: x - box.x, y: y - box.y };
        pieces = before.map((piece, id) => {
            const next = transformed[id];
            return selected.has(id) && next
                ? { ...next, x: next.x + shift.x, y: next.y + shift.y }
                : piece;
        });
        render();
        if (snap && phase === 'move') {
            guideX.hidden = aligned.x === box.x;
            guideY.hidden = aligned.y === box.y;
            guideX.style.left = \`\${x}px\`;
            guideY.style.top = \`\${y}px\`;
        }
        emit('group', {
            phase,
            count: selected.size,
            x: rounded(x),
            y: rounded(y),
            rotation: delta.rotation,
            scale: delta.scale,
            snapped: aligned.x !== box.x || aligned.y !== box.y,
        });
    }
    function adjust(scale, rotation) {
        if (!selected.size)
            return;
        const pivot = boxCenter(extent(active(pieces)));
        const offset = rotatePoint(pivot, rotation);
        move(pieces, { x: pivot.x - offset.x * scale, y: pivot.y - offset.y * scale, scale, rotation }, 'transform');
    }
    const actions = [
        button('zoomOut', () => adjust(1 / 1.1, 0)),
        button('zoomIn', () => adjust(1.1, 0)),
        button('counter', () => adjust(1, -15)),
        button('clockwise', () => adjust(1, 15)),
    ];
    render();
    watchSize(ui, () => {
        if (!stage.clientWidth || !stage.clientHeight)
            return;
        // The same stage moves into the parameter sheet. Keep edits relative to its center.
        const next = center(stage);
        const ratio = unit() / size;
        pieces = pieces.map((piece) => {
            const side = piece.width * ratio;
            const half = (extent([piece]).width * ratio) / 2;
            const p = boxCenter(piece);
            return {
                ...piece,
                x: clamp(next.x + (p.x - mid.x) * ratio, half, 2 * next.x - half) - side / 2,
                y: clamp(next.y + (p.y - mid.y) * ratio, half, 2 * next.y - half) - side / 2,
                width: side,
                height: side,
            };
        });
        mid = next;
        size = unit();
        render();
    });
}
function splitDemo(ui) {
    const { stage, readout, num, t, signal, emit, controls } = ui;
    const left = add(stage, 'div', 'bdx-pane bdx-sky');
    const right = add(stage, 'div', 'bdx-pane bdx-sun');
    const divider = add(stage, 'div', 'bdx-divider');
    const dimensions = add(controls, 'output', 'bdx-units');
    const arcs = Array.from({ length: 12 }, (_, i) => \`<ellipse cx="140" cy="256" rx="\${15 + i * 14}" ry="122" stroke="#f7f5ec" fill="none" stroke-width="1.5"/>\`).join('');
    left.innerHTML = \`<svg viewBox="0 0 280 290" aria-hidden="true"><circle cx="140" cy="105" r="53" fill="#e5f34a"/><path d="M0 152h280v138H0z" fill="#3858fa"/>\${arcs}</svg>\`;
    const rays = Array.from({ length: 26 }, (_, i) => \`<path d="M140 145l-8 -115h16z" fill="#16171c" transform="rotate(\${(i * 360) / 26} 140 145)"/>\`).join('');
    right.innerHTML = \`<svg viewBox="0 0 280 290" aria-hidden="true">\${rays}<circle cx="140" cy="145" r="44" fill="#f9f6ed"/></svg>\`;
    add(left, 'span', 'bdx-num', '01');
    add(right, 'span', 'bdx-num', '02');
    divider.setAttribute('role', 'separator');
    divider.tabIndex = 0;
    divider.setAttribute('aria-label', t('divider'));
    divider.setAttribute('aria-orientation', 'vertical');
    let ratio = num('start', 42) / 100;
    function update(start, delta, phase) {
        const width = stage.clientWidth;
        if (!width)
            return;
        const min = Math.min(num('min', 64), width / 2);
        const [a = 0, b = 0] = resizeSplit([width * start, width * (1 - start)], 0, delta, { min });
        ratio = a / width;
        left.style.width = \`\${a}px\`;
        right.style.width = \`\${b}px\`;
        divider.style.left = \`\${a}px\`;
        divider.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
        divider.setAttribute('aria-valuemin', String(Math.round((min / width) * 100)));
        divider.setAttribute('aria-valuemax', String(Math.round(((width - min) / width) * 100)));
        readout.value = \`\${Math.round(ratio * 100)}% / \${100 - Math.round(ratio * 100)}%\`;
        dimensions.value = \`\${Math.round(a)} px  /  \${Math.round(b)} px\`;
        if (phase)
            emit('split', { phase, left: rounded(a), right: rounded(b) });
    }
    movable(ui, divider, () => ratio, (base, delta, phase) => update(base, delta.x, phase));
    divider.addEventListener('keydown', (e) => {
        if (e.key !== 'Home' && e.key !== 'End')
            return;
        e.preventDefault();
        update(ratio, e.key === 'Home' ? -stage.clientWidth : stage.clientWidth, 'keyboard');
    }, { signal });
    watchSize(ui, () => update(ratio, 0));
    update(ratio, 0);
}
function recognizersDemo(ui) {
    const { focusable, stage, hint, controls, readout, t, track, emit, options, num, signal } = ui;
    const mode = options.mode === 'race' || options.mode === 'sequence' || options.mode === 'exclusive'
        ? options.mode
        : 'simultaneous';
    if (mode === 'sequence')
        hint.textContent = t('sequence');
    focusable();
    if (mode !== 'sequence')
        add(stage, 'div', 'bdx-edge', '›');
    const radar = add(stage, 'div', 'bdx-radar');
    radar.setAttribute('aria-hidden', 'true');
    const dial = Array.from({ length: 32 }, (_, index) => \`<path d="M100 8v\${index % 4 ? 5 : 13}" transform="rotate(\${index * 11.25} 100 100)" stroke="\${index % 4 ? '#898d99' : '#f7f6eb'}" stroke-width="2"/>\`).join('');
    radar.innerHTML = \`<svg viewBox="0 0 200 200">\${dial}<circle cx="100" cy="100" r="68" fill="none" stroke="#525764"/><circle cx="100" cy="100" r="52" fill="#e5f34a"/><path d="M77 123l45-45m-42 0h42v42" fill="none" stroke="#17191f" stroke-width="12"/></svg>\`;
    const status = add(stage, 'div', 'bdx-signal', t('ready'));
    status.setAttribute('role', 'status');
    const key = add(controls, 'button', 'bdx-kbd', t('keys'));
    key.type = 'button';
    key.addEventListener('click', () => stage.focus(), { signal });
    readout.value = '0 px/s';
    const matches = new Set();
    const begin = () => {
        matches.clear();
        status.textContent = '…';
        readout.value = '0 px/s';
    };
    stage.addEventListener('pointerdown', begin, { signal });
    const hold = { name: 'longPress', delay: num('delay', 450) };
    const config = {
        mode,
        recognizers: mode === 'sequence'
            ? [hold, 'pan']
            : [
                { name: 'edge', inset: 30, priority: 4 },
                { name: 'flick', minSpeed: num('minSpeed', 500), priority: 3 },
                { name: 'swipe', priority: 2 },
                hold,
                'doubleTap',
                'tap',
                'pan',
            ],
        onGesture(e) {
            if (signal.aborted)
                return;
            if (e.phase === 'cancel')
                matches.delete(e.name);
            else
                matches.add(e.name);
            status.textContent = [...matches].map(t).join(' · ') || t('cancel');
            const speed = Math.round(e.speed);
            readout.value = \`\${speed} px/s\`;
            const { x, y } = e.translation;
            radar.style.transform = \`translate(\${clamp(x / 4, -40, 40)}px,\${clamp(y / 4, -25, 25)}px)\`;
            const angle = speed ? (Math.atan2(e.velocity.y, e.velocity.x) * 180) / Math.PI + 45 : 0;
            const arrow = radar.querySelector('svg');
            if (arrow && speed)
                arrow.style.transform = \`rotate(\${angle}deg)\`;
            emit(e.name, { phase: e.phase, speed, x: rounded(x), y: rounded(y), mode });
        },
    };
    track(gestures(stage, { ...config, local: true }));
    // A keyboard contact uses real key timing and the same recognizers as pointer input.
    const keys = createGestures(config);
    let cursor;
    let timer;
    function schedule() {
        window.clearTimeout(timer);
        const due = keys.nextDeadline();
        if (due !== undefined)
            timer = window.setTimeout(() => {
                keys.advance(performance.now());
                schedule();
            }, Math.max(0, due - performance.now()));
    }
    function send(type) {
        if (!cursor)
            return;
        keys.input({ type, id: 1, pointerType: 'keyboard', ...cursor, time: performance.now() });
        schedule();
    }
    function cancel() {
        if (!cursor)
            return;
        cursor = undefined;
        window.clearTimeout(timer);
        keys.cancel('keyboard');
    }
    stage.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            cancel();
            return;
        }
        if (event.code === 'Space') {
            event.preventDefault();
            if (cursor)
                return;
            begin();
            cursor = event.shiftKey ? { x: 0, y: stage.clientHeight / 2 } : center(stage);
            send('down');
        }
        else if (cursor) {
            const delta = arrows(event);
            if (!delta)
                return;
            cursor = { x: cursor.x + delta.x * 10, y: cursor.y + delta.y * 10 };
            send('move');
        }
    }, { signal });
    stage.addEventListener('keyup', (event) => {
        if (event.code !== 'Space')
            return;
        event.preventDefault();
        send('up');
        cursor = undefined;
    }, { signal });
    stage.addEventListener('blur', cancel, { signal });
    track({
        destroy() {
            window.clearTimeout(timer);
            keys.destroy();
        },
    });
}
`,labels:JSON.parse(`{"en":{"transform.transform":"Drag to move. Pinch or scroll to zoom.","transform.zoomIn":"Zoom in","transform.zoomOut":"Zoom out","transform.clockwise":"Rotate right","transform.counter":"Rotate left","transform.fit":"Reset view","transform.resize":"Drag an edge or corner. Use the slider to rotate.","transform.angle":"Angle","transform.handle":"Resize handle","transform.edge.nw":"top-left corner","transform.edge.n":"top edge","transform.edge.ne":"top-right corner","transform.edge.e":"right edge","transform.edge.se":"bottom-right corner","transform.edge.s":"bottom edge","transform.edge.sw":"bottom-left corner","transform.edge.w":"left edge","transform.group":"Select shapes, then drag them together.","transform.shape":"Shape","transform.selected":"Selected","transform.split":"Drag the divider or use the arrow keys.","transform.divider":"Column width","transform.recognizers":"Swipe, flick, hold or double-tap. Start at the orange edge.","transform.sequence":"Hold, then drag. Or hold Space and press an arrow.","transform.keys":"Space + arrows","transform.ready":"Ready","transform.tap":"Tap","transform.doubleTap":"Double tap","transform.pan":"Pan","transform.longPress":"Long press","transform.swipe":"Swipe","transform.flick":"Flick","transform.edge":"Edge swipe","transform.cancel":"Cancelled","transform.keyboardAlign":"Select shapes and drag. Use Shift + arrows to snap, arrows alone for fine moves.","transform.touchSplit":"Drag the divider to resize the two panes.","transform.touchSequence":"Hold, then drag without lifting your finger.","transform.touchMove":"Drag to move. Pinch to zoom."},"zh-CN":{"transform.transform":"拖动平移，双指或滚轮缩放。","transform.zoomIn":"放大","transform.zoomOut":"缩小","transform.clockwise":"向右旋转","transform.counter":"向左旋转","transform.fit":"还原视图","transform.resize":"拖动边角调整大小，用滑杆旋转。","transform.angle":"角度","transform.handle":"缩放手柄","transform.edge.nw":"左上角","transform.edge.n":"上边","transform.edge.ne":"右上角","transform.edge.e":"右边","transform.edge.se":"右下角","transform.edge.s":"下边","transform.edge.sw":"左下角","transform.edge.w":"左边","transform.group":"点选图形，再一起拖动。","transform.shape":"图形","transform.selected":"已选","transform.split":"拖动分隔线，或用方向键微调。","transform.divider":"栏宽","transform.recognizers":"轻扫、甩动、长按或双击。试试从橙色边缘滑入。","transform.sequence":"先长按再拖动，或按住空格键再按方向键。","transform.keys":"空格 + 方向键","transform.ready":"等待手势","transform.tap":"轻触","transform.doubleTap":"双击","transform.pan":"平移","transform.longPress":"长按","transform.swipe":"轻扫","transform.flick":"甩动","transform.edge":"边缘滑动","transform.cancel":"已取消","transform.keyboardAlign":"选中图形后拖动。Shift + 方向键吸附对齐，单按方向键微调。","transform.touchSplit":"拖动中间的分隔线，调整两侧宽度。","transform.touchSequence":"长按后不松手，继续拖动。","transform.touchMove":"单指拖动，双指缩放。"},"zh-TW":{"transform.transform":"拖曳平移，以雙指或滾輪縮放。","transform.zoomIn":"放大","transform.zoomOut":"縮小","transform.clockwise":"向右旋轉","transform.counter":"向左旋轉","transform.fit":"還原檢視","transform.resize":"拖曳邊角調整大小，用滑桿旋轉。","transform.angle":"角度","transform.handle":"縮放控制點","transform.edge.nw":"左上角","transform.edge.n":"上邊","transform.edge.ne":"右上角","transform.edge.e":"右邊","transform.edge.se":"右下角","transform.edge.s":"下邊","transform.edge.sw":"左下角","transform.edge.w":"左邊","transform.group":"點選圖形，再一起拖曳。","transform.shape":"圖形","transform.selected":"已選","transform.split":"拖曳分隔線，或用方向鍵微調。","transform.divider":"欄寬","transform.recognizers":"輕掃、甩動、長按或雙點。試試從橘色邊緣滑入。","transform.sequence":"先長按再拖曳，或按住空白鍵再按方向鍵。","transform.keys":"空白鍵 + 方向鍵","transform.ready":"等待手勢","transform.tap":"點按","transform.doubleTap":"雙點","transform.pan":"平移","transform.longPress":"長按","transform.swipe":"輕掃","transform.flick":"甩動","transform.edge":"邊緣滑動","transform.cancel":"已取消","transform.keyboardAlign":"選取圖形後拖曳。Shift + 方向鍵吸附對齊，單按方向鍵微調。","transform.touchSplit":"拖曳中間的分隔線，調整兩側寬度。","transform.touchSequence":"長按後不要放開，繼續拖曳。","transform.touchMove":"單指拖曳，雙指縮放。"},"ja":{"transform.transform":"ドラッグで移動、ピンチかスクロールで拡大縮小。","transform.zoomIn":"拡大","transform.zoomOut":"縮小","transform.clockwise":"右回転","transform.counter":"左回転","transform.fit":"表示をリセット","transform.resize":"辺や角をドラッグしてサイズを変更。スライダーで回転。","transform.angle":"角度","transform.handle":"サイズ変更ハンドル","transform.edge.nw":"左上","transform.edge.n":"上辺","transform.edge.ne":"右上","transform.edge.e":"右辺","transform.edge.se":"右下","transform.edge.s":"下辺","transform.edge.sw":"左下","transform.edge.w":"左辺","transform.group":"図形を選んでまとめて移動。","transform.shape":"図形","transform.selected":"選択中","transform.split":"仕切りをドラッグするか、矢印キーで調整。","transform.divider":"列幅","transform.recognizers":"スワイプ、フリック、長押し、ダブルタップを試す。オレンジの端からも操作できます。","transform.sequence":"長押ししてドラッグ。スペースを押しながら矢印キーでも操作可能。","transform.keys":"スペース + 矢印","transform.ready":"準備完了","transform.tap":"タップ","transform.doubleTap":"ダブルタップ","transform.pan":"パン","transform.longPress":"長押し","transform.swipe":"スワイプ","transform.flick":"フリック","transform.edge":"端からスワイプ","transform.cancel":"キャンセル","transform.keyboardAlign":"図形を選んでドラッグ。Shift + 矢印で吸着、矢印のみで微調整。","transform.touchSplit":"仕切りをドラッグして左右の幅を調整します。","transform.touchSequence":"長押しして、指を離さずにドラッグします。","transform.touchMove":"1 本指で移動、ピンチで拡大・縮小。"},"ko":{"transform.transform":"끌어서 이동하고 두 손가락이나 휠로 확대하거나 축소하세요.","transform.zoomIn":"확대","transform.zoomOut":"축소","transform.clockwise":"오른쪽 회전","transform.counter":"왼쪽 회전","transform.fit":"보기 초기화","transform.resize":"변이나 모서리를 끌어 크기를 조절하고 슬라이더로 회전하세요.","transform.angle":"각도","transform.handle":"크기 조절 핸들","transform.edge.nw":"왼쪽 위 모서리","transform.edge.n":"위쪽 변","transform.edge.ne":"오른쪽 위 모서리","transform.edge.e":"오른쪽 변","transform.edge.se":"오른쪽 아래 모서리","transform.edge.s":"아래쪽 변","transform.edge.sw":"왼쪽 아래 모서리","transform.edge.w":"왼쪽 변","transform.group":"도형을 선택한 뒤 함께 끌어보세요.","transform.shape":"도형","transform.selected":"선택됨","transform.split":"구분선을 끌거나 방향키로 조절하세요.","transform.divider":"열 너비","transform.recognizers":"스와이프, 튕기기, 길게 누르기, 두 번 탭을 시도하세요. 주황색 가장자리에서 시작하세요.","transform.sequence":"길게 누른 뒤 끌거나 스페이스바를 누른 채 방향키를 누르세요.","transform.keys":"스페이스바 + 방향키","transform.ready":"준비됨","transform.tap":"탭","transform.doubleTap":"두 번 탭","transform.pan":"이동","transform.longPress":"길게 누르기","transform.swipe":"스와이프","transform.flick":"튕기기","transform.edge":"가장자리 스와이프","transform.cancel":"취소됨","transform.keyboardAlign":"도형을 선택한 뒤 드래그하세요. Shift + 방향키로 맞추고 방향키만 눌러 미세 조정하세요.","transform.touchSplit":"구분선을 끌어 양쪽 너비를 조절하세요.","transform.touchSequence":"길게 누른 뒤 손을 떼지 않고 끌어 보세요.","transform.touchMove":"한 손가락으로 끌고 두 손가락으로 확대하거나 축소하세요."},"de":{"transform.transform":"Ziehen zum Verschieben. Mit zwei Fingern oder Mausrad zoomen.","transform.zoomIn":"Vergrößern","transform.zoomOut":"Verkleinern","transform.clockwise":"Nach rechts drehen","transform.counter":"Nach links drehen","transform.fit":"Ansicht zurücksetzen","transform.resize":"An einer Kante oder Ecke ziehen. Zum Drehen den Regler nutzen.","transform.angle":"Winkel","transform.handle":"Griff zum Skalieren","transform.edge.nw":"oben links","transform.edge.n":"oben","transform.edge.ne":"oben rechts","transform.edge.e":"rechts","transform.edge.se":"unten rechts","transform.edge.s":"unten","transform.edge.sw":"unten links","transform.edge.w":"links","transform.group":"Formen auswählen und gemeinsam ziehen.","transform.shape":"Form","transform.selected":"Ausgewählt","transform.split":"Trennlinie ziehen oder Pfeiltasten benutzen.","transform.divider":"Spaltenbreite","transform.recognizers":"Wischen, schnippen, halten oder doppelt tippen. Am orangen Rand starten.","transform.sequence":"Gedrückt halten und ziehen. Oder Leertaste halten und Pfeiltaste drücken.","transform.keys":"Leertaste + Pfeile","transform.ready":"Bereit","transform.tap":"Tippen","transform.doubleTap":"Doppeltippen","transform.pan":"Verschieben","transform.longPress":"Halten","transform.swipe":"Wischen","transform.flick":"Schnippen","transform.edge":"Randgeste","transform.cancel":"Abgebrochen","transform.keyboardAlign":"Formen auswählen und ziehen. Umschalt + Pfeile zum Einrasten, Pfeile zur Feinjustierung.","transform.touchSplit":"Trennlinie ziehen, um die Breite anzupassen.","transform.touchSequence":"Gedrückt halten und ohne Loslassen ziehen.","transform.touchMove":"Zum Verschieben ziehen, mit zwei Fingern zoomen."},"fr":{"transform.transform":"Déplacez par glissement. Pincez ou utilisez la molette pour zoomer.","transform.zoomIn":"Agrandir","transform.zoomOut":"Réduire","transform.clockwise":"Pivoter à droite","transform.counter":"Pivoter à gauche","transform.fit":"Réinitialiser la vue","transform.resize":"Faites glisser un bord ou un coin. Tournez avec le curseur.","transform.angle":"Angle","transform.handle":"Poignée de redimensionnement","transform.edge.nw":"en haut à gauche","transform.edge.n":"en haut","transform.edge.ne":"en haut à droite","transform.edge.e":"à droite","transform.edge.se":"en bas à droite","transform.edge.s":"en bas","transform.edge.sw":"en bas à gauche","transform.edge.w":"à gauche","transform.group":"Sélectionnez les formes et déplacez-les ensemble.","transform.shape":"Forme","transform.selected":"Sélection","transform.split":"Déplacez le séparateur ou utilisez les flèches.","transform.divider":"Largeur de colonne","transform.recognizers":"Balayez, faites un geste vif, maintenez ou touchez deux fois. Partez du bord orange.","transform.sequence":"Maintenez puis déplacez. Ou gardez Espace enfoncée et appuyez sur une flèche.","transform.keys":"Espace + flèches","transform.ready":"Prêt","transform.tap":"Appui","transform.doubleTap":"Double appui","transform.pan":"Déplacement","transform.longPress":"Appui long","transform.swipe":"Balayage","transform.flick":"Geste vif","transform.edge":"Balayage du bord","transform.cancel":"Annulé","transform.keyboardAlign":"Sélectionnez et déplacez les formes. Maj + flèches pour aligner, flèches seules pour affiner.","transform.touchSplit":"Faites glisser le séparateur pour ajuster la largeur.","transform.touchSequence":"Appuyez longuement, puis faites glisser sans relâcher.","transform.touchMove":"Glissez pour déplacer, pincez pour zoomer."},"es":{"transform.transform":"Arrastra para mover. Pellizca o usa la rueda para ampliar.","transform.zoomIn":"Acercar","transform.zoomOut":"Alejar","transform.clockwise":"Girar a la derecha","transform.counter":"Girar a la izquierda","transform.fit":"Restablecer vista","transform.resize":"Arrastra un borde o una esquina. Gira con el control.","transform.angle":"Ángulo","transform.handle":"Control de tamaño","transform.edge.nw":"arriba a la izquierda","transform.edge.n":"arriba","transform.edge.ne":"arriba a la derecha","transform.edge.e":"derecha","transform.edge.se":"abajo a la derecha","transform.edge.s":"abajo","transform.edge.sw":"abajo a la izquierda","transform.edge.w":"izquierda","transform.group":"Elige formas y arrástralas juntas.","transform.shape":"Forma","transform.selected":"Selección","transform.split":"Arrastra el separador o usa las flechas.","transform.divider":"Ancho de columna","transform.recognizers":"Desliza, da un impulso, mantén o toca dos veces. Empieza en el borde naranja.","transform.sequence":"Mantén y arrastra. O mantén Espacio y pulsa una flecha.","transform.keys":"Espacio + flechas","transform.ready":"Listo","transform.tap":"Toque","transform.doubleTap":"Doble toque","transform.pan":"Desplazar","transform.longPress":"Pulsación larga","transform.swipe":"Deslizamiento","transform.flick":"Impulso","transform.edge":"Desde el borde","transform.cancel":"Cancelado","transform.keyboardAlign":"Selecciona y arrastra. Usa Mayús + flechas para alinear y solo flechas para afinar.","transform.touchSplit":"Arrastra el separador para ajustar el ancho.","transform.touchSequence":"Mantén pulsado y arrastra sin levantar el dedo.","transform.touchMove":"Arrastra para mover y pellizca para ampliar."},"pt-BR":{"transform.transform":"Arraste para mover. Use dois dedos ou a roda para ampliar.","transform.zoomIn":"Ampliar","transform.zoomOut":"Reduzir","transform.clockwise":"Girar à direita","transform.counter":"Girar à esquerda","transform.fit":"Redefinir visualização","transform.resize":"Arraste a borda ou o canto. Gire com o controle.","transform.angle":"Ângulo","transform.handle":"Alça de redimensionamento","transform.edge.nw":"canto superior esquerdo","transform.edge.n":"borda superior","transform.edge.ne":"canto superior direito","transform.edge.e":"borda direita","transform.edge.se":"canto inferior direito","transform.edge.s":"borda inferior","transform.edge.sw":"canto inferior esquerdo","transform.edge.w":"borda esquerda","transform.group":"Selecione as formas e arraste-as juntas.","transform.shape":"Forma","transform.selected":"Seleção","transform.split":"Arraste a divisória ou use as setas.","transform.divider":"Largura da coluna","transform.recognizers":"Deslize, dê um impulso, segure ou toque duas vezes. Comece na borda laranja.","transform.sequence":"Segure e arraste. Ou segure Espaço e pressione uma seta.","transform.keys":"Espaço + setas","transform.ready":"Pronto","transform.tap":"Toque","transform.doubleTap":"Toque duplo","transform.pan":"Mover","transform.longPress":"Toque longo","transform.swipe":"Deslizar","transform.flick":"Impulso","transform.edge":"Da borda","transform.cancel":"Cancelado","transform.keyboardAlign":"Selecione e arraste. Use Shift + setas para alinhar e só as setas para ajustes finos.","transform.touchSplit":"Arraste a divisória para ajustar a largura.","transform.touchSequence":"Toque e segure, depois arraste sem soltar.","transform.touchMove":"Arraste para mover e use dois dedos para ampliar."},"ru":{"transform.transform":"Перетаскивайте для перемещения. Масштабируйте двумя пальцами или колёсиком.","transform.zoomIn":"Увеличить","transform.zoomOut":"Уменьшить","transform.clockwise":"Повернуть вправо","transform.counter":"Повернуть влево","transform.fit":"Сбросить вид","transform.resize":"Тяните за край или угол. Для поворота используйте ползунок.","transform.angle":"Угол","transform.handle":"Маркер размера","transform.edge.nw":"слева вверху","transform.edge.n":"сверху","transform.edge.ne":"справа вверху","transform.edge.e":"справа","transform.edge.se":"справа внизу","transform.edge.s":"снизу","transform.edge.sw":"слева внизу","transform.edge.w":"слева","transform.group":"Выберите фигуры и перетащите их вместе.","transform.shape":"Фигура","transform.selected":"Выбрано","transform.split":"Перетащите разделитель или нажимайте стрелки.","transform.divider":"Ширина столбца","transform.recognizers":"Смахните, сделайте рывок, удерживайте или нажмите дважды. Начните у оранжевого края.","transform.sequence":"Удерживайте и тяните. Или удерживайте пробел и нажмите стрелку.","transform.keys":"Пробел + стрелки","transform.ready":"Готово","transform.tap":"Касание","transform.doubleTap":"Двойное касание","transform.pan":"Сдвиг","transform.longPress":"Удержание","transform.swipe":"Смахивание","transform.flick":"Рывок","transform.edge":"С края","transform.cancel":"Отменено","transform.keyboardAlign":"Выберите и перетащите фигуры. Shift + стрелки для привязки, стрелки для точной настройки.","transform.touchSplit":"Перетащите разделитель, чтобы изменить ширину.","transform.touchSequence":"Нажмите и удерживайте, затем тяните, не отрывая палец.","transform.touchMove":"Перемещайте одним пальцем, масштабируйте двумя."}}`)};export{e as default};
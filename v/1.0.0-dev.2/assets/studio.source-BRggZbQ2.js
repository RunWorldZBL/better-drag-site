var e={ts:`import { snapPoint } from 'better-drag'
import { createPreviewQueue } from 'better-drag/async'
import { drag, type WebDragOptions } from 'better-drag/web'

type Value = number | string | boolean
type Tools = {
  t: (key: string) => string
  onSettingChange?: (key: string, value: number) => void
  emit: (type: string, data: Record<string, Value>) => void
}
type Point = [number, number]
type Context = CanvasRenderingContext2D
type Paint = string | CanvasGradient
const tau = 2 * Math.PI
const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
function make<K extends keyof HTMLElementTagNameMap>(tag: K, part: string, text?: string) {
  const el = document.createElement(tag)
  el.className = \`bd-studio-\${part}\`
  if (text) el.textContent = text
  if (el instanceof HTMLButtonElement) el.type = 'button'
  return el
}
function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D')
  return ctx
}
function poly(ctx: Context, paint: Paint, points: Point[]) {
  ctx.fillStyle = paint
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fill()
}
function disc(ctx: Context, paint: Paint, x: number, y: number, r: number) {
  ctx.fillStyle = paint
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
  ctx.fill()
}
function linear(ctx: Context, from: number, to: number, ...colors: string[]) {
  const grad = ctx.createLinearGradient(0, from, 0, to)
  for (const [i, color] of colors.entries()) grad.addColorStop(i / (colors.length - 1), color)
  return grad
}

// A deterministic alpine scene in a 500-unit-high view. The width follows the canvas.
function landscape(ctx: Context, phase: number) {
  const { width, height } = ctx.canvas
  const w = (width * 500) / height
  ctx.setTransform(height / 500, 0, 0, height / 500, 0, 0)
  let seed = 467
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const shore = 302
  const sunX = w * (0.61 + 0.19 * phase),
    sunY = 138 + 122 * phase
  const sunRadius = 59
  ctx.fillStyle = linear(ctx, 0, shore, '#578dbe', '#ffb595', '#ffe3a4')
  ctx.fillRect(0, 0, w, shore + 2)
  const glow = ctx.createRadialGradient(sunX, sunY, 40, sunX, sunY, 280)
  glow.addColorStop(0, '#ffdc84a0')
  glow.addColorStop(1, '#ffdc8400')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, shore)
  disc(ctx, '#ffefa9', sunX, sunY, sunRadius)
  for (let i = 0; i < 39; i++) {
    const x = random() * (w + 140) - 100 + phase * 34,
      y = 28 + random() * 173
    ctx.fillStyle = '#fff1d545'
    ctx.fillRect(x, y, random() * 94, random() * 2 + 1)
  }
  // Faceted rock faces with irregular snow lines and long blue shadows.
  function peak(x: number, y: number, r: number, light: string, shade: string, snow: string) {
    const edge = (u: number) =>
      y + (shore + 5 - y) * (Math.abs(u) + 0.037 * Math.sin(u * 22) + 0.014 * Math.sin(u * 68))
    const face: Point[] = []
    for (let i = -35; i <= 35; i++) face.push([x + (i / 35) * r, edge(i / 35)])
    poly(ctx, light, [[x - r, shore + 20], ...face, [x + r, shore + 20]])
    const spine: Point[] = [
      [x, y],
      [x - 0.04 * r, y + 30],
      [x + 0.11 * r, y + 56],
      [x + 0.09 * r, y + 71],
      [x + 0.28 * r, shore],
    ]
    poly(ctx, shade, [...face.slice(0, 36), ...spine, [x - r, shore + 20]])
    poly(ctx, '#23396840', [
      [x + 0.05 * r, y + 28],
      [x + 0.22 * r, y + 63],
      [x + 0.24 * r, y + 93],
      [x + 0.64 * r, shore],
      [x + 0.44 * r, shore],
    ])
    const cap: Point[] = []
    for (let i = 15; i >= -15; i--) {
      const u = i / 35
      const _slope = Math.abs(u)
      cap.push([
        x + r * u,
        edge(u) + Math.sin((u + 0.43) * 3.65) * (9 + random() * 29) + random() * 3,
      ])
    }
    poly(ctx, snow, [...face.slice(20, 51), ...cap])
    poly(ctx, '#7186b5a6', [
      [x, y],
      [x - 0.04 * r, y + 30],
      [x - 0.26 * r, edge(-0.26) + 24],
      [x - 0.14 * r, edge(-0.14) + 6],
    ])
    for (let i = 0; i < 35; i++) {
      const u = (random() - 0.5) * 1.4,
        ox = x + u * r,
        oy = edge(u) + random() * 45
      poly(ctx, u < 0 ? '#adb6d43f' : '#fce7cc5f', [
        [ox, oy],
        [ox + Math.sign(u) * 32, oy + 28],
        [ox + Math.sign(u) * 17, oy + 20],
      ])
    }
  }
  peak(w * 0.54, 168, w * 0.27, '#d08d8a', '#8c7998', '#fcd4b0')
  peak(w * 0.89, 132, w * 0.27, '#ae798a', '#785e87', '#ffd3ab')
  peak(w * 0.08, 140, w * 0.28, '#c97b75', '#686493', '#facfb9')
  peak(w * 0.318, 59, w * 0.305, '#d38177', '#5c6291', '#fff1d0')
  for (let layer = 0; layer < 3; layer++) {
    const ridge: Point[] = [[0, shore + 12]]
    const tone = ['#485f83', '#265779', '#123f5d'][layer] ?? '#143450'
    for (let i = 0; i <= 190; i++) {
      const p = i / 190
      const y =
        shore -
        20 -
        (85 - layer * 25) * Math.abs(2 * p - 1) ** 1.23 +
        12 * Math.sin(p * 11 + layer * 1.7) -
        random() * 6 +
        layer * 8
      ridge.push([p * w, Math.min(y, shore - 2)])
    }
    ridge.push([w, shore + 12])
    poly(ctx, tone, ridge)
  }
  // Mirror the actual sky and mountains, then glaze the water and break up its reflection.
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, shore, w, 500 - shore)
  ctx.clip()
  ctx.translate(0, 2 * shore)
  ctx.scale(1, -1)
  ctx.drawImage(ctx.canvas, 0, 0, w, 500)
  ctx.restore()
  ctx.fillStyle = linear(ctx, shore, 500, '#f4b9a997', '#36829499', '#11556bea')
  ctx.fillRect(0, shore, w, 500 - shore)
  for (let i = 0; i < 550; i++) {
    const y = random() * 196
    const x = random() * w
    const highlight = Math.abs(x - sunX) < (32 + y * 0.43) * random()
    ctx.fillStyle = highlight ? '#ffe5abac' : random() > 0.55 ? '#bfefde60' : '#152f543c'
    ctx.fillRect(x, shore + y, random() * (15 + y * 0.15) + 3, random() * 2.3 + 0.5)
  }
  function pine(x: number, y: number, h: number) {
    const c = '#0b3044'
    ctx.fillStyle = c
    ctx.fillRect(x - h * 0.016, y - h * 0.7, h * 0.032, h * 0.7)
    for (let j = 0; j < 6; j++) {
      const r = h * (0.06 + j * 0.019),
        top = y - h + j * h * 0.11
      poly(ctx, c, [
        [x, top],
        [x - r, top + 0.27 * h],
        [x, top + 0.24 * h],
        [x + r, top + 0.27 * h],
      ])
    }
  }
  for (const side of [1, -1]) {
    const inset = side === 1 ? 0.25 : 0.14
    const x = side === 1 ? 0 : w
    const base = side === 1 ? 352 : 327
    const length = w * inset
    poly(ctx, '#0b3044', [
      [x, base - 55],
      [x + side * length, base],
      [x, base + 12],
    ])
    for (let j = 0; j < 58; j++) {
      const p = random()
      pine(x + side * length * p, base - 30 * (1 - p), 10 + random() * (1 - p) * 94)
    }
  }
  // The hull rolls with a small wave. Its reflection stays attached to the waterline.
  const bx = w * (0.35 + 0.34 * phase),
    by = 397 + 3 * Math.sin(phase * tau * 2)
  ctx.save()
  ctx.translate(bx, by)
  for (let j = 0; j < 18; j++) {
    ctx.fillStyle = j % 2 ? '#ffd7969c' : '#ec7856aa'
    ctx.fillRect(
      -22 + random() * 20 + Math.sin(j + phase * tau) * 3,
      9 + 3 * j,
      random() * 28 + 6,
      1.7,
    )
  }
  ctx.rotate(0.038 * Math.sin(phase * tau * 3))
  ctx.fillStyle = '#132944'
  ctx.fillRect(-2, -95, 2.7, 96)
  poly(ctx, '#fff3cb', [
    [-5, -89],
    [-5, -10],
    [-40, -12],
  ])
  poly(ctx, '#ff5e35', [
    [2, -76],
    [37, -12],
    [2, -8],
  ])
  poly(ctx, '#ff5e35', [
    [-2, -94],
    [-20, -89],
    [-2, -86],
  ])
  poly(ctx, '#102945', [
    [-47, -6],
    [48, -6],
    [35, 6],
    [-34, 6],
  ])
  ctx.fillStyle = '#fff4d3'
  ctx.fillRect(-40, -6, 80, 2)
  ctx.restore()
  for (let i = 0; i < 6; i++) {
    const x = w * (0.54 + 0.03 * i - 0.19 * phase),
      y = 77 + 15 * Math.cos(i * 1.3) + 10 * Math.sin(phase * tau + i)
    const flap = Math.sin(phase * tau * 9 + i) * 5
    ctx.beginPath()
    ctx.moveTo(x - 9, y + flap)
    ctx.quadraticCurveTo(x - 2, y, x, y + 4)
    ctx.quadraticCurveTo(x + 3, y, x + 10, y + flap)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#243f63'
    ctx.stroke()
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

type Scene = {
  host: HTMLElement
  view: HTMLElement
  canvas: HTMLCanvasElement
  ctx: Context
  t: (key: string) => string
  emit: Tools['emit']
  events: { signal: AbortSignal }
  bind: (el: HTMLElement, options: WebDragOptions) => void
  param: (key: string, value: number, min: number, max: number) => number
  options: Record<string, Value>
  update?: (next: Record<string, Value>) => void
}
export function mount(
  root: HTMLElement,
  id: string,
  options: Record<string, Value>,
  tools: Tools,
): () => void {
  const abort = new AbortController()
  const events = { signal: abort.signal }
  const controls: { destroy: () => void }[] = []
  const t = (key: string) => tools.t(\`studio.\${key}\`)
  const host = make('div', id)
  host.classList.add('bd-studio')
  const view = make('div', 'view')
  const canvas = make('canvas', 'canvas')
  canvas.setAttribute('aria-label', t(id))
  view.append(canvas)
  host.append(view)
  root.replaceChildren(host)
  const scene: Scene = {
    host,
    view,
    canvas,
    ctx: context(canvas),
    events,
    options,
    t,
    emit: (name, data) => {
      if (!abort.signal.aborted) tools.emit(name, data)
    },
    bind: (el, config) => {
      controls.push(drag(el, { mode: 'controlled', ...config }))
    },
    param: (key, value, min, max) => {
      const n = Number(options[key])
      return Number.isFinite(n) ? clamp(n, min, max) : value
    },
  }
  const resize =
    id === 'photo' ? photo(scene, tools) : id === 'timeline' ? timeline(scene) : orbit(scene)
  const observer = new ResizeObserver(draw)
  function draw() {
    const w = Math.max(1, view.clientWidth),
      h = Math.max(1, view.clientHeight)
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    if (canvas.width === Math.round(w * ratio) && canvas.height === Math.round(h * ratio)) return
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    resize()
  }
  draw()
  observer.observe(view)
  return scene.update ? Object.assign(dispose, { update: scene.update }) : dispose
  function dispose() {
    observer.disconnect()
    abort.abort()
    for (const control of controls) control.destroy()
    host.remove()
  }
}

function slider(element: HTMLElement, label: string, min: number, max: number) {
  element.setAttribute('role', 'slider')
  element.setAttribute('aria-label', label)
  element.setAttribute('aria-valuemin', String(min))
  element.setAttribute('aria-valuemax', String(max))
}

function photo(scene: Scene, tools: Tools) {
  const { host, view, canvas, ctx, events, emit, t, param, bind } = scene
  const base = make('canvas', 'base')
  // Keep the last image and the live focus control available while the next bitmap decodes.
  const pending = make('span', 'pending')
  pending.setAttribute('aria-hidden', 'true')
  const focus = make('span', 'focus')
  focus.setAttribute('aria-hidden', 'true')
  view.setAttribute('role', 'group')
  view.setAttribute('aria-label', t('focus'))
  view.append(pending, focus)
  const compare = make('button', 'compare', t('original'))
  compare.setAttribute('aria-pressed', 'false')
  view.append(compare)
  const state = {
    x: 0.45,
    y: 0.58,
    exposure: param('exposure', 0, -2, 2),
    warmth: param('warmth', 12, -100, 100),
  }
  let radius = param('radius', 36, 10, 80) / 100
  let original = false
  type Settings = typeof state
  const queue = createPreviewQueue<Settings, HTMLCanvasElement>(
    async (s, job) => {
      // Decode the immutable base before applying each revision. A later revision
      // may arrive while the browser is copying pixels.
      const layer = make('canvas', 'buffer')
      layer.width = base.width
      layer.height = base.height
      const g = context(layer)
      const bitmap =
        typeof createImageBitmap === 'function'
          ? await createImageBitmap(base).catch(() => base)
          : base
      try {
        if (job.signal.aborted) return layer
        g.filter = \`brightness(\${2 ** (s.exposure * 0.64)})\`
        g.drawImage(bitmap, 0, 0)
        g.filter = 'none'
        g.globalCompositeOperation = 'soft-light'
        g.globalAlpha = Math.abs(s.warmth) * 0.008
        g.fillStyle = s.warmth > 0 ? '#ff9420' : '#3994ff'
        g.fillRect(0, 0, layer.width, layer.height)
        g.globalAlpha = 1
        const x = s.x * layer.width,
          y = s.y * layer.height
        const gradient = g.createRadialGradient(x, y, 0, x, y, layer.height * radius)
        gradient.addColorStop(0, '#ffd698d0')
        gradient.addColorStop(1, '#ffd69800')
        g.fillStyle = gradient
        g.fillRect(0, 0, layer.width, layer.height)
        return layer
      } finally {
        if ('close' in bitmap) bitmap.close()
      }
    },
    {
      concurrency: 2,
      throttle: 12,
      discard: (layer) => {
        layer.width = 0
      },
      apply: (layer, job) => {
        ctx.drawImage(layer, 0, 0)
        layer.width = 0
        busy(false)
        emit('preview', { ...state, revision: job.revision })
      },
    },
  )
  function busy(value: boolean) {
    view.setAttribute('aria-busy', String(value))
    pending.classList.toggle('skeleton', value)
  }
  function render() {
    focus.style.left = \`\${state.x * 100}%\`
    focus.style.top = \`\${state.y * 100}%\`
    focus.hidden = original
    busy(!original)
    if (original) {
      queue.cancel()
      ctx.drawImage(base, 0, 0)
      return
    }
    void queue.schedule({ ...state })
  }
  events.signal.addEventListener('abort', () => queue.destroy())
  compare.addEventListener(
    'click',
    () => {
      original = !original
      compare.setAttribute('aria-pressed', String(original))
      render()
    },
    events,
  )
  let start = { ...state }
  function edit() {
    original = false
    compare.setAttribute('aria-pressed', 'false')
    render()
  }
  bind(view, {
    ignore: 'button',
    keyboard: { step: 4, accelerated: 20 },
    onDown: () => {
      start = { ...state }
    },
    onDragMove: ({ displacement }) => {
      state.x = clamp(start.x + displacement.x / view.clientWidth)
      state.y = clamp(start.y + displacement.y / view.clientHeight)
      edit()
    },
    onTap: ({ input }) => {
      const rect = view.getBoundingClientRect()
      state.x = clamp((input.x - rect.left) / rect.width)
      state.y = clamp((input.y - rect.top) / rect.height)
      edit()
    },
    onCancel: () => {
      state.x = start.x
      state.y = start.y
      edit()
    },
  })
  const displays: Array<() => void> = []
  for (const key of ['exposure', 'warmth'] as const) {
    const row = make('div', 'adjust')
    const label = make('span', 'label', t(key))
    const track = make('div', 'ruler')
    const thumb = make('i', 'tick')
    const value = make('span', 'value')
    track.append(thumb)
    row.append(label, track, value)
    host.append(row)
    const max = key === 'warmth' ? 100 : 2,
      step = key === 'warmth' ? 1 : 0.1
    slider(track, t(key), -max, max)
    function display() {
      const v = state[key]
      const text = (v > 0 ? '+' : '') + v.toFixed(step === 1 ? 0 : 1) + (step === 1 ? '' : ' EV')
      value.textContent = text
      track.setAttribute('aria-valuenow', String(v))
      track.setAttribute('aria-valuetext', text)
      thumb.style.left = \`\${(0.5 + (0.5 * v) / max) * 100}%\`
    }
    function adjust(n: number) {
      if (events.signal.aborted) return
      state[key] = Number((Math.round(clamp(n, -max, max) / step) * step).toFixed(1))
      display()
      edit()
      tools.onSettingChange?.(key, state[key])
    }
    function pointer(x: number) {
      const box = track.getBoundingClientRect()
      adjust((((x - box.left) / box.width) * 2 - 1) * max)
    }
    let origin = 0
    bind(track, {
      axis: 'x',
      keyboard: { step: 1, accelerated: 5 },
      onDown: () => {
        origin = state[key]
      },
      onDragMove: ({ pointerType, input }) =>
        pointerType === 'keyboard' ? adjust(origin + (input.x - input.y) * step) : pointer(input.x),
      onTap: ({ input }) => pointer(input.x),
      onCancel: () => adjust(origin),
    })
    track.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault()
          adjust(e.key === 'Home' ? -max : max)
        }
      },
      events,
    )
    displays.push(display)
    display()
  }
  scene.update = (next) => {
    if (
      state.exposure === next.exposure &&
      state.warmth === next.warmth &&
      radius === Number(next.radius) / 100
    )
      return
    state.exposure = Number(next.exposure)
    state.warmth = Number(next.warmth)
    radius = Number(next.radius) / 100
    for (const display of displays) display()
    edit()
  }
  return () => {
    base.width = canvas.width
    base.height = canvas.height
    landscape(context(base), 0.32)
    ctx.drawImage(base, 0, 0)
    render()
  }
}

function timecode(frame: number) {
  return [Math.floor(frame / 24), frame % 24].map((n) => String(n).padStart(2, '0')).join(':')
}

function timeline(scene: Scene) {
  const { host, view, ctx, events, emit, t, param, bind, options } = scene
  const speed = param('speed', 1, 0.25, 2)
  const total = 288
  const frame = { start: 24, end: 264, head: 96 }
  const controls = make('div', 'transport')
  const toggle = make('button', 'play')
  const time = make('span', 'clock')
  const duration = make('span', 'duration')
  controls.append(toggle, time, duration)
  const track = make('div', 'track')
  const film = make('canvas', 'film')
  const cut = make('div', 'selection')
  const elements = {
    start: make('div', 'start'),
    end: make('div', 'end'),
    head: make('div', 'head'),
  }
  const keys = ['start', 'end', 'head'] as const
  film.setAttribute('aria-hidden', 'true')
  cut.setAttribute('aria-hidden', 'true')
  track.append(film, cut, elements.start, elements.end, elements.head)
  host.append(controls, track)
  let playing = false,
    visible = false,
    last = 0,
    fraction = 0,
    request = 0
  function update() {
    landscape(ctx, frame.head / total)
    time.textContent = \`\${timecode(frame.head)} / \${timecode(total)}\`
    duration.textContent = \`\${t('duration')} \${timecode(frame.end - frame.start)}\`
    cut.style.setProperty('--before', \`\${(100 * frame.start) / (frame.end - frame.start)}%\`)
    cut.style.setProperty('--after', \`\${(100 * (total - frame.end)) / (frame.end - frame.start)}%\`)
    cut.style.left = \`\${(100 * frame.start) / total}%\`
    cut.style.right = \`\${100 * (1 - frame.end / total)}%\`
    for (const key of keys) {
      const el = elements[key]
      el.style.left = \`\${(100 * frame[key]) / total}%\`
      el.setAttribute('aria-valuenow', String(frame[key]))
      el.setAttribute('aria-valuetext', timecode(frame[key]))
      el.setAttribute('aria-valuemin', String(minimum(key)))
      el.setAttribute('aria-valuemax', String(maximum(key)))
    }
  }
  function tick(now: number) {
    request = 0
    const delta = last ? (now - last) * 0.024 * speed : 0
    last = now
    fraction += delta
    if (fraction >= 1) {
      frame.head += Math.floor(fraction)
      fraction %= 1
      if (frame.head > frame.end) {
        if (options.loop === false) {
          frame.head = frame.end
          play(false)
        } else
          frame.head = frame.start + ((frame.head - frame.start) % (frame.end - frame.start + 1))
      }
      update()
    }
    if (playing && visible && !document.hidden && !events.signal.aborted)
      request = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(request)
    last = 0
    if (playing && visible && !document.hidden && !events.signal.aborted)
      request = requestAnimationFrame(tick)
  }
  function play(value: boolean) {
    if (value && frame.head === frame.end) frame.head = frame.start
    if (value !== playing) emit(value ? 'play' : 'pause', { frame: frame.head })
    playing = value
    toggle.dataset.playing = String(playing)
    toggle.setAttribute('aria-label', t(playing ? 'pause' : 'play'))
    if (value) update()
    sync()
  }
  play(false)
  toggle.addEventListener('click', () => play(!playing), events)
  const viewport = new IntersectionObserver((entries) => {
    visible = Boolean(entries.at(-1)?.isIntersecting)
    sync()
  })
  viewport.observe(view)
  document.addEventListener('visibilitychange', sync, events)
  events.signal.addEventListener('abort', () => {
    playing = false
    viewport.disconnect()
    cancelAnimationFrame(request)
  })
  type Key = keyof typeof frame
  function minimum(key: Key) {
    return key === 'start' ? 0 : key === 'head' ? frame.start : frame.start + 24
  }
  function maximum(key: Key) {
    return key === 'end' ? total : key === 'head' ? frame.end : frame.end - 24
  }
  function seek(key: Key, n: number, snap = false) {
    const target =
      options.snap !== false && snap
        ? snapPoint(
            { position: { x: n, y: 0 }, velocity: { x: 0, y: 0 } },
            { grid: 24, threshold: 4 },
          )
        : null
    frame[key] = clamp(target?.x ?? Math.round(n), minimum(key), maximum(key))
    frame.head = clamp(frame.head, frame.start, frame.end)
    fraction = 0
    update()
  }
  function commit(key: Key) {
    emit(key === 'head' ? 'seek' : 'trim', { ...frame })
  }
  for (const key of keys) {
    const el = elements[key]
    slider(el, t(key), minimum(key), maximum(key))
    let origin = { ...frame }
    bind(el, {
      axis: 'x',
      keyboard: { step: 1, accelerated: 24 },
      onDown: () => {
        play(false)
        origin = { ...frame }
      },
      onDragMove: ({ displacement, input, pointerType }) => {
        const keyboard = pointerType === 'keyboard'
        seek(
          key,
          origin[key] +
            (keyboard ? input.x - input.y : (displacement.x * total) / track.clientWidth),
          !keyboard,
        )
      },
      onCancel: () => {
        Object.assign(frame, origin)
        update()
      },
      onSettled: () => commit(key),
    })
    el.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault()
          play(false)
          seek(key, event.key === 'Home' ? minimum(key) : maximum(key))
          commit(key)
        }
      },
      events,
    )
  }
  let before = frame.head
  function point(clientX: number) {
    const rect = track.getBoundingClientRect()
    seek('head', ((clientX - rect.left) * total) / rect.width, true)
  }
  bind(track, {
    axis: 'x',
    keyboard: false,
    handle: (e) => e.target === film || e.target === track,
    onDown: () => {
      play(false)
      before = frame.head
    },
    onDragMove: (e) => point(e.input.x),
    onTap: (e) => {
      point(e.input.x)
      commit('head')
    },
    onSettled: () => commit('head'),
    onCancel: () => seek('head', before),
  })
  return () => {
    const frames = clamp(Math.round(track.clientWidth / 88), 4, 10)
    film.width = frames * 160
    film.height = 90
    const g = context(film)
    const thumbnail = make('canvas', 'thumbnail')
    thumbnail.width = 160
    thumbnail.height = 90
    for (let i = 0; i < frames; i++) {
      landscape(context(thumbnail), (i + 0.5) / frames)
      g.drawImage(thumbnail, i * 160, 0)
    }
    update()
  }
}

// Solids of revolution use local radius and axial distance. Each ring has a
// real beveled profile, a pivot and a separate set of scale divisions.
type Vector = [number, number, number]
type Face = [number, number, number, number]
type Transform = (p: Vector) => Vector
const turnX = ([x, y, z]: Vector, a: number): Vector => [
  x,
  y * Math.cos(a) - z * Math.sin(a),
  y * Math.sin(a) + z * Math.cos(a),
]
const turnY = ([x, y, z]: Vector, a: number): Vector => [
  x * Math.cos(a) + z * Math.sin(a),
  y,
  z * Math.cos(a) - x * Math.sin(a),
]

function gyroscope() {
  const vertices: Vector[] = []
  const faces: Face[] = []
  const silver = 0xc4cfdf,
    light = 0xe9f3ff,
    ink = 0x23314a,
    blue = 0x3458fb,
    orange = 0xff6420,
    lime = 0xe6fa4c
  function spin(
    profile: Point[],
    pose: Transform,
    segments: number,
    color: (band: number, slice: number) => number,
  ) {
    const first = vertices.length
    for (let i = 0; i < segments; i++) {
      const a = (i * tau) / segments
      for (const [r, z] of profile) vertices.push(pose([r * Math.cos(a), r * Math.sin(a), z]))
    }
    const stride = profile.length
    for (let i = 0; i < segments; i++)
      for (let j = 0; j < stride - 1; j++) {
        const v = first + i * stride + j,
          u = first + ((i + 1) % segments) * stride + j
        const paint = color(j, i)
        faces.push([v, u, u + 1, paint], [v, u + 1, v + 1, paint])
      }
  }
  const body: Transform = (p) => p
  const rotor: Transform = (p) => turnX(p, 1.13)
  const wheel: Transform = (p) => rotor(turnY(p, -1.04))
  function ring(
    r: number,
    b: number,
    pose: Transform,
    base: number,
    mark: number,
    segments: number,
  ) {
    const section: Point[] = [
      [-1, -0.73],
      [-0.83, -0.94],
      [0.8, -0.94],
      [1, -0.74],
      [1, -0.43],
      [1, 0.43],
      [1, 0.74],
      [0.8, 0.94],
      [0.32, 0.94],
      [-0.84, 0.94],
      [-1, 0.74],
      [-1, -0.73],
    ]
    spin(
      section.map(([x, z]) => [r + x * b, z * b]),
      pose,
      segments,
      (j, i) => {
        if (j === 4) return i % 12 === 0 ? mark : ink
        if ((j === 7 && i % 3 === 0) || (j === 8 && i % 12 === 0)) return mark
        if (j === 10) return 0x516684
        if (j === 0 || j === 2 || j === 6 || j === 9) return light
        return base
      },
    )
  }
  ring(1.13, 0.091, body, silver, ink, 144)
  ring(0.856, 0.094, rotor, blue, lime, 120)
  ring(0.622, 0.067, wheel, orange, ink, 96)
  for (const sign of [-1, 1]) {
    const horizontal: Transform = ([x, y, z]) => [sign * z, x, y]
    const vertical: Transform = ([x, y, z]) => rotor([x, sign * z, y])
    const axial: Transform = ([x, y, z]) => wheel([sign * z, x, y])
    function pivot(pose: Transform, from: number, to: number) {
      const profile: Point[] = [
        [0, from],
        [0.062, from],
        [0.062, to - 0.08],
        [0.127, to - 0.08],
        [0.127, to - 0.04],
        [0.106, to - 0.022],
        [0.074, to - 0.022],
        [0.074, to],
        [0, to],
      ]
      spin(
        profile,
        pose,
        32,
        (band) => [ink, silver, ink, ink, light, silver, ink, blue][band] ?? ink,
      )
    }
    pivot(horizontal, 0.922, 1.29)
    pivot(vertical, 0.67, 1.01)
    pivot(axial, 0.36, 0.735)
  }
  const globe: Point[] = []
  for (let i = 0; i <= 32; i++) {
    const angle = (Math.PI * i) / 32
    globe.push([0.435 * Math.sin(angle), 0.435 * Math.cos(angle)])
  }
  spin(globe, wheel, 64, (band, i) => {
    if (band === 16) return i % 4 === 0 ? ink : lime
    if (band === 15 || band === 17) return ink
    if (band < 5 || band > 26) return silver
    return band < 15 ? 0x356dff : 0x2444b9
  })
  return { vertices, faces }
}

// Perspective projection and a per-pixel depth buffer keep intersecting rings
// correctly occluded even in a browser without a GPU context.
function rasterizer() {
  const { vertices, faces } = gyroscope()
  const buffer = make('canvas', 'depth')
  const g = context(buffer)
  let frame = g.createImageData(1, 1)
  let depth = new Float32Array(1)
  const camera = 4.5
  function raster(ctx: Context, yaw: number, pitch: number, zoom: number) {
    const { width, height } = ctx.canvas
    const size = Math.min(width, height)
    const area = Math.round(size * 1.5)
    const n = Math.min(900, Math.round(area * 1.55))
    if (n !== buffer.width || n !== buffer.height) {
      buffer.width = buffer.height = n
      frame = g.createImageData(n, n)
      depth = new Float32Array(n * n)
    }
    const pixels = frame.data
    pixels.fill(0)
    depth.fill(0)
    const focal = n * 0.207 * zoom * camera
    const eye = vertices.map((p) => turnX(turnY(p, yaw), pitch))
    const screen = eye.map(([x, y, z]): Vector => {
      const q = 1 / (camera - z)
      return [n * 0.5 + focal * x * q, n * 0.5 + focal * y * q, q]
    })
    for (const [i, j, k, color] of faces) {
      const a = screen[i],
        b = screen[j],
        c = screen[k],
        p = eye[i],
        q = eye[j],
        r = eye[k]
      if (!a || !b || !c || !p || !q || !r) continue
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        vx = c[0] - a[0],
        vy = c[1] - a[1]
      const area = ux * vy - vx * uy
      if (Math.abs(area) < 0.01) continue
      const ex = q[0] - p[0],
        ey = q[1] - p[1],
        ez = q[2] - p[2]
      const fx = r[0] - p[0],
        fy = r[1] - p[1],
        fz = r[2] - p[2]
      let nx = ey * fz - ez * fy,
        ny = ez * fx - ex * fz,
        nz = ex * fy - ey * fx
      const m = Math.sign(area) / Math.hypot(nx, ny, nz)
      nx *= m
      ny *= m
      nz *= m
      const daylight = Math.max(0, -nx * 0.48 - ny * 0.69 + nz * 0.54)
      const rim = Math.max(0, nx * 0.89 + ny * 0.22 + nz * 0.4)
      const sheen = Math.max(0, -nx * 0.25 - ny * 0.39 + nz * 0.885) ** 32
      const intensity = 0.39 + daylight * 0.66 + Math.max(0, -ny) * 0.15
      const spec = sheen * 111 + rim ** 9 * 86
      const red = (color >> 16) * intensity + spec
      const green = ((color >> 8) & 255) * intensity + spec + rim * 18
      const blue = (color & 255) * intensity + spec + rim * 40
      const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])))
      const x1 = Math.min(n - 1, Math.floor(Math.max(a[0], b[0], c[0])))
      const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])))
      const y1 = Math.min(n - 1, Math.floor(Math.max(a[1], b[1], c[1])))
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const s = ((x - a[0]) * vy - (y - a[1]) * vx) / area
          if (s < 0 || s > 1) continue
          const t = ((y - a[1]) * ux - (x - a[0]) * uy) / area
          if (t < 0 || s + t > 1) continue
          const d = (1 - s - t) * a[2] + s * b[2] + t * c[2]
          const index = y * n + x
          if (d <= (depth[index] ?? 0)) continue
          depth[index] = d
          pixels[4 * index] = red
          pixels[4 * index + 1] = green
          pixels[4 * index + 2] = blue
          pixels[4 * index + 3] = 255
        }
    }
    g.putImageData(frame, 0, 0)
    const glow = ctx.createRadialGradient(
      width / 2,
      height * 0.45,
      0,
      width / 2,
      height * 0.5,
      width * 0.67,
    )
    glow.addColorStop(0, '#324a68')
    glow.addColorStop(1, '#0a1325')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.translate(width / 2, height * 0.48)
    ctx.strokeStyle = '#a4cbff24'
    ctx.lineWidth = Math.max(1, height / 480)
    for (const radius of [0.34, 0.45, 0.55]) {
      ctx.beginPath()
      ctx.arc(0, 0, size * radius, 0, tau)
      ctx.stroke()
    }
    for (let i = 0; i < 96; i++) {
      ctx.rotate(tau / 96)
      ctx.fillStyle = i % 12 ? '#bbd5fb55' : '#d9eaff99'
      ctx.fillRect(size * 0.46, 0, size * (i % 12 ? 0.008 : 0.025), ctx.lineWidth)
    }
    ctx.scale(1, 0.13)
    const shadow = ctx.createRadialGradient(0, 3.15 * size, 0, 0, 3.15 * size, 0.38 * size)
    shadow.addColorStop(0, '#030b1df2')
    shadow.addColorStop(1, '#030b1d00')
    disc(ctx, shadow, 0, 3.15 * size, 0.38 * size)
    ctx.restore()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(buffer, (width - area) / 2, height * 0.48 - area / 2, area, area)
  }
  return raster
}

function orbit(scene: Scene) {
  const { view, host, ctx, param, t, events, options, emit } = scene
  const draw = rasterizer()
  const initialZoom = param('zoom', 1, 0.65, 1.6)
  const sensitivity = param('sensitivity', 1, 0.25, 2)
  let yaw = 0.52,
    pitch = -0.27,
    zoom = initialZoom
  const angle = make('span', 'angle')
  const controls = make('div', 'orbit-controls')
  const out = make('button', 'nudge'),
    inside = make('button', 'nudge')
  inside.classList.add('bd-studio-plus')
  const scale = make('span', 'zoom')
  const home = make('button', 'home', t('reset'))
  const hint = make('span', 'hint', t('rotate'))
  const touch = make('span', 'hint', t('touchRotate'))
  touch.classList.add('bd-studio-touch')
  out.setAttribute('aria-label', t('zoomOut'))
  inside.setAttribute('aria-label', t('zoomIn'))
  controls.append(hint, touch, out, scale, inside, home)
  view.append(angle)
  host.append(controls)
  view.setAttribute('role', 'group')
  view.setAttribute('aria-label', t('rotate'))
  function render() {
    const degree = (n: number) => Math.round((n * 360) / tau) % 360
    angle.textContent = \`\${degree(yaw)}° / \${degree(pitch)}°\`
    scale.textContent = \`\${Math.round(zoom * 100)}%\`
    out.disabled = zoom <= 0.65
    inside.disabled = zoom >= 1.6
    draw(ctx, yaw, pitch, zoom)
  }
  function magnify(value: number) {
    zoom = clamp(Math.round(value * 100) / 100, 0.65, 1.6)
    render()
    emit('zoom', { zoom })
  }
  inside.addEventListener('click', () => magnify(zoom + 0.1), events)
  out.addEventListener('click', () => magnify(zoom - 0.1), events)
  view.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      magnify(zoom * Math.exp(-e.deltaY * 0.006))
    },
    { ...events, passive: false },
  )
  const controller = drag(view, {
    mode: 'controlled',
    position: { x: yaw, y: pitch },
    sensitivity: sensitivity * 0.009,
    keyboard: { step: 9, accelerated: 36 },
    inertia:
      options.inertia !== false
        ? { friction: 5, minSpeed: 0.04, maxSpeed: 7, maxDuration: 1400 }
        : false,
    onChange: ({ x, y }) => {
      yaw = x
      pitch = y
      render()
    },
    onSettled: () => emit('rotate', { yaw, pitch, zoom }),
  })
  events.signal.addEventListener('abort', () => controller.destroy())
  home.addEventListener(
    'click',
    () => {
      zoom = initialZoom
      controller.reset()
      render()
    },
    events,
  )
  return render
}
`,js:`import { snapPoint } from 'better-drag';
import { createPreviewQueue } from 'better-drag/async';
import { drag } from 'better-drag/web';
const tau = 2 * Math.PI;
const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));
function make(tag, part, text) {
    const el = document.createElement(tag);
    el.className = \`bd-studio-\${part}\`;
    if (text)
        el.textContent = text;
    if (el instanceof HTMLButtonElement)
        el.type = 'button';
    return el;
}
function context(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx)
        throw new Error('Canvas 2D');
    return ctx;
}
function poly(ctx, paint, points) {
    ctx.fillStyle = paint;
    ctx.beginPath();
    for (const [x, y] of points)
        ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
}
function disc(ctx, paint, x, y, r) {
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
}
function linear(ctx, from, to, ...colors) {
    const grad = ctx.createLinearGradient(0, from, 0, to);
    for (const [i, color] of colors.entries())
        grad.addColorStop(i / (colors.length - 1), color);
    return grad;
}
// A deterministic alpine scene in a 500-unit-high view. The width follows the canvas.
function landscape(ctx, phase) {
    const { width, height } = ctx.canvas;
    const w = (width * 500) / height;
    ctx.setTransform(height / 500, 0, 0, height / 500, 0, 0);
    let seed = 467;
    const random = () => {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const shore = 302;
    const sunX = w * (0.61 + 0.19 * phase), sunY = 138 + 122 * phase;
    const sunRadius = 59;
    ctx.fillStyle = linear(ctx, 0, shore, '#578dbe', '#ffb595', '#ffe3a4');
    ctx.fillRect(0, 0, w, shore + 2);
    const glow = ctx.createRadialGradient(sunX, sunY, 40, sunX, sunY, 280);
    glow.addColorStop(0, '#ffdc84a0');
    glow.addColorStop(1, '#ffdc8400');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, shore);
    disc(ctx, '#ffefa9', sunX, sunY, sunRadius);
    for (let i = 0; i < 39; i++) {
        const x = random() * (w + 140) - 100 + phase * 34, y = 28 + random() * 173;
        ctx.fillStyle = '#fff1d545';
        ctx.fillRect(x, y, random() * 94, random() * 2 + 1);
    }
    // Faceted rock faces with irregular snow lines and long blue shadows.
    function peak(x, y, r, light, shade, snow) {
        const edge = (u) => y + (shore + 5 - y) * (Math.abs(u) + 0.037 * Math.sin(u * 22) + 0.014 * Math.sin(u * 68));
        const face = [];
        for (let i = -35; i <= 35; i++)
            face.push([x + (i / 35) * r, edge(i / 35)]);
        poly(ctx, light, [[x - r, shore + 20], ...face, [x + r, shore + 20]]);
        const spine = [
            [x, y],
            [x - 0.04 * r, y + 30],
            [x + 0.11 * r, y + 56],
            [x + 0.09 * r, y + 71],
            [x + 0.28 * r, shore],
        ];
        poly(ctx, shade, [...face.slice(0, 36), ...spine, [x - r, shore + 20]]);
        poly(ctx, '#23396840', [
            [x + 0.05 * r, y + 28],
            [x + 0.22 * r, y + 63],
            [x + 0.24 * r, y + 93],
            [x + 0.64 * r, shore],
            [x + 0.44 * r, shore],
        ]);
        const cap = [];
        for (let i = 15; i >= -15; i--) {
            const u = i / 35;
            const _slope = Math.abs(u);
            cap.push([
                x + r * u,
                edge(u) + Math.sin((u + 0.43) * 3.65) * (9 + random() * 29) + random() * 3,
            ]);
        }
        poly(ctx, snow, [...face.slice(20, 51), ...cap]);
        poly(ctx, '#7186b5a6', [
            [x, y],
            [x - 0.04 * r, y + 30],
            [x - 0.26 * r, edge(-0.26) + 24],
            [x - 0.14 * r, edge(-0.14) + 6],
        ]);
        for (let i = 0; i < 35; i++) {
            const u = (random() - 0.5) * 1.4, ox = x + u * r, oy = edge(u) + random() * 45;
            poly(ctx, u < 0 ? '#adb6d43f' : '#fce7cc5f', [
                [ox, oy],
                [ox + Math.sign(u) * 32, oy + 28],
                [ox + Math.sign(u) * 17, oy + 20],
            ]);
        }
    }
    peak(w * 0.54, 168, w * 0.27, '#d08d8a', '#8c7998', '#fcd4b0');
    peak(w * 0.89, 132, w * 0.27, '#ae798a', '#785e87', '#ffd3ab');
    peak(w * 0.08, 140, w * 0.28, '#c97b75', '#686493', '#facfb9');
    peak(w * 0.318, 59, w * 0.305, '#d38177', '#5c6291', '#fff1d0');
    for (let layer = 0; layer < 3; layer++) {
        const ridge = [[0, shore + 12]];
        const tone = ['#485f83', '#265779', '#123f5d'][layer] ?? '#143450';
        for (let i = 0; i <= 190; i++) {
            const p = i / 190;
            const y = shore -
                20 -
                (85 - layer * 25) * Math.abs(2 * p - 1) ** 1.23 +
                12 * Math.sin(p * 11 + layer * 1.7) -
                random() * 6 +
                layer * 8;
            ridge.push([p * w, Math.min(y, shore - 2)]);
        }
        ridge.push([w, shore + 12]);
        poly(ctx, tone, ridge);
    }
    // Mirror the actual sky and mountains, then glaze the water and break up its reflection.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, shore, w, 500 - shore);
    ctx.clip();
    ctx.translate(0, 2 * shore);
    ctx.scale(1, -1);
    ctx.drawImage(ctx.canvas, 0, 0, w, 500);
    ctx.restore();
    ctx.fillStyle = linear(ctx, shore, 500, '#f4b9a997', '#36829499', '#11556bea');
    ctx.fillRect(0, shore, w, 500 - shore);
    for (let i = 0; i < 550; i++) {
        const y = random() * 196;
        const x = random() * w;
        const highlight = Math.abs(x - sunX) < (32 + y * 0.43) * random();
        ctx.fillStyle = highlight ? '#ffe5abac' : random() > 0.55 ? '#bfefde60' : '#152f543c';
        ctx.fillRect(x, shore + y, random() * (15 + y * 0.15) + 3, random() * 2.3 + 0.5);
    }
    function pine(x, y, h) {
        const c = '#0b3044';
        ctx.fillStyle = c;
        ctx.fillRect(x - h * 0.016, y - h * 0.7, h * 0.032, h * 0.7);
        for (let j = 0; j < 6; j++) {
            const r = h * (0.06 + j * 0.019), top = y - h + j * h * 0.11;
            poly(ctx, c, [
                [x, top],
                [x - r, top + 0.27 * h],
                [x, top + 0.24 * h],
                [x + r, top + 0.27 * h],
            ]);
        }
    }
    for (const side of [1, -1]) {
        const inset = side === 1 ? 0.25 : 0.14;
        const x = side === 1 ? 0 : w;
        const base = side === 1 ? 352 : 327;
        const length = w * inset;
        poly(ctx, '#0b3044', [
            [x, base - 55],
            [x + side * length, base],
            [x, base + 12],
        ]);
        for (let j = 0; j < 58; j++) {
            const p = random();
            pine(x + side * length * p, base - 30 * (1 - p), 10 + random() * (1 - p) * 94);
        }
    }
    // The hull rolls with a small wave. Its reflection stays attached to the waterline.
    const bx = w * (0.35 + 0.34 * phase), by = 397 + 3 * Math.sin(phase * tau * 2);
    ctx.save();
    ctx.translate(bx, by);
    for (let j = 0; j < 18; j++) {
        ctx.fillStyle = j % 2 ? '#ffd7969c' : '#ec7856aa';
        ctx.fillRect(-22 + random() * 20 + Math.sin(j + phase * tau) * 3, 9 + 3 * j, random() * 28 + 6, 1.7);
    }
    ctx.rotate(0.038 * Math.sin(phase * tau * 3));
    ctx.fillStyle = '#132944';
    ctx.fillRect(-2, -95, 2.7, 96);
    poly(ctx, '#fff3cb', [
        [-5, -89],
        [-5, -10],
        [-40, -12],
    ]);
    poly(ctx, '#ff5e35', [
        [2, -76],
        [37, -12],
        [2, -8],
    ]);
    poly(ctx, '#ff5e35', [
        [-2, -94],
        [-20, -89],
        [-2, -86],
    ]);
    poly(ctx, '#102945', [
        [-47, -6],
        [48, -6],
        [35, 6],
        [-34, 6],
    ]);
    ctx.fillStyle = '#fff4d3';
    ctx.fillRect(-40, -6, 80, 2);
    ctx.restore();
    for (let i = 0; i < 6; i++) {
        const x = w * (0.54 + 0.03 * i - 0.19 * phase), y = 77 + 15 * Math.cos(i * 1.3) + 10 * Math.sin(phase * tau + i);
        const flap = Math.sin(phase * tau * 9 + i) * 5;
        ctx.beginPath();
        ctx.moveTo(x - 9, y + flap);
        ctx.quadraticCurveTo(x - 2, y, x, y + 4);
        ctx.quadraticCurveTo(x + 3, y, x + 10, y + flap);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#243f63';
        ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
}
export function mount(root, id, options, tools) {
    const abort = new AbortController();
    const events = { signal: abort.signal };
    const controls = [];
    const t = (key) => tools.t(\`studio.\${key}\`);
    const host = make('div', id);
    host.classList.add('bd-studio');
    const view = make('div', 'view');
    const canvas = make('canvas', 'canvas');
    canvas.setAttribute('aria-label', t(id));
    view.append(canvas);
    host.append(view);
    root.replaceChildren(host);
    const scene = {
        host,
        view,
        canvas,
        ctx: context(canvas),
        events,
        options,
        t,
        emit: (name, data) => {
            if (!abort.signal.aborted)
                tools.emit(name, data);
        },
        bind: (el, config) => {
            controls.push(drag(el, { mode: 'controlled', ...config }));
        },
        param: (key, value, min, max) => {
            const n = Number(options[key]);
            return Number.isFinite(n) ? clamp(n, min, max) : value;
        },
    };
    const resize = id === 'photo' ? photo(scene, tools) : id === 'timeline' ? timeline(scene) : orbit(scene);
    const observer = new ResizeObserver(draw);
    function draw() {
        const w = Math.max(1, view.clientWidth), h = Math.max(1, view.clientHeight);
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width === Math.round(w * ratio) && canvas.height === Math.round(h * ratio))
            return;
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        resize();
    }
    draw();
    observer.observe(view);
    return scene.update ? Object.assign(dispose, { update: scene.update }) : dispose;
    function dispose() {
        observer.disconnect();
        abort.abort();
        for (const control of controls)
            control.destroy();
        host.remove();
    }
}
function slider(element, label, min, max) {
    element.setAttribute('role', 'slider');
    element.setAttribute('aria-label', label);
    element.setAttribute('aria-valuemin', String(min));
    element.setAttribute('aria-valuemax', String(max));
}
function photo(scene, tools) {
    const { host, view, canvas, ctx, events, emit, t, param, bind } = scene;
    const base = make('canvas', 'base');
    // Keep the last image and the live focus control available while the next bitmap decodes.
    const pending = make('span', 'pending');
    pending.setAttribute('aria-hidden', 'true');
    const focus = make('span', 'focus');
    focus.setAttribute('aria-hidden', 'true');
    view.setAttribute('role', 'group');
    view.setAttribute('aria-label', t('focus'));
    view.append(pending, focus);
    const compare = make('button', 'compare', t('original'));
    compare.setAttribute('aria-pressed', 'false');
    view.append(compare);
    const state = {
        x: 0.45,
        y: 0.58,
        exposure: param('exposure', 0, -2, 2),
        warmth: param('warmth', 12, -100, 100),
    };
    let radius = param('radius', 36, 10, 80) / 100;
    let original = false;
    const queue = createPreviewQueue(async (s, job) => {
        // Decode the immutable base before applying each revision. A later revision
        // may arrive while the browser is copying pixels.
        const layer = make('canvas', 'buffer');
        layer.width = base.width;
        layer.height = base.height;
        const g = context(layer);
        const bitmap = typeof createImageBitmap === 'function'
            ? await createImageBitmap(base).catch(() => base)
            : base;
        try {
            if (job.signal.aborted)
                return layer;
            g.filter = \`brightness(\${2 ** (s.exposure * 0.64)})\`;
            g.drawImage(bitmap, 0, 0);
            g.filter = 'none';
            g.globalCompositeOperation = 'soft-light';
            g.globalAlpha = Math.abs(s.warmth) * 0.008;
            g.fillStyle = s.warmth > 0 ? '#ff9420' : '#3994ff';
            g.fillRect(0, 0, layer.width, layer.height);
            g.globalAlpha = 1;
            const x = s.x * layer.width, y = s.y * layer.height;
            const gradient = g.createRadialGradient(x, y, 0, x, y, layer.height * radius);
            gradient.addColorStop(0, '#ffd698d0');
            gradient.addColorStop(1, '#ffd69800');
            g.fillStyle = gradient;
            g.fillRect(0, 0, layer.width, layer.height);
            return layer;
        }
        finally {
            if ('close' in bitmap)
                bitmap.close();
        }
    }, {
        concurrency: 2,
        throttle: 12,
        discard: (layer) => {
            layer.width = 0;
        },
        apply: (layer, job) => {
            ctx.drawImage(layer, 0, 0);
            layer.width = 0;
            busy(false);
            emit('preview', { ...state, revision: job.revision });
        },
    });
    function busy(value) {
        view.setAttribute('aria-busy', String(value));
        pending.classList.toggle('skeleton', value);
    }
    function render() {
        focus.style.left = \`\${state.x * 100}%\`;
        focus.style.top = \`\${state.y * 100}%\`;
        focus.hidden = original;
        busy(!original);
        if (original) {
            queue.cancel();
            ctx.drawImage(base, 0, 0);
            return;
        }
        void queue.schedule({ ...state });
    }
    events.signal.addEventListener('abort', () => queue.destroy());
    compare.addEventListener('click', () => {
        original = !original;
        compare.setAttribute('aria-pressed', String(original));
        render();
    }, events);
    let start = { ...state };
    function edit() {
        original = false;
        compare.setAttribute('aria-pressed', 'false');
        render();
    }
    bind(view, {
        ignore: 'button',
        keyboard: { step: 4, accelerated: 20 },
        onDown: () => {
            start = { ...state };
        },
        onDragMove: ({ displacement }) => {
            state.x = clamp(start.x + displacement.x / view.clientWidth);
            state.y = clamp(start.y + displacement.y / view.clientHeight);
            edit();
        },
        onTap: ({ input }) => {
            const rect = view.getBoundingClientRect();
            state.x = clamp((input.x - rect.left) / rect.width);
            state.y = clamp((input.y - rect.top) / rect.height);
            edit();
        },
        onCancel: () => {
            state.x = start.x;
            state.y = start.y;
            edit();
        },
    });
    const displays = [];
    for (const key of ['exposure', 'warmth']) {
        const row = make('div', 'adjust');
        const label = make('span', 'label', t(key));
        const track = make('div', 'ruler');
        const thumb = make('i', 'tick');
        const value = make('span', 'value');
        track.append(thumb);
        row.append(label, track, value);
        host.append(row);
        const max = key === 'warmth' ? 100 : 2, step = key === 'warmth' ? 1 : 0.1;
        slider(track, t(key), -max, max);
        function display() {
            const v = state[key];
            const text = (v > 0 ? '+' : '') + v.toFixed(step === 1 ? 0 : 1) + (step === 1 ? '' : ' EV');
            value.textContent = text;
            track.setAttribute('aria-valuenow', String(v));
            track.setAttribute('aria-valuetext', text);
            thumb.style.left = \`\${(0.5 + (0.5 * v) / max) * 100}%\`;
        }
        function adjust(n) {
            if (events.signal.aborted)
                return;
            state[key] = Number((Math.round(clamp(n, -max, max) / step) * step).toFixed(1));
            display();
            edit();
            tools.onSettingChange?.(key, state[key]);
        }
        function pointer(x) {
            const box = track.getBoundingClientRect();
            adjust((((x - box.left) / box.width) * 2 - 1) * max);
        }
        let origin = 0;
        bind(track, {
            axis: 'x',
            keyboard: { step: 1, accelerated: 5 },
            onDown: () => {
                origin = state[key];
            },
            onDragMove: ({ pointerType, input }) => pointerType === 'keyboard' ? adjust(origin + (input.x - input.y) * step) : pointer(input.x),
            onTap: ({ input }) => pointer(input.x),
            onCancel: () => adjust(origin),
        });
        track.addEventListener('keydown', (e) => {
            if (e.key === 'Home' || e.key === 'End') {
                e.preventDefault();
                adjust(e.key === 'Home' ? -max : max);
            }
        }, events);
        displays.push(display);
        display();
    }
    scene.update = (next) => {
        if (state.exposure === next.exposure &&
            state.warmth === next.warmth &&
            radius === Number(next.radius) / 100)
            return;
        state.exposure = Number(next.exposure);
        state.warmth = Number(next.warmth);
        radius = Number(next.radius) / 100;
        for (const display of displays)
            display();
        edit();
    };
    return () => {
        base.width = canvas.width;
        base.height = canvas.height;
        landscape(context(base), 0.32);
        ctx.drawImage(base, 0, 0);
        render();
    };
}
function timecode(frame) {
    return [Math.floor(frame / 24), frame % 24].map((n) => String(n).padStart(2, '0')).join(':');
}
function timeline(scene) {
    const { host, view, ctx, events, emit, t, param, bind, options } = scene;
    const speed = param('speed', 1, 0.25, 2);
    const total = 288;
    const frame = { start: 24, end: 264, head: 96 };
    const controls = make('div', 'transport');
    const toggle = make('button', 'play');
    const time = make('span', 'clock');
    const duration = make('span', 'duration');
    controls.append(toggle, time, duration);
    const track = make('div', 'track');
    const film = make('canvas', 'film');
    const cut = make('div', 'selection');
    const elements = {
        start: make('div', 'start'),
        end: make('div', 'end'),
        head: make('div', 'head'),
    };
    const keys = ['start', 'end', 'head'];
    film.setAttribute('aria-hidden', 'true');
    cut.setAttribute('aria-hidden', 'true');
    track.append(film, cut, elements.start, elements.end, elements.head);
    host.append(controls, track);
    let playing = false, visible = false, last = 0, fraction = 0, request = 0;
    function update() {
        landscape(ctx, frame.head / total);
        time.textContent = \`\${timecode(frame.head)} / \${timecode(total)}\`;
        duration.textContent = \`\${t('duration')} \${timecode(frame.end - frame.start)}\`;
        cut.style.setProperty('--before', \`\${(100 * frame.start) / (frame.end - frame.start)}%\`);
        cut.style.setProperty('--after', \`\${(100 * (total - frame.end)) / (frame.end - frame.start)}%\`);
        cut.style.left = \`\${(100 * frame.start) / total}%\`;
        cut.style.right = \`\${100 * (1 - frame.end / total)}%\`;
        for (const key of keys) {
            const el = elements[key];
            el.style.left = \`\${(100 * frame[key]) / total}%\`;
            el.setAttribute('aria-valuenow', String(frame[key]));
            el.setAttribute('aria-valuetext', timecode(frame[key]));
            el.setAttribute('aria-valuemin', String(minimum(key)));
            el.setAttribute('aria-valuemax', String(maximum(key)));
        }
    }
    function tick(now) {
        request = 0;
        const delta = last ? (now - last) * 0.024 * speed : 0;
        last = now;
        fraction += delta;
        if (fraction >= 1) {
            frame.head += Math.floor(fraction);
            fraction %= 1;
            if (frame.head > frame.end) {
                if (options.loop === false) {
                    frame.head = frame.end;
                    play(false);
                }
                else
                    frame.head = frame.start + ((frame.head - frame.start) % (frame.end - frame.start + 1));
            }
            update();
        }
        if (playing && visible && !document.hidden && !events.signal.aborted)
            request = requestAnimationFrame(tick);
    }
    function sync() {
        cancelAnimationFrame(request);
        last = 0;
        if (playing && visible && !document.hidden && !events.signal.aborted)
            request = requestAnimationFrame(tick);
    }
    function play(value) {
        if (value && frame.head === frame.end)
            frame.head = frame.start;
        if (value !== playing)
            emit(value ? 'play' : 'pause', { frame: frame.head });
        playing = value;
        toggle.dataset.playing = String(playing);
        toggle.setAttribute('aria-label', t(playing ? 'pause' : 'play'));
        if (value)
            update();
        sync();
    }
    play(false);
    toggle.addEventListener('click', () => play(!playing), events);
    const viewport = new IntersectionObserver((entries) => {
        visible = Boolean(entries.at(-1)?.isIntersecting);
        sync();
    });
    viewport.observe(view);
    document.addEventListener('visibilitychange', sync, events);
    events.signal.addEventListener('abort', () => {
        playing = false;
        viewport.disconnect();
        cancelAnimationFrame(request);
    });
    function minimum(key) {
        return key === 'start' ? 0 : key === 'head' ? frame.start : frame.start + 24;
    }
    function maximum(key) {
        return key === 'end' ? total : key === 'head' ? frame.end : frame.end - 24;
    }
    function seek(key, n, snap = false) {
        const target = options.snap !== false && snap
            ? snapPoint({ position: { x: n, y: 0 }, velocity: { x: 0, y: 0 } }, { grid: 24, threshold: 4 })
            : null;
        frame[key] = clamp(target?.x ?? Math.round(n), minimum(key), maximum(key));
        frame.head = clamp(frame.head, frame.start, frame.end);
        fraction = 0;
        update();
    }
    function commit(key) {
        emit(key === 'head' ? 'seek' : 'trim', { ...frame });
    }
    for (const key of keys) {
        const el = elements[key];
        slider(el, t(key), minimum(key), maximum(key));
        let origin = { ...frame };
        bind(el, {
            axis: 'x',
            keyboard: { step: 1, accelerated: 24 },
            onDown: () => {
                play(false);
                origin = { ...frame };
            },
            onDragMove: ({ displacement, input, pointerType }) => {
                const keyboard = pointerType === 'keyboard';
                seek(key, origin[key] +
                    (keyboard ? input.x - input.y : (displacement.x * total) / track.clientWidth), !keyboard);
            },
            onCancel: () => {
                Object.assign(frame, origin);
                update();
            },
            onSettled: () => commit(key),
        });
        el.addEventListener('keydown', (event) => {
            if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault();
                play(false);
                seek(key, event.key === 'Home' ? minimum(key) : maximum(key));
                commit(key);
            }
        }, events);
    }
    let before = frame.head;
    function point(clientX) {
        const rect = track.getBoundingClientRect();
        seek('head', ((clientX - rect.left) * total) / rect.width, true);
    }
    bind(track, {
        axis: 'x',
        keyboard: false,
        handle: (e) => e.target === film || e.target === track,
        onDown: () => {
            play(false);
            before = frame.head;
        },
        onDragMove: (e) => point(e.input.x),
        onTap: (e) => {
            point(e.input.x);
            commit('head');
        },
        onSettled: () => commit('head'),
        onCancel: () => seek('head', before),
    });
    return () => {
        const frames = clamp(Math.round(track.clientWidth / 88), 4, 10);
        film.width = frames * 160;
        film.height = 90;
        const g = context(film);
        const thumbnail = make('canvas', 'thumbnail');
        thumbnail.width = 160;
        thumbnail.height = 90;
        for (let i = 0; i < frames; i++) {
            landscape(context(thumbnail), (i + 0.5) / frames);
            g.drawImage(thumbnail, i * 160, 0);
        }
        update();
    };
}
const turnX = ([x, y, z], a) => [
    x,
    y * Math.cos(a) - z * Math.sin(a),
    y * Math.sin(a) + z * Math.cos(a),
];
const turnY = ([x, y, z], a) => [
    x * Math.cos(a) + z * Math.sin(a),
    y,
    z * Math.cos(a) - x * Math.sin(a),
];
function gyroscope() {
    const vertices = [];
    const faces = [];
    const silver = 0xc4cfdf, light = 0xe9f3ff, ink = 0x23314a, blue = 0x3458fb, orange = 0xff6420, lime = 0xe6fa4c;
    function spin(profile, pose, segments, color) {
        const first = vertices.length;
        for (let i = 0; i < segments; i++) {
            const a = (i * tau) / segments;
            for (const [r, z] of profile)
                vertices.push(pose([r * Math.cos(a), r * Math.sin(a), z]));
        }
        const stride = profile.length;
        for (let i = 0; i < segments; i++)
            for (let j = 0; j < stride - 1; j++) {
                const v = first + i * stride + j, u = first + ((i + 1) % segments) * stride + j;
                const paint = color(j, i);
                faces.push([v, u, u + 1, paint], [v, u + 1, v + 1, paint]);
            }
    }
    const body = (p) => p;
    const rotor = (p) => turnX(p, 1.13);
    const wheel = (p) => rotor(turnY(p, -1.04));
    function ring(r, b, pose, base, mark, segments) {
        const section = [
            [-1, -0.73],
            [-0.83, -0.94],
            [0.8, -0.94],
            [1, -0.74],
            [1, -0.43],
            [1, 0.43],
            [1, 0.74],
            [0.8, 0.94],
            [0.32, 0.94],
            [-0.84, 0.94],
            [-1, 0.74],
            [-1, -0.73],
        ];
        spin(section.map(([x, z]) => [r + x * b, z * b]), pose, segments, (j, i) => {
            if (j === 4)
                return i % 12 === 0 ? mark : ink;
            if ((j === 7 && i % 3 === 0) || (j === 8 && i % 12 === 0))
                return mark;
            if (j === 10)
                return 0x516684;
            if (j === 0 || j === 2 || j === 6 || j === 9)
                return light;
            return base;
        });
    }
    ring(1.13, 0.091, body, silver, ink, 144);
    ring(0.856, 0.094, rotor, blue, lime, 120);
    ring(0.622, 0.067, wheel, orange, ink, 96);
    for (const sign of [-1, 1]) {
        const horizontal = ([x, y, z]) => [sign * z, x, y];
        const vertical = ([x, y, z]) => rotor([x, sign * z, y]);
        const axial = ([x, y, z]) => wheel([sign * z, x, y]);
        function pivot(pose, from, to) {
            const profile = [
                [0, from],
                [0.062, from],
                [0.062, to - 0.08],
                [0.127, to - 0.08],
                [0.127, to - 0.04],
                [0.106, to - 0.022],
                [0.074, to - 0.022],
                [0.074, to],
                [0, to],
            ];
            spin(profile, pose, 32, (band) => [ink, silver, ink, ink, light, silver, ink, blue][band] ?? ink);
        }
        pivot(horizontal, 0.922, 1.29);
        pivot(vertical, 0.67, 1.01);
        pivot(axial, 0.36, 0.735);
    }
    const globe = [];
    for (let i = 0; i <= 32; i++) {
        const angle = (Math.PI * i) / 32;
        globe.push([0.435 * Math.sin(angle), 0.435 * Math.cos(angle)]);
    }
    spin(globe, wheel, 64, (band, i) => {
        if (band === 16)
            return i % 4 === 0 ? ink : lime;
        if (band === 15 || band === 17)
            return ink;
        if (band < 5 || band > 26)
            return silver;
        return band < 15 ? 0x356dff : 0x2444b9;
    });
    return { vertices, faces };
}
// Perspective projection and a per-pixel depth buffer keep intersecting rings
// correctly occluded even in a browser without a GPU context.
function rasterizer() {
    const { vertices, faces } = gyroscope();
    const buffer = make('canvas', 'depth');
    const g = context(buffer);
    let frame = g.createImageData(1, 1);
    let depth = new Float32Array(1);
    const camera = 4.5;
    function raster(ctx, yaw, pitch, zoom) {
        const { width, height } = ctx.canvas;
        const size = Math.min(width, height);
        const area = Math.round(size * 1.5);
        const n = Math.min(900, Math.round(area * 1.55));
        if (n !== buffer.width || n !== buffer.height) {
            buffer.width = buffer.height = n;
            frame = g.createImageData(n, n);
            depth = new Float32Array(n * n);
        }
        const pixels = frame.data;
        pixels.fill(0);
        depth.fill(0);
        const focal = n * 0.207 * zoom * camera;
        const eye = vertices.map((p) => turnX(turnY(p, yaw), pitch));
        const screen = eye.map(([x, y, z]) => {
            const q = 1 / (camera - z);
            return [n * 0.5 + focal * x * q, n * 0.5 + focal * y * q, q];
        });
        for (const [i, j, k, color] of faces) {
            const a = screen[i], b = screen[j], c = screen[k], p = eye[i], q = eye[j], r = eye[k];
            if (!a || !b || !c || !p || !q || !r)
                continue;
            const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - a[0], vy = c[1] - a[1];
            const area = ux * vy - vx * uy;
            if (Math.abs(area) < 0.01)
                continue;
            const ex = q[0] - p[0], ey = q[1] - p[1], ez = q[2] - p[2];
            const fx = r[0] - p[0], fy = r[1] - p[1], fz = r[2] - p[2];
            let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
            const m = Math.sign(area) / Math.hypot(nx, ny, nz);
            nx *= m;
            ny *= m;
            nz *= m;
            const daylight = Math.max(0, -nx * 0.48 - ny * 0.69 + nz * 0.54);
            const rim = Math.max(0, nx * 0.89 + ny * 0.22 + nz * 0.4);
            const sheen = Math.max(0, -nx * 0.25 - ny * 0.39 + nz * 0.885) ** 32;
            const intensity = 0.39 + daylight * 0.66 + Math.max(0, -ny) * 0.15;
            const spec = sheen * 111 + rim ** 9 * 86;
            const red = (color >> 16) * intensity + spec;
            const green = ((color >> 8) & 255) * intensity + spec + rim * 18;
            const blue = (color & 255) * intensity + spec + rim * 40;
            const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0])));
            const x1 = Math.min(n - 1, Math.floor(Math.max(a[0], b[0], c[0])));
            const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1])));
            const y1 = Math.min(n - 1, Math.floor(Math.max(a[1], b[1], c[1])));
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++) {
                    const s = ((x - a[0]) * vy - (y - a[1]) * vx) / area;
                    if (s < 0 || s > 1)
                        continue;
                    const t = ((y - a[1]) * ux - (x - a[0]) * uy) / area;
                    if (t < 0 || s + t > 1)
                        continue;
                    const d = (1 - s - t) * a[2] + s * b[2] + t * c[2];
                    const index = y * n + x;
                    if (d <= (depth[index] ?? 0))
                        continue;
                    depth[index] = d;
                    pixels[4 * index] = red;
                    pixels[4 * index + 1] = green;
                    pixels[4 * index + 2] = blue;
                    pixels[4 * index + 3] = 255;
                }
        }
        g.putImageData(frame, 0, 0);
        const glow = ctx.createRadialGradient(width / 2, height * 0.45, 0, width / 2, height * 0.5, width * 0.67);
        glow.addColorStop(0, '#324a68');
        glow.addColorStop(1, '#0a1325');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.translate(width / 2, height * 0.48);
        ctx.strokeStyle = '#a4cbff24';
        ctx.lineWidth = Math.max(1, height / 480);
        for (const radius of [0.34, 0.45, 0.55]) {
            ctx.beginPath();
            ctx.arc(0, 0, size * radius, 0, tau);
            ctx.stroke();
        }
        for (let i = 0; i < 96; i++) {
            ctx.rotate(tau / 96);
            ctx.fillStyle = i % 12 ? '#bbd5fb55' : '#d9eaff99';
            ctx.fillRect(size * 0.46, 0, size * (i % 12 ? 0.008 : 0.025), ctx.lineWidth);
        }
        ctx.scale(1, 0.13);
        const shadow = ctx.createRadialGradient(0, 3.15 * size, 0, 0, 3.15 * size, 0.38 * size);
        shadow.addColorStop(0, '#030b1df2');
        shadow.addColorStop(1, '#030b1d00');
        disc(ctx, shadow, 0, 3.15 * size, 0.38 * size);
        ctx.restore();
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(buffer, (width - area) / 2, height * 0.48 - area / 2, area, area);
    }
    return raster;
}
function orbit(scene) {
    const { view, host, ctx, param, t, events, options, emit } = scene;
    const draw = rasterizer();
    const initialZoom = param('zoom', 1, 0.65, 1.6);
    const sensitivity = param('sensitivity', 1, 0.25, 2);
    let yaw = 0.52, pitch = -0.27, zoom = initialZoom;
    const angle = make('span', 'angle');
    const controls = make('div', 'orbit-controls');
    const out = make('button', 'nudge'), inside = make('button', 'nudge');
    inside.classList.add('bd-studio-plus');
    const scale = make('span', 'zoom');
    const home = make('button', 'home', t('reset'));
    const hint = make('span', 'hint', t('rotate'));
    const touch = make('span', 'hint', t('touchRotate'));
    touch.classList.add('bd-studio-touch');
    out.setAttribute('aria-label', t('zoomOut'));
    inside.setAttribute('aria-label', t('zoomIn'));
    controls.append(hint, touch, out, scale, inside, home);
    view.append(angle);
    host.append(controls);
    view.setAttribute('role', 'group');
    view.setAttribute('aria-label', t('rotate'));
    function render() {
        const degree = (n) => Math.round((n * 360) / tau) % 360;
        angle.textContent = \`\${degree(yaw)}° / \${degree(pitch)}°\`;
        scale.textContent = \`\${Math.round(zoom * 100)}%\`;
        out.disabled = zoom <= 0.65;
        inside.disabled = zoom >= 1.6;
        draw(ctx, yaw, pitch, zoom);
    }
    function magnify(value) {
        zoom = clamp(Math.round(value * 100) / 100, 0.65, 1.6);
        render();
        emit('zoom', { zoom });
    }
    inside.addEventListener('click', () => magnify(zoom + 0.1), events);
    out.addEventListener('click', () => magnify(zoom - 0.1), events);
    view.addEventListener('wheel', (e) => {
        if (!e.ctrlKey)
            return;
        e.preventDefault();
        magnify(zoom * Math.exp(-e.deltaY * 0.006));
    }, { ...events, passive: false });
    const controller = drag(view, {
        mode: 'controlled',
        position: { x: yaw, y: pitch },
        sensitivity: sensitivity * 0.009,
        keyboard: { step: 9, accelerated: 36 },
        inertia: options.inertia !== false
            ? { friction: 5, minSpeed: 0.04, maxSpeed: 7, maxDuration: 1400 }
            : false,
        onChange: ({ x, y }) => {
            yaw = x;
            pitch = y;
            render();
        },
        onSettled: () => emit('rotate', { yaw, pitch, zoom }),
    });
    events.signal.addEventListener('abort', () => controller.destroy());
    home.addEventListener('click', () => {
        zoom = initialZoom;
        controller.reset();
        render();
    }, events);
    return render;
}
`,labels:{en:{"studio.photo":`Alpine lake`,"studio.focus":`Drag the light or use arrow keys`,"studio.exposure":`Exposure`,"studio.warmth":`Warmth`,"studio.original":`Original`,"studio.timeline":`A sailboat at sunset`,"studio.head":`Playhead`,"studio.start":`In point`,"studio.end":`Out point`,"studio.play":`Play`,"studio.pause":`Pause`,"studio.duration":`Duration`,"studio.orbit":`Gyroscope`,"studio.rotate":`Drag or use arrow keys to rotate`,"studio.zoomIn":`Zoom in`,"studio.zoomOut":`Zoom out`,"studio.reset":`Reset view`,"studio.touchRotate":`Drag to rotate. Use the zoom buttons to change the view.`},"zh-CN":{"studio.photo":`高山湖泊`,"studio.focus":`拖动光效中心或按方向键移动`,"studio.exposure":`曝光`,"studio.warmth":`色温`,"studio.original":`原图`,"studio.timeline":`夕阳下的帆船`,"studio.head":`播放头`,"studio.start":`入点`,"studio.end":`出点`,"studio.play":`播放`,"studio.pause":`暂停`,"studio.duration":`时长`,"studio.orbit":`陀螺仪`,"studio.rotate":`拖动或按方向键旋转`,"studio.zoomIn":`放大`,"studio.zoomOut":`缩小`,"studio.reset":`复位视角`,"studio.touchRotate":`拖动旋转，点按按钮放大或缩小。`},"zh-TW":{"studio.photo":`高山湖泊`,"studio.focus":`拖曳光效中心或按方向鍵移動`,"studio.exposure":`曝光`,"studio.warmth":`色溫`,"studio.original":`原圖`,"studio.timeline":`夕陽下的帆船`,"studio.head":`播放頭`,"studio.start":`入點`,"studio.end":`出點`,"studio.play":`播放`,"studio.pause":`暫停`,"studio.duration":`長度`,"studio.orbit":`陀螺儀`,"studio.rotate":`拖曳或按方向鍵旋轉`,"studio.zoomIn":`放大`,"studio.zoomOut":`縮小`,"studio.reset":`重設視角`,"studio.touchRotate":`拖曳旋轉，點按按鈕放大或縮小。`},ja:{"studio.photo":`山あいの湖`,"studio.focus":`光の中心をドラッグまたは矢印キーで移動`,"studio.exposure":`露出`,"studio.warmth":`色温度`,"studio.original":`元画像`,"studio.timeline":`夕暮れの帆船`,"studio.head":`再生ヘッド`,"studio.start":`イン点`,"studio.end":`アウト点`,"studio.play":`再生`,"studio.pause":`一時停止`,"studio.duration":`長さ`,"studio.orbit":`ジャイロスコープ`,"studio.rotate":`ドラッグまたは矢印キーで回転`,"studio.zoomIn":`拡大`,"studio.zoomOut":`縮小`,"studio.reset":`視点を戻す`,"studio.touchRotate":`ドラッグで回転、ボタンで拡大・縮小。`},ko:{"studio.photo":`산속의 호수`,"studio.focus":`빛의 중심을 끌거나 방향키로 이동`,"studio.exposure":`노출`,"studio.warmth":`색온도`,"studio.original":`원본`,"studio.timeline":`해 질 녘의 돛단배`,"studio.head":`재생 헤드`,"studio.start":`시작점`,"studio.end":`종료점`,"studio.play":`재생`,"studio.pause":`일시 정지`,"studio.duration":`길이`,"studio.orbit":`자이로스코프`,"studio.rotate":`끌거나 방향키로 회전`,"studio.zoomIn":`확대`,"studio.zoomOut":`축소`,"studio.reset":`시점 초기화`,"studio.touchRotate":`끌어서 회전하고 버튼을 눌러 확대하거나 축소하세요.`},de:{"studio.photo":`Bergsee`,"studio.focus":`Licht ziehen oder mit Pfeiltasten verschieben`,"studio.exposure":`Belichtung`,"studio.warmth":`Wärme`,"studio.original":`Original`,"studio.timeline":`Segelboot im Abendlicht`,"studio.head":`Abspielkopf`,"studio.start":`In-Punkt`,"studio.end":`Out-Punkt`,"studio.play":`Wiedergabe`,"studio.pause":`Pause`,"studio.duration":`Dauer`,"studio.orbit":`Gyroskop`,"studio.rotate":`Ziehen oder mit den Pfeiltasten drehen`,"studio.zoomIn":`Vergrößern`,"studio.zoomOut":`Verkleinern`,"studio.reset":`Ansicht zurücksetzen`,"studio.touchRotate":`Zum Drehen ziehen, zum Zoomen die Tasten antippen.`},fr:{"studio.photo":`Lac alpin`,"studio.focus":`Déplacez la lumière en la faisant glisser ou avec les flèches`,"studio.exposure":`Exposition`,"studio.warmth":`Chaleur`,"studio.original":`Original`,"studio.timeline":`Voilier au couchant`,"studio.head":`Tête de lecture`,"studio.start":`Point d’entrée`,"studio.end":`Point de sortie`,"studio.play":`Lire`,"studio.pause":`Pause`,"studio.duration":`Durée`,"studio.orbit":`Gyroscope`,"studio.rotate":`Faites glisser ou utilisez les flèches pour tourner`,"studio.zoomIn":`Agrandir`,"studio.zoomOut":`Réduire`,"studio.reset":`Réinitialiser la vue`,"studio.touchRotate":`Glissez pour tourner et utilisez les boutons pour zoomer.`},es:{"studio.photo":`Lago alpino`,"studio.focus":`Arrastra la luz o usa las flechas para moverla`,"studio.exposure":`Exposición`,"studio.warmth":`Calidez`,"studio.original":`Original`,"studio.timeline":`Velero al atardecer`,"studio.head":`Cabezal de reproducción`,"studio.start":`Punto de entrada`,"studio.end":`Punto de salida`,"studio.play":`Reproducir`,"studio.pause":`Pausa`,"studio.duration":`Duración`,"studio.orbit":`Giroscopio`,"studio.rotate":`Arrastra o usa las flechas para girar`,"studio.zoomIn":`Acercar`,"studio.zoomOut":`Alejar`,"studio.reset":`Restablecer vista`,"studio.touchRotate":`Arrastra para girar. Usa los botones de zoom.`},"pt-BR":{"studio.photo":`Lago alpino`,"studio.focus":`Arraste a luz ou mova com as setas`,"studio.exposure":`Exposição`,"studio.warmth":`Calor`,"studio.original":`Original`,"studio.timeline":`Veleiro ao pôr do sol`,"studio.head":`Indicador de reprodução`,"studio.start":`Ponto de entrada`,"studio.end":`Ponto de saída`,"studio.play":`Reproduzir`,"studio.pause":`Pausar`,"studio.duration":`Duração`,"studio.orbit":`Giroscópio`,"studio.rotate":`Arraste ou use as setas para girar`,"studio.zoomIn":`Ampliar`,"studio.zoomOut":`Reduzir`,"studio.reset":`Redefinir vista`,"studio.touchRotate":`Arraste para girar. Use os botões de zoom.`},ru:{"studio.photo":`Горное озеро`,"studio.focus":`Перетащите свет или перемещайте его стрелками`,"studio.exposure":`Экспозиция`,"studio.warmth":`Теплота`,"studio.original":`Оригинал`,"studio.timeline":`Парусник на закате`,"studio.head":`Указатель воспроизведения`,"studio.start":`Точка входа`,"studio.end":`Точка выхода`,"studio.play":`Воспроизвести`,"studio.pause":`Пауза`,"studio.duration":`Длина`,"studio.orbit":`Гироскоп`,"studio.rotate":`Поворачивайте мышью или стрелками`,"studio.zoomIn":`Приблизить`,"studio.zoomOut":`Отдалить`,"studio.reset":`Сбросить вид`,"studio.touchRotate":`Проведите пальцем для поворота. Меняйте масштаб кнопками.`}}};export{e as default};
var e={ts:`import {
  angleBetween,
  constrainToCircle,
  constrainToPath,
  type DragController,
  type DragInput,
  drag,
  type Point,
  pointAtAngle,
} from 'better-drag'
import { createPreviewQueue } from 'better-drag/async'
import { createGestures } from 'better-drag/gestures'

type Value = string | number | boolean
type Settings = Record<string, Value>
type DemoTools = {
  t: (key: string) => string
  emit: (type: string, data: Settings) => void
  onSettingChange?: (key: string, value: number) => void
}
const origin = { x: 0, y: 0 }
const clamp = (n: number, max = 1, min = 0) => Math.max(min, Math.min(max, n))
function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name: string,
  parent: HTMLElement,
  text = '',
) {
  const el = document.createElement(tag)
  el.className = \`tool-\${name}\`
  if (text) el.textContent = text
  if (el instanceof HTMLButtonElement) el.type = 'button'
  parent.append(el)
  return el
}
function target(name: string, parent: HTMLElement, label: string) {
  const button = node('button', name, parent)
  button.setAttribute('aria-label', label)
  return button
}
function slider(name: string, parent: HTMLElement, label: string, min: number, max: number) {
  const el = node('div', name, parent)
  el.tabIndex = 0
  el.setAttribute('role', 'slider')
  el.setAttribute('aria-label', label)
  el.setAttribute('aria-valuemin', String(min))
  el.setAttribute('aria-valuemax', String(max))
  return el
}
function localCenter(element: HTMLElement) {
  const box = element.getBoundingClientRect()
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
export function mount(root: HTMLElement, id: string, settings: Settings, tools: DemoTools) {
  const { t, emit } = tools
  const scene = document.createElement('div')
  scene.className = 'bd-tools'
  scene.dataset.demo = id
  root.replaceChildren(scene)
  const abort = new AbortController()
  const clean: (() => void)[] = []
  const handle = (api: DragController) => {
    clean.push(() => api.destroy())
    return api
  }
  const area = node('div', 'area', scene)
  const status = node('output', 'status', scene)
  status.setAttribute('aria-live', 'off')
  if (id === 'knob' || id === 'ring') {
    const ring = id === 'ring'
    const wrap = ring ? 360 : Number(settings.sweep)
    const max = ring ? 100 : wrap
    const circle = slider(
      ring ? 'ring' : 'knob',
      area,
      t(ring ? 'p.progress' : 'tools.knob'),
      0,
      max,
    )
    const face = node('span', 'face', circle)
    const thumb = node('i', 'tip', circle)
    let step = Number(settings.step)
    const start = ring ? 0 : -wrap / 2
    let value = ring ? Number(settings.progress) : Math.round(wrap * 0.7)
    let before = value
    function draw(next: number, report = true) {
      value = clamp(next, max)
      const a = (wrap * value) / max
      const percent = Math.round((value / max) * 100)
      circle.style.setProperty('--sweep', \`\${wrap}deg\`)
      circle.style.setProperty('--angle', \`\${a}deg\`)
      circle.style.setProperty('--offset', \`\${start}deg\`)
      const pt = pointAtAngle(origin, 45, a + start - 90)
      thumb.style.left = \`\${50 + pt.x}%\`
      thumb.style.top = \`\${50 + pt.y}%\`
      face.textContent = \`\${percent}%\`
      status.value = ring ? \`\${t('p.progress')}  \${percent}%\` : \`\${t('p.angle')}  \${Math.round(a)}°\`
      circle.setAttribute('aria-valuenow', String(value))
      circle.setAttribute('aria-valuetext', ring ? \`\${percent}%\` : \`\${Math.round(a)}°\`)
      if (report && !abort.signal.aborted) {
        emit('change', { angle: Math.round(a), progress: percent })
        if (ring) tools.onSettingChange?.('progress', percent)
      }
    }
    function point(input: DragInput) {
      let angle = (angleBetween(localCenter(circle), input) + 90 - start + 360) % 360
      if (angle > wrap && angle > wrap + (360 - wrap) / 2) angle = 0
      const next = (clamp(angle, wrap) / wrap) * max
      const tick = Math.round(next / step) * step
      draw(max - next < Math.abs(next - tick) ? max : tick)
    }
    handle(
      drag(circle, {
        mode: 'controlled',
        threshold: 0,
        keyboard: false,
        onDown: (e) => {
          before = value
          point(e.input)
        },
        onDragMove: (e) => point(e.input),
        onCancel: () => draw(before),
      }),
    )
    circle.addEventListener(
      'keydown',
      (event) => {
        if (
          ['ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'Home', 'End'].includes(event.key)
        ) {
          event.preventDefault()
          const decrement = event.key === 'ArrowLeft' || event.key === 'ArrowDown'
          const tick = decrement ? Math.ceil(value / step) : Math.floor(value / step)
          const delta = (decrement ? -1 : 1) * (event.shiftKey ? 10 : 1)
          draw(event.key === 'Home' ? 0 : event.key === 'End' ? max : (tick + delta) * step)
        }
      },
      { signal: abort.signal },
    )
    draw(value, false)
    if (ring) {
      return Object.assign(dispose, {
        update(next: Settings) {
          step = Number(next.step)
          if (next.progress !== value) draw(Number(next.progress), false)
        },
      })
    }
  } else if (id === 'joystick') {
    const disk = node('div', 'disk', area)
    const r = Number(settings.radius)
    disk.style.width = \`\${2 * r + 54}px\`
    const button = target('stick', disk, t('tools.stick'))
    const display = (p: Point) => {
      const x = Number((p.x / r).toFixed(2)),
        y = Number((p.y / r).toFixed(2))
      status.value = \`X \${x.toFixed(2)}  Y \${y.toFixed(2)}\`
      emit('change', { x, y })
    }
    const api = handle(
      drag(button, {
        constrain: constrainToCircle(origin, r, 'disk'),
        onChange: display,
        onSettled: () => {
          if (settings.returnCenter) api.moveTo(origin)
        },
      }),
    )
    status.value = 'X 0.00  Y 0.00'
  } else if (id === 'path') {
    area.classList.add('tool-map')
    const canvas = node('canvas', 'lines', area)
    const context = canvas.getContext('2d')
    const marker = target('marker', area, t('tools.marker'))
    const positions = [
      [0.12, 0.68],
      [0.31, 0.32],
      [0.48, 0.57],
      [0.65, 0.27],
      [0.85, 0.42],
    ] as const
    let points: Point[] = []
    const waypoints = positions.map((_, index) =>
      settings.edit
        ? target('waypoint', area, \`\${t('tools.waypoint')} \${index + 1}\`)
        : node('span', 'waypoint', area),
    )
    const locate = (el: HTMLElement, p: Point) => {
      el.style.left = \`\${p.x}px\`
      el.style.top = \`\${p.y}px\`
    }
    let position = origin
    const plot = () => {
      const w = area.clientWidth,
        h = area.clientHeight
      if (!w || !h || !context) return
      const d = Math.min(devicePixelRatio, 2)
      canvas.width = w * d
      canvas.height = h * d
      context.setTransform(d, 0, 0, d, 0, 0)
      context.beginPath()
      for (const p of points) context.lineTo(p.x, p.y)
      if (settings.closed) context.closePath()
      context.lineJoin = 'round'
      context.strokeStyle = '#3352ef'
      context.lineWidth = 5
      context.stroke()
      points.forEach((p, index) => {
        const el = waypoints[index]
        if (el) locate(el, p)
      })
      position = constrainToPath(points, !!settings.closed)(position)
      locate(marker, position)
      status.value = \`X \${Math.round(position.x)}  Y \${Math.round(position.y)}\`
    }
    let width = 0,
      height = 0
    const inside = (p: Point) => ({
      x: clamp(p.x, area.clientWidth - 22, 22),
      y: clamp(p.y, area.clientHeight - 22, 22),
    })
    const mapSize = () => {
      const w = area.clientWidth,
        h = area.clientHeight
      if (!w || !h || (w === width && h === height)) return
      if (width && height) {
        const resize = (p: Point) => inside({ x: (p.x * w) / width, y: (p.y * h) / height })
        points = points.map(resize)
        position = resize(position)
      } else {
        points = positions.map(([x, y]) => inside({ x: x * w, y: y * h }))
        const a = points[1],
          b = points[2]
        if (a && b) position = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      }
      width = w
      height = h
      plot()
    }
    const size = new ResizeObserver(mapSize)
    size.observe(area)
    clean.push(() => size.disconnect())
    mapSize()
    for (const [index, el] of [marker, ...waypoints].entries()) {
      if (!(el instanceof HTMLButtonElement)) continue
      let base = origin
      let input = origin
      const place = (p: Point) => {
        if (index === 0) position = constrainToPath(points, !!settings.closed)(p)
        else points[index - 1] = inside(p)
        plot()
        const current = points[index - 1] ?? position
        const x = Math.round(current.x),
          y = Math.round(current.y)
        if (index) status.value = \`\${t('tools.waypoint')} \${index} · X \${x}  Y \${y}\`
        emit(index ? 'waypoint' : 'change', { index, x, y })
      }
      handle(
        drag(el, {
          mode: 'controlled',
          onDown: (e) => {
            input = e.input
            base = points[index - 1] ?? position
          },
          onDragMove: (e) =>
            place({ x: base.x + e.input.x - input.x, y: base.y + e.input.y - input.y }),
          onCancel: () => place(base),
        }),
      )
    }
  } else if (id === 'nested') {
    nested(area, status, settings, tools, handle)
  } else if (id === 'multi') {
    independent(area, status, settings, tools, handle, clean, abort.signal)
  } else {
    preview(area, status, settings, tools, handle, clean, abort.signal)
  }
  return dispose
  function dispose() {
    abort.abort()
    for (const stop of clean.reverse()) stop()
    scene.remove()
  }
}

function nested(
  area: HTMLElement,
  status: HTMLOutputElement,
  settings: Settings,
  { t, emit }: DemoTools,
  handle: (api: DragController) => DragController,
) {
  const distance = Number(settings.distance)
  area.classList.add('tool-nested')
  const frame = node('div', 'device', area)
  const sheet = node('div', 'sheet', frame)
  sheet.setAttribute('role', 'group')
  sheet.setAttribute('aria-label', t('tools.panel'))
  sheet.setAttribute('aria-description', t('lab.keyboard'))
  sheet.style.top = \`\${22 + distance}px\`
  const header = node('span', 'sheet-title', sheet, t('tools.panel'))
  node('i', 'bar', header)
  const viewport = node('span', 'scroll', sheet)
  const list = node('span', 'rows', viewport)
  for (let i = 1; i <= 12; i++)
    node('span', 'row', list, \`\${t('tools.content')} \${String(i).padStart(2, '0')}\`)
  let y = 0,
    offset = 0
  function label() {
    status.value =
      t('tools.panel') +
      ' ' +
      Math.round(-y) +
      '  ·  ' +
      t('tools.content') +
      ' ' +
      Math.round(-offset)
  }
  const inner = handle(
    drag(list, {
      mode: 'controlled',
      axis: 'y',
      keyboard: false,
      handle: () => false,
      threshold: 0,
      bounds: () => ({
        left: 0,
        right: 0,
        top: Math.min(0, viewport.clientHeight - list.scrollHeight),
        bottom: 0,
      }),
      onChange: (e) => {
        offset = e.y
        list.style.translate = \`0 \${offset}px\`
        label()
        emit('content', { x: 0, y: offset })
      },
    }),
  )
  handle(
    drag(sheet, {
      axis: 'y',
      bounds: { left: 0, right: 0, top: -distance, bottom: 0 },
      handoff:
        settings.handoff === 'off'
          ? false
          : {
              mode: settings.handoff === 'discrete' ? 'discrete' : 'continuous',
              axis: 'y',
              target: inner,
            },
      onChange: (e) => {
        y = e.y
        label()
        emit('panel', { x: 0, y })
      },
    }),
  )
  label()
}

function independent(
  area: HTMLElement,
  status: HTMLOutputElement,
  settings: Settings,
  { t, emit }: DemoTools,
  handle: (api: DragController) => DragController,
  clean: (() => void)[],
  signal: AbortSignal,
) {
  const frame = node('div', 'pair', area)
  const controls = settings.secondPointer === 'takeover' ? node('div', 'transforms', area) : null
  if (controls) area.after(controls)
  for (const label of ['A', 'B']) {
    const tile = target('card', frame, \`\${t('tools.object')} \${label}\`)
    tile.textContent = label
    const ids = new Set<number>()
    // A smaller preview can temporarily constrain both scale and translation.
    let requestedScale = 1,
      requestedPosition = origin,
      rotation = 0
    let lastScale = 1,
      lastRotation = 0
    function fit() {
      const paint = (scale: number) => {
        tile.style.transform = \`scale(\${scale}) rotate(\${rotation}deg)\`
      }
      paint(requestedScale)
      const box = tile.getBoundingClientRect()
      const ratio = Math.min(frame.clientWidth / box.width, frame.clientHeight / box.height)
      const scale = ratio > 0 && ratio < 1 ? requestedScale * ratio : requestedScale
      if (scale !== requestedScale) paint(scale)
      // CSS transforms change the visual bounds without resizing the layout box.
      controller.refresh()
      if (!controller.active) controller.moveTo(requestedPosition)
      return scale
    }
    function transform(nextScale: number, degrees: number) {
      requestedScale = clamp(nextScale, 2, 0.55)
      rotation = degrees
      const scale = fit()
      status.value = \`\${label}  \${t('tools.size')} \${scale.toFixed(2)}×  \${Math.round(rotation)}°\`
      emit('transform', { component: label, scale, rotation })
    }
    const g = createGestures({
      recognizers: ['transform'],
      onGesture: (e) => {
        if (e.name !== 'transform') return
        if (e.phase === 'cancel') transform(lastScale, lastRotation)
        else transform(lastScale * e.scale, lastRotation + e.rotation)
      },
    })
    if (controls) {
      const row = node('div', 'actions', controls)
      node('strong', 'name', row, label)
      for (const [path, description, factor, turn] of [
        ['M5 12h14', \`\${t('tools.size')} ÷ 1.1\`, 1 / 1.1, 0],
        ['M5 12h14M12 5v14', \`\${t('tools.size')} × 1.1\`, 1.1, 0],
        ['M4 5v6h6M4 11a8 8 0 1 1 2 7', \`\${t('tools.angle')} -15°\`, 1, -15],
        ['M20 5v6h-6M20 11a8 8 0 1 0 -2 7', \`\${t('tools.angle')} +15°\`, 1, 15],
      ] as const) {
        const action = target('action', row, \`\${label} · \${description}\`)
        action.innerHTML = \`<svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="\${path}"/></svg>\`
        action.title = description
        action.addEventListener(
          'click',
          () => transform(requestedScale * factor, rotation + turn),
          { signal },
        )
      }
    }
    clean.push(() => g.destroy())
    const controller = handle(
      drag(tile, {
        bounds: 'parent',
        sensitivity: Number(settings.sensitivity),
        secondPointer: settings.secondPointer as 'ignore' | 'takeover' | 'cancel',
        onTakeover(contacts, position) {
          requestedPosition = position
          lastScale = requestedScale
          lastRotation = rotation
          for (const input of contacts)
            if (input.id !== undefined) {
              ids.add(input.id)
              g.input({ ...input, type: 'down', id: input.id })
            }
        },
        onChange: (e) => {
          status.value = \`\${label}  X \${Math.round(e.x)}  Y \${Math.round(e.y)}\`
          emit('change', { component: label, x: e.x, y: e.y })
        },
        onSettled: (e) => {
          if (e.changed) requestedPosition = e.position
        },
        onCancel: (e) => emit('cancel', { component: label, reason: e.reason ?? '' }),
      }),
    )
    const observer = new ResizeObserver(fit)
    observer.observe(tile)
    observer.observe(frame)
    clean.push(() => observer.disconnect())
    for (const type of ['pointermove', 'pointerup', 'pointercancel'] as const)
      window.addEventListener(
        type,
        (event) => {
          if (!ids.has(event.pointerId)) return
          if (type === 'pointercancel') {
            g.cancel('pointercancel')
            ids.clear()
            return
          }
          g.input({
            type: type === 'pointermove' ? 'move' : 'up',
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            pointerType: 'touch',
            time: event.timeStamp,
          })
          if (type === 'pointerup') ids.delete(event.pointerId)
        },
        { signal, capture: true },
      )
    window.addEventListener(
      'blur',
      () => {
        g.cancel('blur')
        ids.clear()
      },
      { signal },
    )
  }
  status.value = t('demo.multi')
}

function preview(
  area: HTMLElement,
  status: HTMLOutputElement,
  settings: Settings,
  { t, emit }: DemoTools,
  handle: (api: DragController) => DragController,
  clean: (() => void)[],
  signal: AbortSignal,
) {
  const layer = node('div', 'preview', area)
  const samples = node('div', 'swatches', layer)
  const source = node('div', 'sample', samples)
  const paired = Boolean(settings.compareKeys)
  const primary = paired ? 'A' : 'hue'
  const outputs = new Map<string, HTMLElement>()
  for (const key of paired ? ['A', 'B'] : [primary]) {
    const swatch = node('div', 'sample', samples)
    swatch.dataset.previewKey = key
    swatch.setAttribute('aria-busy', 'false')
    outputs.set(key, swatch)
  }
  samples.classList.toggle('tool-paired', paired)
  const rail = node('div', 'rail', layer)
  const thumb = slider('thumb', rail, t('settings.hue'), 80, 360)
  function paint(node: HTMLElement, key: string, n: number) {
    const prefix = paired && node.dataset.previewKey ? node.dataset.previewKey + ' · ' : ''
    node.textContent = \`\${prefix}\${t(key)} \${n}°\`
    node.style.background = \`hsl(\${n} 88% 74%)\`
  }
  paint(source, 'tools.source', 220)
  for (const output of outputs.values()) paint(output, 'tools.result', 220)
  const detail = (key: string, value: number): Settings => (paired ? { key, value } : { value })
  const tasks = createPreviewQueue<number, number>(
    (input, context) =>
      new Promise((resolve) => {
        // A decoder may ignore supersession. Leaving the demo always stops its timers.
        const stop = settings.abortable === false ? signal : context.signal
        const finish = () => {
          clearTimeout(timer)
          stop.removeEventListener('abort', finish)
          resolve(input)
        }
        // One revision per key. Compare A and B with the same cost for a given input.
        const inputNumber = Math.ceil(context.revision / outputs.size)
        const delay = Number(settings.latency) * (inputNumber % 2 === 0 ? 0.7 : 1)
        const timer = setTimeout(finish, delay)
        if (stop.aborted) finish()
        else stop.addEventListener('abort', finish, { once: true })
      }),
    {
      debounce: Number(settings.debounce),
      throttle: Number(settings.throttle),
      concurrency: Number(settings.concurrency),
      apply: (value, { key }) => {
        const output = outputs.get(key)
        if (output) paint(output, 'tools.result', value)
        emit('applied', detail(key, value))
      },
      discard: (value, { key }) => {
        if (!signal.aborted && area.isConnected) emit('discarded', detail(key, value))
      },
    },
  )
  clean.push(() => tasks.destroy())
  status.value = t('tools.idle')
  // Store degrees in the controller, so resizing the rail never changes a request.
  function render(x: number) {
    const value = Math.round(220 + x)
    thumb.style.left = \`calc(\${50 + (50 * x) / 140}% - \${(thumb.offsetWidth * x) / 280}px)\`
    thumb.setAttribute('aria-valuenow', String(value))
    thumb.setAttribute('aria-valuetext', \`\${value}°\`)
    return value
  }
  render(0)
  let revision = 0
  function updateStatus() {
    status.value = Array.from(outputs, ([key, element]) => {
      const state =
        element.getAttribute('aria-busy') === 'true' ? 'tools.pending' : 'tools.complete'
      return paired ? key + ' · ' + t(state) : t(state)
    }).join(' / ')
  }
  async function request(key: string, output: HTMLElement, value: number, version: number) {
    output.setAttribute('aria-busy', 'true')
    // Keep the previous result legible. paint() replaces this layer with the new value.
    if (!output.querySelector('.tool-pending')) {
      const pending = node('span', 'pending', output)
      pending.classList.add('skeleton')
      pending.setAttribute('aria-hidden', 'true')
    }
    emit('request', detail(key, value))
    const result = await tasks.schedule(value, key)
    if (result.status !== 'applied' || revision !== version) return
    // An older uncancellable renderer can still occupy a slot after this value is shown.
    await tasks.whenIdle(key)
    if (signal.aborted || revision !== version) return
    output.setAttribute('aria-busy', 'false')
    updateStatus()
  }
  function finishPreview() {
    if (settings.flushOnRelease) void tasks.flush(primary)
  }
  const api = handle(
    drag(thumb, {
      axis: 'x',
      mode: 'controlled',
      bounds: { left: -140, top: 0, right: 140, bottom: 0 },
      mapInput: (input) => ({
        ...input,
        x: (input.x * 280) / Math.max(1, rail.clientWidth - thumb.offsetWidth),
      }),
      keyboard: { step: 1, accelerated: 10 },
      onChange: ({ x }) => {
        const value = render(x)
        paint(source, 'tools.source', value)
        revision++
        for (const [key, output] of outputs) void request(key, output, value, revision)
        updateStatus()
      },
      onRelease: finishPreview,
    }),
  )
  const manual = new Set<string>()
  thumb.addEventListener(
    'keyup',
    (event) => {
      if (manual.delete(event.key)) finishPreview()
    },
    { signal },
  )
  thumb.addEventListener('blur', () => manual.clear(), { signal })
  thumb.addEventListener(
    'keydown',
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'Home' || event.key === 'End')
        api.moveTo({ x: event.key === 'Home' ? -140 : 140, y: 0 })
      else if (event.key === 'ArrowDown' || event.key === 'ArrowUp')
        api.moveBy({ x: (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1), y: 0 })
      else return
      manual.add(event.key)
      event.preventDefault()
    },
    { capture: true, signal },
  )
}
`,js:`import { angleBetween, constrainToCircle, constrainToPath, drag, pointAtAngle, } from 'better-drag';
import { createPreviewQueue } from 'better-drag/async';
import { createGestures } from 'better-drag/gestures';
const origin = { x: 0, y: 0 };
const clamp = (n, max = 1, min = 0) => Math.max(min, Math.min(max, n));
function node(tag, name, parent, text = '') {
    const el = document.createElement(tag);
    el.className = \`tool-\${name}\`;
    if (text)
        el.textContent = text;
    if (el instanceof HTMLButtonElement)
        el.type = 'button';
    parent.append(el);
    return el;
}
function target(name, parent, label) {
    const button = node('button', name, parent);
    button.setAttribute('aria-label', label);
    return button;
}
function slider(name, parent, label, min, max) {
    const el = node('div', name, parent);
    el.tabIndex = 0;
    el.setAttribute('role', 'slider');
    el.setAttribute('aria-label', label);
    el.setAttribute('aria-valuemin', String(min));
    el.setAttribute('aria-valuemax', String(max));
    return el;
}
function localCenter(element) {
    const box = element.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
export function mount(root, id, settings, tools) {
    const { t, emit } = tools;
    const scene = document.createElement('div');
    scene.className = 'bd-tools';
    scene.dataset.demo = id;
    root.replaceChildren(scene);
    const abort = new AbortController();
    const clean = [];
    const handle = (api) => {
        clean.push(() => api.destroy());
        return api;
    };
    const area = node('div', 'area', scene);
    const status = node('output', 'status', scene);
    status.setAttribute('aria-live', 'off');
    if (id === 'knob' || id === 'ring') {
        const ring = id === 'ring';
        const wrap = ring ? 360 : Number(settings.sweep);
        const max = ring ? 100 : wrap;
        const circle = slider(ring ? 'ring' : 'knob', area, t(ring ? 'p.progress' : 'tools.knob'), 0, max);
        const face = node('span', 'face', circle);
        const thumb = node('i', 'tip', circle);
        let step = Number(settings.step);
        const start = ring ? 0 : -wrap / 2;
        let value = ring ? Number(settings.progress) : Math.round(wrap * 0.7);
        let before = value;
        function draw(next, report = true) {
            value = clamp(next, max);
            const a = (wrap * value) / max;
            const percent = Math.round((value / max) * 100);
            circle.style.setProperty('--sweep', \`\${wrap}deg\`);
            circle.style.setProperty('--angle', \`\${a}deg\`);
            circle.style.setProperty('--offset', \`\${start}deg\`);
            const pt = pointAtAngle(origin, 45, a + start - 90);
            thumb.style.left = \`\${50 + pt.x}%\`;
            thumb.style.top = \`\${50 + pt.y}%\`;
            face.textContent = \`\${percent}%\`;
            status.value = ring ? \`\${t('p.progress')}  \${percent}%\` : \`\${t('p.angle')}  \${Math.round(a)}°\`;
            circle.setAttribute('aria-valuenow', String(value));
            circle.setAttribute('aria-valuetext', ring ? \`\${percent}%\` : \`\${Math.round(a)}°\`);
            if (report && !abort.signal.aborted) {
                emit('change', { angle: Math.round(a), progress: percent });
                if (ring)
                    tools.onSettingChange?.('progress', percent);
            }
        }
        function point(input) {
            let angle = (angleBetween(localCenter(circle), input) + 90 - start + 360) % 360;
            if (angle > wrap && angle > wrap + (360 - wrap) / 2)
                angle = 0;
            const next = (clamp(angle, wrap) / wrap) * max;
            const tick = Math.round(next / step) * step;
            draw(max - next < Math.abs(next - tick) ? max : tick);
        }
        handle(drag(circle, {
            mode: 'controlled',
            threshold: 0,
            keyboard: false,
            onDown: (e) => {
                before = value;
                point(e.input);
            },
            onDragMove: (e) => point(e.input),
            onCancel: () => draw(before),
        }));
        circle.addEventListener('keydown', (event) => {
            if (['ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
                event.preventDefault();
                const decrement = event.key === 'ArrowLeft' || event.key === 'ArrowDown';
                const tick = decrement ? Math.ceil(value / step) : Math.floor(value / step);
                const delta = (decrement ? -1 : 1) * (event.shiftKey ? 10 : 1);
                draw(event.key === 'Home' ? 0 : event.key === 'End' ? max : (tick + delta) * step);
            }
        }, { signal: abort.signal });
        draw(value, false);
        if (ring) {
            return Object.assign(dispose, {
                update(next) {
                    step = Number(next.step);
                    if (next.progress !== value)
                        draw(Number(next.progress), false);
                },
            });
        }
    }
    else if (id === 'joystick') {
        const disk = node('div', 'disk', area);
        const r = Number(settings.radius);
        disk.style.width = \`\${2 * r + 54}px\`;
        const button = target('stick', disk, t('tools.stick'));
        const display = (p) => {
            const x = Number((p.x / r).toFixed(2)), y = Number((p.y / r).toFixed(2));
            status.value = \`X \${x.toFixed(2)}  Y \${y.toFixed(2)}\`;
            emit('change', { x, y });
        };
        const api = handle(drag(button, {
            constrain: constrainToCircle(origin, r, 'disk'),
            onChange: display,
            onSettled: () => {
                if (settings.returnCenter)
                    api.moveTo(origin);
            },
        }));
        status.value = 'X 0.00  Y 0.00';
    }
    else if (id === 'path') {
        area.classList.add('tool-map');
        const canvas = node('canvas', 'lines', area);
        const context = canvas.getContext('2d');
        const marker = target('marker', area, t('tools.marker'));
        const positions = [
            [0.12, 0.68],
            [0.31, 0.32],
            [0.48, 0.57],
            [0.65, 0.27],
            [0.85, 0.42],
        ];
        let points = [];
        const waypoints = positions.map((_, index) => settings.edit
            ? target('waypoint', area, \`\${t('tools.waypoint')} \${index + 1}\`)
            : node('span', 'waypoint', area));
        const locate = (el, p) => {
            el.style.left = \`\${p.x}px\`;
            el.style.top = \`\${p.y}px\`;
        };
        let position = origin;
        const plot = () => {
            const w = area.clientWidth, h = area.clientHeight;
            if (!w || !h || !context)
                return;
            const d = Math.min(devicePixelRatio, 2);
            canvas.width = w * d;
            canvas.height = h * d;
            context.setTransform(d, 0, 0, d, 0, 0);
            context.beginPath();
            for (const p of points)
                context.lineTo(p.x, p.y);
            if (settings.closed)
                context.closePath();
            context.lineJoin = 'round';
            context.strokeStyle = '#3352ef';
            context.lineWidth = 5;
            context.stroke();
            points.forEach((p, index) => {
                const el = waypoints[index];
                if (el)
                    locate(el, p);
            });
            position = constrainToPath(points, !!settings.closed)(position);
            locate(marker, position);
            status.value = \`X \${Math.round(position.x)}  Y \${Math.round(position.y)}\`;
        };
        let width = 0, height = 0;
        const inside = (p) => ({
            x: clamp(p.x, area.clientWidth - 22, 22),
            y: clamp(p.y, area.clientHeight - 22, 22),
        });
        const mapSize = () => {
            const w = area.clientWidth, h = area.clientHeight;
            if (!w || !h || (w === width && h === height))
                return;
            if (width && height) {
                const resize = (p) => inside({ x: (p.x * w) / width, y: (p.y * h) / height });
                points = points.map(resize);
                position = resize(position);
            }
            else {
                points = positions.map(([x, y]) => inside({ x: x * w, y: y * h }));
                const a = points[1], b = points[2];
                if (a && b)
                    position = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            }
            width = w;
            height = h;
            plot();
        };
        const size = new ResizeObserver(mapSize);
        size.observe(area);
        clean.push(() => size.disconnect());
        mapSize();
        for (const [index, el] of [marker, ...waypoints].entries()) {
            if (!(el instanceof HTMLButtonElement))
                continue;
            let base = origin;
            let input = origin;
            const place = (p) => {
                if (index === 0)
                    position = constrainToPath(points, !!settings.closed)(p);
                else
                    points[index - 1] = inside(p);
                plot();
                const current = points[index - 1] ?? position;
                const x = Math.round(current.x), y = Math.round(current.y);
                if (index)
                    status.value = \`\${t('tools.waypoint')} \${index} · X \${x}  Y \${y}\`;
                emit(index ? 'waypoint' : 'change', { index, x, y });
            };
            handle(drag(el, {
                mode: 'controlled',
                onDown: (e) => {
                    input = e.input;
                    base = points[index - 1] ?? position;
                },
                onDragMove: (e) => place({ x: base.x + e.input.x - input.x, y: base.y + e.input.y - input.y }),
                onCancel: () => place(base),
            }));
        }
    }
    else if (id === 'nested') {
        nested(area, status, settings, tools, handle);
    }
    else if (id === 'multi') {
        independent(area, status, settings, tools, handle, clean, abort.signal);
    }
    else {
        preview(area, status, settings, tools, handle, clean, abort.signal);
    }
    return dispose;
    function dispose() {
        abort.abort();
        for (const stop of clean.reverse())
            stop();
        scene.remove();
    }
}
function nested(area, status, settings, { t, emit }, handle) {
    const distance = Number(settings.distance);
    area.classList.add('tool-nested');
    const frame = node('div', 'device', area);
    const sheet = node('div', 'sheet', frame);
    sheet.setAttribute('role', 'group');
    sheet.setAttribute('aria-label', t('tools.panel'));
    sheet.setAttribute('aria-description', t('lab.keyboard'));
    sheet.style.top = \`\${22 + distance}px\`;
    const header = node('span', 'sheet-title', sheet, t('tools.panel'));
    node('i', 'bar', header);
    const viewport = node('span', 'scroll', sheet);
    const list = node('span', 'rows', viewport);
    for (let i = 1; i <= 12; i++)
        node('span', 'row', list, \`\${t('tools.content')} \${String(i).padStart(2, '0')}\`);
    let y = 0, offset = 0;
    function label() {
        status.value =
            t('tools.panel') +
                ' ' +
                Math.round(-y) +
                '  ·  ' +
                t('tools.content') +
                ' ' +
                Math.round(-offset);
    }
    const inner = handle(drag(list, {
        mode: 'controlled',
        axis: 'y',
        keyboard: false,
        handle: () => false,
        threshold: 0,
        bounds: () => ({
            left: 0,
            right: 0,
            top: Math.min(0, viewport.clientHeight - list.scrollHeight),
            bottom: 0,
        }),
        onChange: (e) => {
            offset = e.y;
            list.style.translate = \`0 \${offset}px\`;
            label();
            emit('content', { x: 0, y: offset });
        },
    }));
    handle(drag(sheet, {
        axis: 'y',
        bounds: { left: 0, right: 0, top: -distance, bottom: 0 },
        handoff: settings.handoff === 'off'
            ? false
            : {
                mode: settings.handoff === 'discrete' ? 'discrete' : 'continuous',
                axis: 'y',
                target: inner,
            },
        onChange: (e) => {
            y = e.y;
            label();
            emit('panel', { x: 0, y });
        },
    }));
    label();
}
function independent(area, status, settings, { t, emit }, handle, clean, signal) {
    const frame = node('div', 'pair', area);
    const controls = settings.secondPointer === 'takeover' ? node('div', 'transforms', area) : null;
    if (controls)
        area.after(controls);
    for (const label of ['A', 'B']) {
        const tile = target('card', frame, \`\${t('tools.object')} \${label}\`);
        tile.textContent = label;
        const ids = new Set();
        // A smaller preview can temporarily constrain both scale and translation.
        let requestedScale = 1, requestedPosition = origin, rotation = 0;
        let lastScale = 1, lastRotation = 0;
        function fit() {
            const paint = (scale) => {
                tile.style.transform = \`scale(\${scale}) rotate(\${rotation}deg)\`;
            };
            paint(requestedScale);
            const box = tile.getBoundingClientRect();
            const ratio = Math.min(frame.clientWidth / box.width, frame.clientHeight / box.height);
            const scale = ratio > 0 && ratio < 1 ? requestedScale * ratio : requestedScale;
            if (scale !== requestedScale)
                paint(scale);
            // CSS transforms change the visual bounds without resizing the layout box.
            controller.refresh();
            if (!controller.active)
                controller.moveTo(requestedPosition);
            return scale;
        }
        function transform(nextScale, degrees) {
            requestedScale = clamp(nextScale, 2, 0.55);
            rotation = degrees;
            const scale = fit();
            status.value = \`\${label}  \${t('tools.size')} \${scale.toFixed(2)}×  \${Math.round(rotation)}°\`;
            emit('transform', { component: label, scale, rotation });
        }
        const g = createGestures({
            recognizers: ['transform'],
            onGesture: (e) => {
                if (e.name !== 'transform')
                    return;
                if (e.phase === 'cancel')
                    transform(lastScale, lastRotation);
                else
                    transform(lastScale * e.scale, lastRotation + e.rotation);
            },
        });
        if (controls) {
            const row = node('div', 'actions', controls);
            node('strong', 'name', row, label);
            for (const [path, description, factor, turn] of [
                ['M5 12h14', \`\${t('tools.size')} ÷ 1.1\`, 1 / 1.1, 0],
                ['M5 12h14M12 5v14', \`\${t('tools.size')} × 1.1\`, 1.1, 0],
                ['M4 5v6h6M4 11a8 8 0 1 1 2 7', \`\${t('tools.angle')} -15°\`, 1, -15],
                ['M20 5v6h-6M20 11a8 8 0 1 0 -2 7', \`\${t('tools.angle')} +15°\`, 1, 15],
            ]) {
                const action = target('action', row, \`\${label} · \${description}\`);
                action.innerHTML = \`<svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="\${path}"/></svg>\`;
                action.title = description;
                action.addEventListener('click', () => transform(requestedScale * factor, rotation + turn), { signal });
            }
        }
        clean.push(() => g.destroy());
        const controller = handle(drag(tile, {
            bounds: 'parent',
            sensitivity: Number(settings.sensitivity),
            secondPointer: settings.secondPointer,
            onTakeover(contacts, position) {
                requestedPosition = position;
                lastScale = requestedScale;
                lastRotation = rotation;
                for (const input of contacts)
                    if (input.id !== undefined) {
                        ids.add(input.id);
                        g.input({ ...input, type: 'down', id: input.id });
                    }
            },
            onChange: (e) => {
                status.value = \`\${label}  X \${Math.round(e.x)}  Y \${Math.round(e.y)}\`;
                emit('change', { component: label, x: e.x, y: e.y });
            },
            onSettled: (e) => {
                if (e.changed)
                    requestedPosition = e.position;
            },
            onCancel: (e) => emit('cancel', { component: label, reason: e.reason ?? '' }),
        }));
        const observer = new ResizeObserver(fit);
        observer.observe(tile);
        observer.observe(frame);
        clean.push(() => observer.disconnect());
        for (const type of ['pointermove', 'pointerup', 'pointercancel'])
            window.addEventListener(type, (event) => {
                if (!ids.has(event.pointerId))
                    return;
                if (type === 'pointercancel') {
                    g.cancel('pointercancel');
                    ids.clear();
                    return;
                }
                g.input({
                    type: type === 'pointermove' ? 'move' : 'up',
                    id: event.pointerId,
                    x: event.clientX,
                    y: event.clientY,
                    pointerType: 'touch',
                    time: event.timeStamp,
                });
                if (type === 'pointerup')
                    ids.delete(event.pointerId);
            }, { signal, capture: true });
        window.addEventListener('blur', () => {
            g.cancel('blur');
            ids.clear();
        }, { signal });
    }
    status.value = t('demo.multi');
}
function preview(area, status, settings, { t, emit }, handle, clean, signal) {
    const layer = node('div', 'preview', area);
    const samples = node('div', 'swatches', layer);
    const source = node('div', 'sample', samples);
    const paired = Boolean(settings.compareKeys);
    const primary = paired ? 'A' : 'hue';
    const outputs = new Map();
    for (const key of paired ? ['A', 'B'] : [primary]) {
        const swatch = node('div', 'sample', samples);
        swatch.dataset.previewKey = key;
        swatch.setAttribute('aria-busy', 'false');
        outputs.set(key, swatch);
    }
    samples.classList.toggle('tool-paired', paired);
    const rail = node('div', 'rail', layer);
    const thumb = slider('thumb', rail, t('settings.hue'), 80, 360);
    function paint(node, key, n) {
        const prefix = paired && node.dataset.previewKey ? node.dataset.previewKey + ' · ' : '';
        node.textContent = \`\${prefix}\${t(key)} \${n}°\`;
        node.style.background = \`hsl(\${n} 88% 74%)\`;
    }
    paint(source, 'tools.source', 220);
    for (const output of outputs.values())
        paint(output, 'tools.result', 220);
    const detail = (key, value) => (paired ? { key, value } : { value });
    const tasks = createPreviewQueue((input, context) => new Promise((resolve) => {
        // A decoder may ignore supersession. Leaving the demo always stops its timers.
        const stop = settings.abortable === false ? signal : context.signal;
        const finish = () => {
            clearTimeout(timer);
            stop.removeEventListener('abort', finish);
            resolve(input);
        };
        // One revision per key. Compare A and B with the same cost for a given input.
        const inputNumber = Math.ceil(context.revision / outputs.size);
        const delay = Number(settings.latency) * (inputNumber % 2 === 0 ? 0.7 : 1);
        const timer = setTimeout(finish, delay);
        if (stop.aborted)
            finish();
        else
            stop.addEventListener('abort', finish, { once: true });
    }), {
        debounce: Number(settings.debounce),
        throttle: Number(settings.throttle),
        concurrency: Number(settings.concurrency),
        apply: (value, { key }) => {
            const output = outputs.get(key);
            if (output)
                paint(output, 'tools.result', value);
            emit('applied', detail(key, value));
        },
        discard: (value, { key }) => {
            if (!signal.aborted && area.isConnected)
                emit('discarded', detail(key, value));
        },
    });
    clean.push(() => tasks.destroy());
    status.value = t('tools.idle');
    // Store degrees in the controller, so resizing the rail never changes a request.
    function render(x) {
        const value = Math.round(220 + x);
        thumb.style.left = \`calc(\${50 + (50 * x) / 140}% - \${(thumb.offsetWidth * x) / 280}px)\`;
        thumb.setAttribute('aria-valuenow', String(value));
        thumb.setAttribute('aria-valuetext', \`\${value}°\`);
        return value;
    }
    render(0);
    let revision = 0;
    function updateStatus() {
        status.value = Array.from(outputs, ([key, element]) => {
            const state = element.getAttribute('aria-busy') === 'true' ? 'tools.pending' : 'tools.complete';
            return paired ? key + ' · ' + t(state) : t(state);
        }).join(' / ');
    }
    async function request(key, output, value, version) {
        output.setAttribute('aria-busy', 'true');
        // Keep the previous result legible. paint() replaces this layer with the new value.
        if (!output.querySelector('.tool-pending')) {
            const pending = node('span', 'pending', output);
            pending.classList.add('skeleton');
            pending.setAttribute('aria-hidden', 'true');
        }
        emit('request', detail(key, value));
        const result = await tasks.schedule(value, key);
        if (result.status !== 'applied' || revision !== version)
            return;
        // An older uncancellable renderer can still occupy a slot after this value is shown.
        await tasks.whenIdle(key);
        if (signal.aborted || revision !== version)
            return;
        output.setAttribute('aria-busy', 'false');
        updateStatus();
    }
    function finishPreview() {
        if (settings.flushOnRelease)
            void tasks.flush(primary);
    }
    const api = handle(drag(thumb, {
        axis: 'x',
        mode: 'controlled',
        bounds: { left: -140, top: 0, right: 140, bottom: 0 },
        mapInput: (input) => ({
            ...input,
            x: (input.x * 280) / Math.max(1, rail.clientWidth - thumb.offsetWidth),
        }),
        keyboard: { step: 1, accelerated: 10 },
        onChange: ({ x }) => {
            const value = render(x);
            paint(source, 'tools.source', value);
            revision++;
            for (const [key, output] of outputs)
                void request(key, output, value, revision);
            updateStatus();
        },
        onRelease: finishPreview,
    }));
    const manual = new Set();
    thumb.addEventListener('keyup', (event) => {
        if (manual.delete(event.key))
            finishPreview();
    }, { signal });
    thumb.addEventListener('blur', () => manual.clear(), { signal });
    thumb.addEventListener('keydown', (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey)
            return;
        if (event.key === 'Home' || event.key === 'End')
            api.moveTo({ x: event.key === 'Home' ? -140 : 140, y: 0 });
        else if (event.key === 'ArrowDown' || event.key === 'ArrowUp')
            api.moveBy({ x: (event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1), y: 0 });
        else
            return;
        manual.add(event.key);
        event.preventDefault();
    }, { capture: true, signal });
}
`,labels:{}};export{e as default};
var e={install:{language:`sh`,source:`npm install better-drag@{version}`},web:{language:`ts`,source:`import { drag } from 'better-drag'

const tile = document.createElement('button')
tile.textContent = 'Move'
document.body.append(tile)
const control = drag(tile)
tile.ondblclick = () => control.reset()`},script:{language:`html`,source:`<button id="tile">Move</button>
<script src="https://unpkg.com/better-drag@{version}/dist/better-drag.min.js"><\/script>
<script>
  const tile = document.getElementById('tile')
  if (tile) BetterDrag.drag(tile)
<\/script>`},react:{language:`tsx`,source:`import { useDrag } from 'better-drag/react'

export function Tile() {
  const tile = useDrag<HTMLButtonElement>({ axis: 'x' })
  return (
    <>
      <button ref={tile.ref}>Move</button>
      <button onClick={() => tile.current?.reset()}>Reset</button>
    </>
  )
}`},reactDiv:{language:`tsx`,source:`import { Draggable } from 'better-drag/react'

export function GridItem() {
  return (
    <Draggable options={{ snap: 16 }}>
      <span>16 px</span>
    </Draggable>
  )
}`},native:{language:`tsx`,source:`import { NativeDragView } from 'better-drag/react-native'

export function Handle() {
  return (
    <NativeDragView
      accessibilityLabel="Position"
      options={{ axis: 'x', snap: 12, accessibilityStep: 12 }}
      style={{ width: 48, height: 48, backgroundColor: '#4872ed' }}
    />
  )
}`},nativeGesture:{language:`tsx`,source:`import { NativeGestureView } from 'better-drag/react-native'

export function Surface() {
  return (
    <NativeGestureView
      style={{ height: 240, backgroundColor: '#dde6fa' }}
      options={{
        recognizers: ['pinch', 'rotate'],
        onGesture: e => console.log(e.scale, e.rotation)
      }}
    />
  )
}`},nativeTransform:{language:`tsx`,source:`import { NativeDragView } from 'better-drag/react-native'

export function Tile() {
  return (
    <NativeDragView
      accessibilityLabel="Position"
      style={{ width: 180, height: 180, backgroundColor: '#4872ed' }}
      options={{
        secondPointer: 'transform',
        onTransform: e => console.log(e.phase, e.center, e.scale, e.rotation)
      }}
    />
  )
}`},axes:{language:`ts`,source:`import { drag } from 'better-drag'

export function bindAxis(tile: HTMLElement) {
  return drag(tile, {
    axis: 'dynamic',
    switchThreshold: 12,
    threshold: { mouse: 4, touch: 8 }
  })
}`},motion:{language:`ts`,source:`import { drag, motionPresets } from 'better-drag'

export function bindMotion(tile: HTMLElement) {
  return drag(tile, {
    ...motionPresets.glide,
    bounds: 'parent',
    bounce: { elasticity: 0.25, restitution: 0.4 },
    snap: { grid: 24, threshold: 10 }
  })
}`},control:{language:`ts`,source:`import { drag } from 'better-drag'

export function bindPosition(tile: HTMLElement) {
  return drag(tile, {
    mode: 'controlled',
    onChange({ x, y }) {
      tile.style.translate = \`\${x}px \${y}px\`
    }
  })
}`},commit:{language:`ts`,source:`import { drag, type Point } from 'better-drag'

export function track(tile: HTMLElement, save: (p: Point) => void) {
  return drag(tile, {
    inertia: true,
    cancelBehavior: 'restore',
    onSettled(e) {
      if (e.commit) save(e.position)
    }
  })
}`},chain:{language:`ts`,source:`import { drag } from 'better-drag'

export function connect(panel: HTMLElement, list: HTMLElement) {
  const inner = drag(list, { axis: 'y', handle: () => false, keyboard: false })
  const outer = drag(panel, {
    axis: 'y',
    bounds: { left: 0, right: 0, top: -160, bottom: 0 },
    handoff: { target: inner, axis: 'y', mode: 'continuous' }
  })
  return () => {
    outer.destroy()
    inner.destroy()
  }
}`},takeover:{language:`ts`,source:`import { drag, type DragInput, type Point } from 'better-drag'

type Takeover = (pair: readonly [DragInput, DragInput], at: Point) => void

export function bindPhoto(photo: HTMLElement, begin: Takeover) {
  return drag(photo, { secondPointer: 'takeover', onTakeover: begin })
}`},gestures:{language:`ts`,source:`import { gestures } from 'better-drag/gestures'

export function watch(surface: HTMLElement) {
  return gestures(surface, {
    local: true,
    recognizers: ['pinch', 'rotate'],
    onGesture(e) {
      console.log(e.name, e.phase, e.scale, e.rotation)
    }
  })
}`},rules:{language:`ts`,source:`import { gestures } from 'better-drag/gestures'

export function choose(surface: HTMLElement) {
  return gestures(surface, {
    mode: 'race',
    recognizers: [
      { name: 'longPress', delay: 450, threshold: 8 },
      { name: 'pan', threshold: 8 }
    ],
    onGesture: e => console.log(e.name, e.phase)
  })
}`},sort:{language:`ts`,source:`import { sortable } from 'better-drag/dnd'

export function board(a: HTMLElement, b: HTMLElement) {
  const lists = [a, b].map(list => sortable(list, {
    group: 'tasks',
    touchHandle: '.grip',
    onEnd: e => console.log(e.to, e.index)
  }))
  return () => lists.forEach(list => list.destroy())
}`},drop:{language:`ts`,source:`import { draggable, dropZone } from 'better-drag/dnd'

export function link(card: HTMLElement, tray: HTMLElement) {
  const source = draggable(card)
  const target = dropZone(tray, {
    accept: e => e.item.dataset.locked !== 'true',
    onDrop: e => tray.append(e.item)
  })
  return () => {
    source.destroy()
    target.destroy()
  }
}`},plugin:{language:`ts`,source:`import { drag } from 'better-drag'

export function logReleases(tile: HTMLElement) {
  const control = drag(tile)
  const remove = control.use({
    name: 'release-log',
    install: c => c.on('release', e => console.log(e.velocity))
  })
  return { control, remove }
}`},queue:{language:`ts`,source:`import { drag } from 'better-drag'
import { createPreviewQueue } from 'better-drag/async'

export function previews(outputs: ReadonlyMap<string, HTMLElement>) {
  const queue = createPreviewQueue(
    async (url: string, { signal }) => {
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error(String(response.status))
      return response.text()
    },
    {
      debounce: 60,
      concurrency: 2,
      apply(text, { key }) {
        const output = outputs.get(key)
        if (output) output.textContent = text
      }
    }
  )
  function bind(thumb: HTMLElement, key: string, urlAt: (x: number) => string) {
    return drag(thumb, {
      axis: 'x',
      onChange: ({ x }) => void queue.schedule(urlAt(x), key),
      onRelease: () => void queue.flush(key),
      onCancel: ({ reason }) => {
        if (reason === 'destroyed' || reason === 'detached') queue.cancel(key)
        else void queue.flush(key)
      }
    })
  }
  return { bind, queue }
}`},inspect:{language:`ts`,source:`import { drag } from 'better-drag'
import { createDevTools, replay } from 'better-drag/devtools'

export function record(tile: HTMLElement) {
  const tools = createDevTools()
  const control = drag(tile, { plugins: [tools.plugin('tile')] })
  tools.record()
  return () => {
    const trace = tools.stop()
    control.destroy()
    tools.destroy()
    return replay(trace, {}, 'tile')
  }
}`}};export{e as t};
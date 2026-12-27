var e={ts:`import {
  type DraggableOptions,
  type DragInfo,
  type DropInfo,
  draggable,
  dropZone,
  fileDrop,
  type SortableOptions,
  sortable,
  transfer,
} from 'better-drag/dnd'

let groupId = 0
type Value = number | boolean | string
type DemoTools = {
  reducedMotion?: boolean
  t: (key: string) => string
  emit: (type: string, data: Record<string, Value>) => void
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, text?: string) {
  const element = document.createElement(tag)
  element.className = \`bd-sort-\${name}\`
  if (text) element.textContent = text
  return element
}

function dragHandle(name: 'board-grip' | 'grip') {
  const handle = node('span', name)
  handle.innerHTML = \`<svg aria-hidden="true" width=".75em" height="1em" viewBox="0 0 15 20" fill="currentColor">
    <circle cx="4" cy="3" r="1.8"/><circle cx="11" cy="3" r="1.8"/>
    <circle cx="4" cy="10" r="1.8"/><circle cx="11" cy="10" r="1.8"/>
    <circle cx="4" cy="17" r="1.8"/><circle cx="11" cy="17" r="1.8"/>
  </svg>\`
  return handle
}

function art(index: number) {
  const print = node('span', 'art')
  print.dataset.print = String(index % 6)
  print.setAttribute('aria-hidden', 'true')
  print.append(node('i', 'shape'))
  return print
}

function number(value: number, width = 2) {
  return String(value).padStart(width, '0')
}

export function mount(
  root: HTMLElement,
  id: string,
  options: Record<string, Value>,
  tools: DemoTools,
): () => void {
  const t = (key: string) => tools.t(\`sort.\${key}\`)
  const name = (i: number) => t(\`art\${i % 6}\`)
  const range = (field: string, fallback: number, min: number, max: number) => {
    const value = Number(options[field])
    return Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback
  }
  const controller = new AbortController()
  const events = { signal: controller.signal }
  const bindings: { destroy: () => void }[] = []
  const host = node('div', 'frame')
  host.classList.add('bd-sort')
  const stage = node('div', id)
  stage.dataset.demo = id
  const foot = node('div', 'foot')
  const status = node('span', 'status')
  status.setAttribute('role', 'status')
  const hint =
    id === 'board' && options.multiple === false
      ? 'single'
      : id === 'drop' && options.allow === false
        ? 'locked'
        : id
  const instruction = node('span', 'help')
  if (id === 'tree')
    instruction.append(node('span', 'touch', t('treeTouch')), node('span', 'keyboard', t('tree')))
  else instruction.textContent = t(hint)
  if (id === 'board') instruction.append(node('span', 'keyboard', \` \${t('columns')}\`))
  foot.append(status, instruction)
  const keys = id === 'drop' ? t('keys').replace('↑ ↓', 'Ctrl + ← / →') : t('keys')
  if (id !== 'files') foot.append(node('kbd', 'keys', keys))
  function describe(el: HTMLElement, role = 'button') {
    el.setAttribute('role', role)
    el.setAttribute('aria-description', \`\${t(hint)} \${id === 'board' ? t('columns') : ''} \${keys}\`)
  }
  host.append(stage, foot)
  root.replaceChildren(host)
  const announce = (text: string) => {
    if (status.textContent !== text) status.textContent = text
  }
  let active = true
  let afterDrop = () => {}
  let current: DragInfo | undefined
  const reduce = () => tools.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
  const cards = () =>
    stage.querySelectorAll<HTMLElement>(
      '.bd-sort-card, .bd-sort-tile, .bd-sort-branch, .bd-sort-row, .bd-sort-stamp',
    )
  const positions = new Map<HTMLElement, DOMRect>()
  let ghost: HTMLElement | undefined
  let origin: DOMRect
  let mark: HTMLElement | undefined
  const lists: HTMLElement[] = []
  const indent = range('indent', 24, 12, 32)
  function destination(drop: DropInfo) {
    return (
      drop.index -
      (drop.from === drop.to && !drop.copy ? drop.indices.filter((i) => i < drop.index).length : 0)
    )
  }
  function metrics(list: HTMLElement, item: HTMLElement) {
    const style = getComputedStyle(list)
    const pad = Number.parseFloat(style.paddingTop)
    const height = item.offsetHeight
    return { pad, height, pitch: height + (Number.parseFloat(style.rowGap) || 0) }
  }
  // Layout offsets ignore transforms. Neither scrolling nor a moving neighbour changes the slot boundaries.
  function vertical(list: HTMLElement, count?: number) {
    lists.push(list)
    return ({ y }: { y: number }) => {
      if (!current) return 0
      const { pad, pitch } = metrics(list, current.item)
      const distance = y - list.getBoundingClientRect().top - list.clientTop + list.scrollTop - pad
      const length = count ?? list.childElementCount
      if (current.from !== list || current.copy)
        return Math.max(0, Math.min(length, Math.round(distance / pitch)))
      const index = Math.max(0, Math.min(length - 1, Math.floor(distance / pitch)))
      const start = current.indices[0] ?? 0
      if (id === 'tree' && current.indices.includes(index)) return start
      return index + Number(index > start)
    }
  }
  let previewOrder = (drag: DragInfo, drop: DropInfo | null) => {
    for (const list of lists) {
      const { pad, height, pitch } = metrics(list, drag.item)
      const removing = drop && drag.from === list && !drag.copy
      const inserting = drop?.to === list
      const rows = list.querySelectorAll<HTMLElement>(
        '.bd-sort-card, .bd-sort-branch, .bd-sort-row',
      )
      if (drag.input !== 'keyboard')
        rows.forEach((row, i) => {
          const index = Number(row.dataset.index ?? i)
          const removed = removing ? drag.indices.filter((n) => n < index).length : 0
          const added = inserting && index >= drop.index ? drag.items.length : 0
          row.style.translate =
            removing && drag.items.includes(row) ? '' : \`0 \${(added - removed) * pitch}px\`
        })
      if (inserting) {
        const inset = Math.min(drop.depth * indent, list.clientWidth * 0.48)
        slot(
          list,
          pad + inset,
          pad + destination(drop) * pitch,
          list.clientWidth - 2 * pad - inset,
          height + (drag.items.length - 1) * pitch,
        )
      }
    }
  }

  function slot(list: HTMLElement, left: number, top: number, width: number, height: number) {
    mark = list
    list.setAttribute('data-slot', '')
    list.style.setProperty('--slot-x', \`\${left}px\`)
    list.style.setProperty('--slot-y', \`\${top}px\`)
    list.style.setProperty('--slot-w', \`\${width}px\`)
    list.style.setProperty('--slot-h', \`\${height}px\`)
  }
  function capture() {
    positions.clear()
    if (reduce()) return
    for (const card of cards()) positions.set(card, card.getBoundingClientRect())
  }
  function settle(drag: DragInfo | DropInfo) {
    const drop = 'to' in drag ? drag : undefined
    current = undefined
    mark?.removeAttribute('data-slot')
    stage.removeAttribute('data-sliding')
    stage.removeAttribute('data-keyboard')
    for (const el of stage.querySelectorAll('[data-over]')) el.removeAttribute('data-over')
    for (const card of cards()) {
      card.style.removeProperty('translate')
      card.classList.remove('bd-sort-moving')
    }
    if (drop) afterDrop()
    if (active && ghost && !reduce()) {
      const target = drop?.copy
        ? drop.to.children[drop.index + drag.items.indexOf(drag.item)]
        : drag.item
      if (target instanceof HTMLElement) {
        origin.x += drag.point.x - drag.start.x
        origin.y += drag.point.y - drag.start.y
        positions.set(target, origin)
      }
    }
    ghost = undefined
    if (active && !reduce()) {
      // Resume from the visible positions, including an interrupted neighbour transition.
      for (const [card, before] of positions) {
        if (!card.isConnected) continue
        const rect = card.getBoundingClientRect()
        const x = before.x - rect.x,
          y = before.y - rect.y
        if (id === 'virtual' && Math.abs(y) > stage.clientHeight) continue
        if (x || y)
          card.animate([{ translate: \`\${x}px \${y}px\` }, { translate: '0 0' }], {
            duration: 190,
            easing: 'cubic-bezier(.2,.8,.2,1)',
          })
      }
    }
    positions.clear()
  }
  const shared: DraggableOptions = {
    preview: ({ item, items }) => {
      ghost = node('div', 'overlay')
      ghost.classList.add('bd-sort')
      const frame = node('div', 'ghost')
      frame.style.width = \`\${host.clientWidth}px\`
      ghost.append(frame)
      const sample = item.cloneNode(true) as HTMLElement
      sample.style.removeProperty('top')
      sample.style.removeProperty('--inset')
      sample.style.width = \`\${item.offsetWidth}px\`
      sample.style.height = \`\${item.offsetHeight}px\`
      frame.toggleAttribute('data-grip', !!item.closest('[data-grip]'))
      frame.append(sample)
      if (items.length > 1) ghost.append(node('span', 'badge', String(items.length)))
      return ghost
    },
    onStart: (drag) => {
      const { item, items, copy, input } = drag
      for (const animation of stage.getAnimations({ subtree: true })) animation.cancel()
      current = drag
      origin = item.getBoundingClientRect()
      if (ghost) {
        // Container queries and the modal top layer must match the original card.
        if (host.closest('dialog')) root.append(ghost)
        if (id === 'drop') {
          // The stamp is rotated, so its bounding box includes extra space around the artwork.
          ghost.style.translate = \`\${(origin.width - item.offsetWidth) / 2}px \${(origin.height - item.offsetHeight) / 2}px\`
        }
      }
      stage.toggleAttribute('data-keyboard', input === 'keyboard')
      if (input !== 'keyboard' && !reduce()) stage.setAttribute('data-sliding', '')
      if (!copy && input !== 'keyboard')
        for (const row of items) row.classList.add('bd-sort-moving')
      tools.emit('start', { input, count: items.length })
    },
    onMove: (drag, proposal) => {
      const target = proposal?.to
      for (const el of stage.querySelectorAll<HTMLElement>('[data-zone]'))
        el.toggleAttribute('data-over', el === target)
      mark?.removeAttribute('data-slot')
      if (proposal) {
        const index = destination(proposal)
        announce(\`\${target?.dataset.zone ?? ''} → \${number(index + 1)}\`)
      } else announce(t('blocked'))
      previewOrder(drag, proposal)
    },
    onEnd: (drop) => {
      settle(drop)
      const { index, depth, copy, indices } = drop
      announce(t(copy ? 'copied' : 'placed'))
      tools.emit('drop', { index, depth, copy, count: indices.length })
    },
    onCancel: (drag) => {
      if (active) capture()
      settle(drag)
      if (!active) return
      announce(t(drag.reason === 'rejected' ? 'blocked' : 'cancelled'))
      tools.emit('cancel', { reason: drag.reason })
    },
  }
  const sort: SortableOptions = { ...shared, placeholder: false, onDrop: capture }
  if (id === 'board') {
    const scrollTip = node('span', 'scroll-tip', \`\${t('scroll')} \`)
    scrollTip.hidden = true
    instruction.prepend(scrollTip)
    const multiple = options.multiple !== false
    const capacity = range('capacity', 4, 1, 6)
    const group = \`prints-\${++groupId}\`
    const columnUpdates: (() => void)[] = []
    const amount = Math.min(2, capacity - 1)
    const resize = new ResizeObserver(() => {
      for (const update of columnUpdates) update()
    })
    bindings.push({ destroy: () => resize.disconnect() })
    for (const side of [0, 1]) {
      const column = node('div', 'column')
      const title = t(side ? 'edition' : 'library')
      const head = node('div', 'heading', title)
      const count = node('span', 'count')
      head.append(count)
      const list = node('div', 'list')
      list.dataset.zone = title
      list.setAttribute('role', 'group')
      list.setAttribute('aria-label', title)
      for (let i = side ? 4 : 0; i < (side ? 4 + amount : 4); i++) {
        const row = node('div', 'card')
        // Keep focus while the two sortable bindings exchange ownership of this row.
        row.tabIndex = 0
        describe(row, multiple ? 'group' : 'button')
        row.setAttribute('aria-label', name(i))
        const grip = dragHandle('board-grip')
        grip.setAttribute('aria-hidden', 'true')
        row.append(grip, art(i), node('span', 'title', name(i)))
        if (multiple) {
          const box = node('input', 'check')
          box.type = 'checkbox'
          box.setAttribute('aria-label', name(i))
          row.append(box)
        } else row.append(node('span', 'serial', number(i + 1)))
        list.append(row)
      }
      column.append(head, list)
      stage.append(column)
      const binding = sortable(list, {
        ...sort,
        insert: vertical(list),
        group,
        copy: options.copy === true,
        selected: (item) => Boolean(item.querySelector('input:checked')),
        accept: ({ from, to, items, copy }) =>
          !side || (from === to && !copy) || to.childElementCount + items.length <= capacity,
      })
      bindings.push(binding)
      columnUpdates.push(() => {
        count.textContent = number(list.childElementCount) + (side ? \` / \${number(capacity)}\` : '')
        // Leave the card body available for native scrolling as soon as the column fills.
        // Animated overflow is temporary. Measure the settled layout of the last card.
        const last = list.lastElementChild
        const grip =
          options.gripOnly === true ||
          (last instanceof HTMLElement &&
            last.offsetTop +
              last.offsetHeight +
              Number.parseFloat(getComputedStyle(list).paddingBottom) >
              list.clientHeight)
        if (grip === list.hasAttribute('data-grip')) return
        list.toggleAttribute('data-grip', grip)
        scrollTip.hidden = !stage.querySelector('[data-grip]')
        binding.update({ touchHandle: grip ? '.bd-sort-board-grip' : null })
      })
      resize.observe(list)
    }
    stage.addEventListener(
      'change',
      () => {
        const count = stage.querySelectorAll('input:checked').length
        announce(\`\${t('selected')} \${number(count)}\`)
        tools.emit('selection', { count })
      },
      events,
    )
    afterDrop = () => {
      for (const update of columnUpdates) update()
      for (const input of stage.querySelectorAll<HTMLInputElement>('input')) input.checked = false
    }
    afterDrop()
  }

  if (id === 'grid') {
    const columns = range('columns', 3, 2, 4)
    stage.style.gridTemplateColumns = \`repeat(\${columns}, minmax(0, 1fr))\`
    stage.style.gridAutoRows =
      columns === 2 ? 'var(--sort-short-row, 108px)' : 'var(--sort-tall-row, 157px)'
    for (let i = 0; i < (columns === 4 ? 8 : 6); i++) {
      const tile = node('div', 'tile')
      describe(tile)
      tile.append(art(i), node('span', 'number', number(i + 1)))
      tile.setAttribute('aria-label', \`\${number(i + 1)} \${name(i)}\`)
      stage.append(tile)
    }
    // The hit areas stay put as the pictures slide past one another.
    previewOrder = ({ item, indices, input }, drop) => {
      const tiles = Array.from(cards())
      const order = drop ? transfer(tiles, indices, tiles, drop.index).target : tiles
      for (const tile of tiles) {
        const next = tiles[order.indexOf(tile)] ?? tile
        if (tile === item)
          slot(stage, next.offsetLeft, next.offsetTop, next.offsetWidth, next.offsetHeight)
        else if (input !== 'keyboard')
          tile.style.translate = \`\${next.offsetLeft - tile.offsetLeft}px \${next.offsetTop - tile.offsetTop}px\`
      }
    }
    bindings.push(
      sortable(stage, {
        ...sort,
        layout: 'grid',
        threshold: range('threshold', 4, 0, 24),
        insert({ x, y }) {
          const tiles = Array.from(cards())
          const rect = stage.getBoundingClientRect()
          const column = Math.min(columns - 1, Math.floor(((x - rect.left) * columns) / rect.width))
          const row = Math.floor(((y - rect.top) * (tiles.length / columns)) / rect.height)
          const index = Math.min(tiles.length - 1, row * columns + column)
          return index + Number(!!current && index > tiles.indexOf(current.item))
        },
      }),
    )
  }
  if (id === 'tree') {
    for (let i = 0; i < 6; i++) {
      const row = node('div', 'branch')
      describe(row)
      row.dataset.depth = String(i % 3 ? 1 : 0)
      row.append(
        node('span', 'fork'),
        art(i),
        node('span', 'title', name(i)),
        node('span', 'serial', number(i + 1)),
      )
      stage.append(row)
    }
    afterDrop = () => {
      for (const row of stage.querySelectorAll<HTMLElement>('.bd-sort-branch')) {
        const depth = Number(row.dataset.depth)
        row.style.setProperty('--inset', \`\${depth * indent}px\`)
        row.setAttribute('aria-description', \`\${t('level')} \${depth + 1} · \${t(hint)} \${keys}\`)
      }
    }
    afterDrop()
    bindings.push(sortable(stage, { ...sort, layout: 'tree', indent, insert: vertical(stage) }))
  }

  if (id === 'virtual') {
    const count = range('count', 1000, 100, 10000)
    const size = 48
    let records = Array.from({ length: count }, (_, i) => i + 1)
    const header = node('div', 'heading', t('library'))
    const counter = node('span', 'count')
    header.append(counter)
    const viewport = node('div', 'window')
    const spacer = node('div', 'spacer')
    spacer.style.height = \`\${count * size}px\`
    viewport.append(spacer)
    stage.append(header, viewport)
    function render() {
      const start = Math.max(0, Math.min(count - 1, Math.floor(viewport.scrollTop / size)))
      const end = Math.min(count, start + Math.ceil((viewport.clientHeight || 288) / size))
      counter.textContent = \`\${start + 1}–\${end} / \${count}\`
      const rows = new Map<number, HTMLElement>()
      for (const row of viewport.querySelectorAll<HTMLElement>('.bd-sort-row'))
        rows.set(Number(row.dataset.code), row)
      for (let i = Math.max(0, start - 1); i < Math.min(end + 2, count); i++) {
        const code = records[i] ?? 0
        const row = rows.get(code) ?? node('div', 'row')
        rows.delete(code)
        if (!row.parentElement) {
          row.dataset.code = String(code)
          const handle = dragHandle('grip')
          describe(handle)
          handle.setAttribute('aria-label', \`\${name(code - 1)} \${number(code, 4)}\`)
          row.append(
            node('span', 'serial'),
            art(code - 1),
            node('span', 'title', name(code - 1)),
            node('span', 'serial', \`#\${number(code, 4)}\`),
            handle,
          )
          viewport.append(row)
        }
        row.dataset.index = String(i)
        row.style.top = \`\${i * size}px\`
        const label = row.firstElementChild
        if (label) label.textContent = number(i + 1, 4)
      }
      for (const row of rows.values()) if (row !== current?.item) row.remove()
    }
    render()
    viewport.addEventListener('scroll', render, events)
    afterDrop = render
    bindings.push(
      sortable(viewport, {
        ...sort,
        items: '.bd-sort-row',
        handle: '.bd-sort-grip',
        virtual: { count, size },
        insert: vertical(viewport, count),
        autoScroll: { speed: range('speed', 720, 0, 1500) },
        onDrop: ({ indices, index }) => {
          capture()
          records = transfer(records, indices, records, index).target
        },
        onCancel: (event) => {
          sort.onCancel?.(event)
          render()
        },
      }),
    )
  }
  if (id === 'drop') {
    const group = \`stamp-\${++groupId}\`
    const home = node('div', 'home')
    home.dataset.zone = t('tray')
    const stamp = node('div', 'stamp')
    describe(stamp)
    stamp.append(art(2), node('strong', 'title', name(2)))
    home.append(stamp)
    const targets = node('div', 'targets')
    stage.append(home, targets)
    bindings.push(draggable(stamp, { ...shared, group, threshold: range('threshold', 4, 0, 24) }))
    for (const allowed of [options.allow !== false, false]) {
      const zone = node('div', 'target')
      zone.dataset.zone = t(allowed ? 'open' : 'closed')
      zone.dataset.allowed = String(allowed)
      const label = node('span', 'target-label', zone.dataset.zone)
      const mark = node('span', 'target-mark')
      mark.setAttribute('aria-hidden', 'true')
      label.prepend(mark)
      zone.append(label)
      targets.append(zone)
      bindings.push(
        dropZone(zone, { group, accept: () => allowed, onDrop: ({ item }) => zone.append(item) }),
      )
    }
    bindings.push(dropZone(home, { group, onDrop: ({ item }) => home.append(item) }))
  }
  if (id === 'files') {
    const zone = node('div', 'inbox')
    const file = node('input', 'picker')
    file.type = 'file'
    file.multiple = options.multiple !== false
    if (options.imagesOnly === true) file.accept = 'image/*'
    file.hidden = true
    const button = node('button', 'choose', t('choose'))
    button.type = 'button'
    button.addEventListener('click', () => file.click(), events)
    const summary = node('div', 'summary', t('local'))
    summary.setAttribute('role', 'status')
    zone.append(art(0), node('strong', 'prompt', t('dragFiles')), button, summary, file)
    stage.append(zone)
    function accept(files: File[]) {
      const matching = files.filter((item) => !file.accept || item.type.startsWith('image/'))
      const accepted = file.multiple ? matching.length : Math.min(1, matching.length)
      const rejected = files.length - accepted
      summary.textContent = \`\${t('accepted')} \${accepted} · \${t('rejected')} \${rejected}\`

      tools.emit('files', { accepted, rejected })
    }
    file.addEventListener(
      'change',
      () => {
        accept(Array.from(file.files ?? []))
        file.value = ''
      },
      events,
    )
    bindings.push(
      fileDrop(zone, {
        onActive: (over) => zone.toggleAttribute('data-over', over),
        onFiles: accept,
      }),
    )
  }

  return () => {
    active = false
    controller.abort()
    for (const control of bindings) control.destroy()
    host.remove()
  }
}
`,js:`import { draggable, dropZone, fileDrop, sortable, transfer, } from 'better-drag/dnd';
let groupId = 0;
function node(tag, name, text) {
    const element = document.createElement(tag);
    element.className = \`bd-sort-\${name}\`;
    if (text)
        element.textContent = text;
    return element;
}
function dragHandle(name) {
    const handle = node('span', name);
    handle.innerHTML = \`<svg aria-hidden="true" width=".75em" height="1em" viewBox="0 0 15 20" fill="currentColor">
    <circle cx="4" cy="3" r="1.8"/><circle cx="11" cy="3" r="1.8"/>
    <circle cx="4" cy="10" r="1.8"/><circle cx="11" cy="10" r="1.8"/>
    <circle cx="4" cy="17" r="1.8"/><circle cx="11" cy="17" r="1.8"/>
  </svg>\`;
    return handle;
}
function art(index) {
    const print = node('span', 'art');
    print.dataset.print = String(index % 6);
    print.setAttribute('aria-hidden', 'true');
    print.append(node('i', 'shape'));
    return print;
}
function number(value, width = 2) {
    return String(value).padStart(width, '0');
}
export function mount(root, id, options, tools) {
    const t = (key) => tools.t(\`sort.\${key}\`);
    const name = (i) => t(\`art\${i % 6}\`);
    const range = (field, fallback, min, max) => {
        const value = Number(options[field]);
        return Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
    };
    const controller = new AbortController();
    const events = { signal: controller.signal };
    const bindings = [];
    const host = node('div', 'frame');
    host.classList.add('bd-sort');
    const stage = node('div', id);
    stage.dataset.demo = id;
    const foot = node('div', 'foot');
    const status = node('span', 'status');
    status.setAttribute('role', 'status');
    const hint = id === 'board' && options.multiple === false
        ? 'single'
        : id === 'drop' && options.allow === false
            ? 'locked'
            : id;
    const instruction = node('span', 'help');
    if (id === 'tree')
        instruction.append(node('span', 'touch', t('treeTouch')), node('span', 'keyboard', t('tree')));
    else
        instruction.textContent = t(hint);
    if (id === 'board')
        instruction.append(node('span', 'keyboard', \` \${t('columns')}\`));
    foot.append(status, instruction);
    const keys = id === 'drop' ? t('keys').replace('↑ ↓', 'Ctrl + ← / →') : t('keys');
    if (id !== 'files')
        foot.append(node('kbd', 'keys', keys));
    function describe(el, role = 'button') {
        el.setAttribute('role', role);
        el.setAttribute('aria-description', \`\${t(hint)} \${id === 'board' ? t('columns') : ''} \${keys}\`);
    }
    host.append(stage, foot);
    root.replaceChildren(host);
    const announce = (text) => {
        if (status.textContent !== text)
            status.textContent = text;
    };
    let active = true;
    let afterDrop = () => { };
    let current;
    const reduce = () => tools.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cards = () => stage.querySelectorAll('.bd-sort-card, .bd-sort-tile, .bd-sort-branch, .bd-sort-row, .bd-sort-stamp');
    const positions = new Map();
    let ghost;
    let origin;
    let mark;
    const lists = [];
    const indent = range('indent', 24, 12, 32);
    function destination(drop) {
        return (drop.index -
            (drop.from === drop.to && !drop.copy ? drop.indices.filter((i) => i < drop.index).length : 0));
    }
    function metrics(list, item) {
        const style = getComputedStyle(list);
        const pad = Number.parseFloat(style.paddingTop);
        const height = item.offsetHeight;
        return { pad, height, pitch: height + (Number.parseFloat(style.rowGap) || 0) };
    }
    // Layout offsets ignore transforms. Neither scrolling nor a moving neighbour changes the slot boundaries.
    function vertical(list, count) {
        lists.push(list);
        return ({ y }) => {
            if (!current)
                return 0;
            const { pad, pitch } = metrics(list, current.item);
            const distance = y - list.getBoundingClientRect().top - list.clientTop + list.scrollTop - pad;
            const length = count ?? list.childElementCount;
            if (current.from !== list || current.copy)
                return Math.max(0, Math.min(length, Math.round(distance / pitch)));
            const index = Math.max(0, Math.min(length - 1, Math.floor(distance / pitch)));
            const start = current.indices[0] ?? 0;
            if (id === 'tree' && current.indices.includes(index))
                return start;
            return index + Number(index > start);
        };
    }
    let previewOrder = (drag, drop) => {
        for (const list of lists) {
            const { pad, height, pitch } = metrics(list, drag.item);
            const removing = drop && drag.from === list && !drag.copy;
            const inserting = drop?.to === list;
            const rows = list.querySelectorAll('.bd-sort-card, .bd-sort-branch, .bd-sort-row');
            if (drag.input !== 'keyboard')
                rows.forEach((row, i) => {
                    const index = Number(row.dataset.index ?? i);
                    const removed = removing ? drag.indices.filter((n) => n < index).length : 0;
                    const added = inserting && index >= drop.index ? drag.items.length : 0;
                    row.style.translate =
                        removing && drag.items.includes(row) ? '' : \`0 \${(added - removed) * pitch}px\`;
                });
            if (inserting) {
                const inset = Math.min(drop.depth * indent, list.clientWidth * 0.48);
                slot(list, pad + inset, pad + destination(drop) * pitch, list.clientWidth - 2 * pad - inset, height + (drag.items.length - 1) * pitch);
            }
        }
    };
    function slot(list, left, top, width, height) {
        mark = list;
        list.setAttribute('data-slot', '');
        list.style.setProperty('--slot-x', \`\${left}px\`);
        list.style.setProperty('--slot-y', \`\${top}px\`);
        list.style.setProperty('--slot-w', \`\${width}px\`);
        list.style.setProperty('--slot-h', \`\${height}px\`);
    }
    function capture() {
        positions.clear();
        if (reduce())
            return;
        for (const card of cards())
            positions.set(card, card.getBoundingClientRect());
    }
    function settle(drag) {
        const drop = 'to' in drag ? drag : undefined;
        current = undefined;
        mark?.removeAttribute('data-slot');
        stage.removeAttribute('data-sliding');
        stage.removeAttribute('data-keyboard');
        for (const el of stage.querySelectorAll('[data-over]'))
            el.removeAttribute('data-over');
        for (const card of cards()) {
            card.style.removeProperty('translate');
            card.classList.remove('bd-sort-moving');
        }
        if (drop)
            afterDrop();
        if (active && ghost && !reduce()) {
            const target = drop?.copy
                ? drop.to.children[drop.index + drag.items.indexOf(drag.item)]
                : drag.item;
            if (target instanceof HTMLElement) {
                origin.x += drag.point.x - drag.start.x;
                origin.y += drag.point.y - drag.start.y;
                positions.set(target, origin);
            }
        }
        ghost = undefined;
        if (active && !reduce()) {
            // Resume from the visible positions, including an interrupted neighbour transition.
            for (const [card, before] of positions) {
                if (!card.isConnected)
                    continue;
                const rect = card.getBoundingClientRect();
                const x = before.x - rect.x, y = before.y - rect.y;
                if (id === 'virtual' && Math.abs(y) > stage.clientHeight)
                    continue;
                if (x || y)
                    card.animate([{ translate: \`\${x}px \${y}px\` }, { translate: '0 0' }], {
                        duration: 190,
                        easing: 'cubic-bezier(.2,.8,.2,1)',
                    });
            }
        }
        positions.clear();
    }
    const shared = {
        preview: ({ item, items }) => {
            ghost = node('div', 'overlay');
            ghost.classList.add('bd-sort');
            const frame = node('div', 'ghost');
            frame.style.width = \`\${host.clientWidth}px\`;
            ghost.append(frame);
            const sample = item.cloneNode(true);
            sample.style.removeProperty('top');
            sample.style.removeProperty('--inset');
            sample.style.width = \`\${item.offsetWidth}px\`;
            sample.style.height = \`\${item.offsetHeight}px\`;
            frame.toggleAttribute('data-grip', !!item.closest('[data-grip]'));
            frame.append(sample);
            if (items.length > 1)
                ghost.append(node('span', 'badge', String(items.length)));
            return ghost;
        },
        onStart: (drag) => {
            const { item, items, copy, input } = drag;
            for (const animation of stage.getAnimations({ subtree: true }))
                animation.cancel();
            current = drag;
            origin = item.getBoundingClientRect();
            if (ghost) {
                // Container queries and the modal top layer must match the original card.
                if (host.closest('dialog'))
                    root.append(ghost);
                if (id === 'drop') {
                    // The stamp is rotated, so its bounding box includes extra space around the artwork.
                    ghost.style.translate = \`\${(origin.width - item.offsetWidth) / 2}px \${(origin.height - item.offsetHeight) / 2}px\`;
                }
            }
            stage.toggleAttribute('data-keyboard', input === 'keyboard');
            if (input !== 'keyboard' && !reduce())
                stage.setAttribute('data-sliding', '');
            if (!copy && input !== 'keyboard')
                for (const row of items)
                    row.classList.add('bd-sort-moving');
            tools.emit('start', { input, count: items.length });
        },
        onMove: (drag, proposal) => {
            const target = proposal?.to;
            for (const el of stage.querySelectorAll('[data-zone]'))
                el.toggleAttribute('data-over', el === target);
            mark?.removeAttribute('data-slot');
            if (proposal) {
                const index = destination(proposal);
                announce(\`\${target?.dataset.zone ?? ''} → \${number(index + 1)}\`);
            }
            else
                announce(t('blocked'));
            previewOrder(drag, proposal);
        },
        onEnd: (drop) => {
            settle(drop);
            const { index, depth, copy, indices } = drop;
            announce(t(copy ? 'copied' : 'placed'));
            tools.emit('drop', { index, depth, copy, count: indices.length });
        },
        onCancel: (drag) => {
            if (active)
                capture();
            settle(drag);
            if (!active)
                return;
            announce(t(drag.reason === 'rejected' ? 'blocked' : 'cancelled'));
            tools.emit('cancel', { reason: drag.reason });
        },
    };
    const sort = { ...shared, placeholder: false, onDrop: capture };
    if (id === 'board') {
        const scrollTip = node('span', 'scroll-tip', \`\${t('scroll')} \`);
        scrollTip.hidden = true;
        instruction.prepend(scrollTip);
        const multiple = options.multiple !== false;
        const capacity = range('capacity', 4, 1, 6);
        const group = \`prints-\${++groupId}\`;
        const columnUpdates = [];
        const amount = Math.min(2, capacity - 1);
        const resize = new ResizeObserver(() => {
            for (const update of columnUpdates)
                update();
        });
        bindings.push({ destroy: () => resize.disconnect() });
        for (const side of [0, 1]) {
            const column = node('div', 'column');
            const title = t(side ? 'edition' : 'library');
            const head = node('div', 'heading', title);
            const count = node('span', 'count');
            head.append(count);
            const list = node('div', 'list');
            list.dataset.zone = title;
            list.setAttribute('role', 'group');
            list.setAttribute('aria-label', title);
            for (let i = side ? 4 : 0; i < (side ? 4 + amount : 4); i++) {
                const row = node('div', 'card');
                // Keep focus while the two sortable bindings exchange ownership of this row.
                row.tabIndex = 0;
                describe(row, multiple ? 'group' : 'button');
                row.setAttribute('aria-label', name(i));
                const grip = dragHandle('board-grip');
                grip.setAttribute('aria-hidden', 'true');
                row.append(grip, art(i), node('span', 'title', name(i)));
                if (multiple) {
                    const box = node('input', 'check');
                    box.type = 'checkbox';
                    box.setAttribute('aria-label', name(i));
                    row.append(box);
                }
                else
                    row.append(node('span', 'serial', number(i + 1)));
                list.append(row);
            }
            column.append(head, list);
            stage.append(column);
            const binding = sortable(list, {
                ...sort,
                insert: vertical(list),
                group,
                copy: options.copy === true,
                selected: (item) => Boolean(item.querySelector('input:checked')),
                accept: ({ from, to, items, copy }) => !side || (from === to && !copy) || to.childElementCount + items.length <= capacity,
            });
            bindings.push(binding);
            columnUpdates.push(() => {
                count.textContent = number(list.childElementCount) + (side ? \` / \${number(capacity)}\` : '');
                // Leave the card body available for native scrolling as soon as the column fills.
                // Animated overflow is temporary. Measure the settled layout of the last card.
                const last = list.lastElementChild;
                const grip = options.gripOnly === true ||
                    (last instanceof HTMLElement &&
                        last.offsetTop +
                            last.offsetHeight +
                            Number.parseFloat(getComputedStyle(list).paddingBottom) >
                            list.clientHeight);
                if (grip === list.hasAttribute('data-grip'))
                    return;
                list.toggleAttribute('data-grip', grip);
                scrollTip.hidden = !stage.querySelector('[data-grip]');
                binding.update({ touchHandle: grip ? '.bd-sort-board-grip' : null });
            });
            resize.observe(list);
        }
        stage.addEventListener('change', () => {
            const count = stage.querySelectorAll('input:checked').length;
            announce(\`\${t('selected')} \${number(count)}\`);
            tools.emit('selection', { count });
        }, events);
        afterDrop = () => {
            for (const update of columnUpdates)
                update();
            for (const input of stage.querySelectorAll('input'))
                input.checked = false;
        };
        afterDrop();
    }
    if (id === 'grid') {
        const columns = range('columns', 3, 2, 4);
        stage.style.gridTemplateColumns = \`repeat(\${columns}, minmax(0, 1fr))\`;
        stage.style.gridAutoRows =
            columns === 2 ? 'var(--sort-short-row, 108px)' : 'var(--sort-tall-row, 157px)';
        for (let i = 0; i < (columns === 4 ? 8 : 6); i++) {
            const tile = node('div', 'tile');
            describe(tile);
            tile.append(art(i), node('span', 'number', number(i + 1)));
            tile.setAttribute('aria-label', \`\${number(i + 1)} \${name(i)}\`);
            stage.append(tile);
        }
        // The hit areas stay put as the pictures slide past one another.
        previewOrder = ({ item, indices, input }, drop) => {
            const tiles = Array.from(cards());
            const order = drop ? transfer(tiles, indices, tiles, drop.index).target : tiles;
            for (const tile of tiles) {
                const next = tiles[order.indexOf(tile)] ?? tile;
                if (tile === item)
                    slot(stage, next.offsetLeft, next.offsetTop, next.offsetWidth, next.offsetHeight);
                else if (input !== 'keyboard')
                    tile.style.translate = \`\${next.offsetLeft - tile.offsetLeft}px \${next.offsetTop - tile.offsetTop}px\`;
            }
        };
        bindings.push(sortable(stage, {
            ...sort,
            layout: 'grid',
            threshold: range('threshold', 4, 0, 24),
            insert({ x, y }) {
                const tiles = Array.from(cards());
                const rect = stage.getBoundingClientRect();
                const column = Math.min(columns - 1, Math.floor(((x - rect.left) * columns) / rect.width));
                const row = Math.floor(((y - rect.top) * (tiles.length / columns)) / rect.height);
                const index = Math.min(tiles.length - 1, row * columns + column);
                return index + Number(!!current && index > tiles.indexOf(current.item));
            },
        }));
    }
    if (id === 'tree') {
        for (let i = 0; i < 6; i++) {
            const row = node('div', 'branch');
            describe(row);
            row.dataset.depth = String(i % 3 ? 1 : 0);
            row.append(node('span', 'fork'), art(i), node('span', 'title', name(i)), node('span', 'serial', number(i + 1)));
            stage.append(row);
        }
        afterDrop = () => {
            for (const row of stage.querySelectorAll('.bd-sort-branch')) {
                const depth = Number(row.dataset.depth);
                row.style.setProperty('--inset', \`\${depth * indent}px\`);
                row.setAttribute('aria-description', \`\${t('level')} \${depth + 1} · \${t(hint)} \${keys}\`);
            }
        };
        afterDrop();
        bindings.push(sortable(stage, { ...sort, layout: 'tree', indent, insert: vertical(stage) }));
    }
    if (id === 'virtual') {
        const count = range('count', 1000, 100, 10000);
        const size = 48;
        let records = Array.from({ length: count }, (_, i) => i + 1);
        const header = node('div', 'heading', t('library'));
        const counter = node('span', 'count');
        header.append(counter);
        const viewport = node('div', 'window');
        const spacer = node('div', 'spacer');
        spacer.style.height = \`\${count * size}px\`;
        viewport.append(spacer);
        stage.append(header, viewport);
        function render() {
            const start = Math.max(0, Math.min(count - 1, Math.floor(viewport.scrollTop / size)));
            const end = Math.min(count, start + Math.ceil((viewport.clientHeight || 288) / size));
            counter.textContent = \`\${start + 1}–\${end} / \${count}\`;
            const rows = new Map();
            for (const row of viewport.querySelectorAll('.bd-sort-row'))
                rows.set(Number(row.dataset.code), row);
            for (let i = Math.max(0, start - 1); i < Math.min(end + 2, count); i++) {
                const code = records[i] ?? 0;
                const row = rows.get(code) ?? node('div', 'row');
                rows.delete(code);
                if (!row.parentElement) {
                    row.dataset.code = String(code);
                    const handle = dragHandle('grip');
                    describe(handle);
                    handle.setAttribute('aria-label', \`\${name(code - 1)} \${number(code, 4)}\`);
                    row.append(node('span', 'serial'), art(code - 1), node('span', 'title', name(code - 1)), node('span', 'serial', \`#\${number(code, 4)}\`), handle);
                    viewport.append(row);
                }
                row.dataset.index = String(i);
                row.style.top = \`\${i * size}px\`;
                const label = row.firstElementChild;
                if (label)
                    label.textContent = number(i + 1, 4);
            }
            for (const row of rows.values())
                if (row !== current?.item)
                    row.remove();
        }
        render();
        viewport.addEventListener('scroll', render, events);
        afterDrop = render;
        bindings.push(sortable(viewport, {
            ...sort,
            items: '.bd-sort-row',
            handle: '.bd-sort-grip',
            virtual: { count, size },
            insert: vertical(viewport, count),
            autoScroll: { speed: range('speed', 720, 0, 1500) },
            onDrop: ({ indices, index }) => {
                capture();
                records = transfer(records, indices, records, index).target;
            },
            onCancel: (event) => {
                sort.onCancel?.(event);
                render();
            },
        }));
    }
    if (id === 'drop') {
        const group = \`stamp-\${++groupId}\`;
        const home = node('div', 'home');
        home.dataset.zone = t('tray');
        const stamp = node('div', 'stamp');
        describe(stamp);
        stamp.append(art(2), node('strong', 'title', name(2)));
        home.append(stamp);
        const targets = node('div', 'targets');
        stage.append(home, targets);
        bindings.push(draggable(stamp, { ...shared, group, threshold: range('threshold', 4, 0, 24) }));
        for (const allowed of [options.allow !== false, false]) {
            const zone = node('div', 'target');
            zone.dataset.zone = t(allowed ? 'open' : 'closed');
            zone.dataset.allowed = String(allowed);
            const label = node('span', 'target-label', zone.dataset.zone);
            const mark = node('span', 'target-mark');
            mark.setAttribute('aria-hidden', 'true');
            label.prepend(mark);
            zone.append(label);
            targets.append(zone);
            bindings.push(dropZone(zone, { group, accept: () => allowed, onDrop: ({ item }) => zone.append(item) }));
        }
        bindings.push(dropZone(home, { group, onDrop: ({ item }) => home.append(item) }));
    }
    if (id === 'files') {
        const zone = node('div', 'inbox');
        const file = node('input', 'picker');
        file.type = 'file';
        file.multiple = options.multiple !== false;
        if (options.imagesOnly === true)
            file.accept = 'image/*';
        file.hidden = true;
        const button = node('button', 'choose', t('choose'));
        button.type = 'button';
        button.addEventListener('click', () => file.click(), events);
        const summary = node('div', 'summary', t('local'));
        summary.setAttribute('role', 'status');
        zone.append(art(0), node('strong', 'prompt', t('dragFiles')), button, summary, file);
        stage.append(zone);
        function accept(files) {
            const matching = files.filter((item) => !file.accept || item.type.startsWith('image/'));
            const accepted = file.multiple ? matching.length : Math.min(1, matching.length);
            const rejected = files.length - accepted;
            summary.textContent = \`\${t('accepted')} \${accepted} · \${t('rejected')} \${rejected}\`;
            tools.emit('files', { accepted, rejected });
        }
        file.addEventListener('change', () => {
            accept(Array.from(file.files ?? []));
            file.value = '';
        }, events);
        bindings.push(fileDrop(zone, {
            onActive: (over) => zone.toggleAttribute('data-over', over),
            onFiles: accept,
        }));
    }
    return () => {
        active = false;
        controller.abort();
        for (const control of bindings)
            control.destroy();
        host.remove();
    };
}
`,labels:JSON.parse(`{"en":{"sort.art0":"Orbit","sort.art1":"Pulse","sort.art2":"Bloom","sort.art3":"Arch","sort.art4":"Prism","sort.art5":"Leaf","sort.library":"Library","sort.edition":"Edition","sort.board":"Select prints to move together.","sort.scroll":"Swipe a title to scroll. Drag the six dots to move a card.","sort.blocked":"Not allowed","sort.placed":"Moved","sort.copied":"Copied","sort.cancelled":"Cancelled","sort.selected":"Selected","sort.grid":"Drag a print to change the order.","sort.tree":"Move a branch or use ← and → to change its depth.","sort.level":"Level","sort.virtual":"Drag by the handle. Hold near an edge to scroll.","sort.drop":"Move the stamp into the open area or back to its tray.","sort.files":"Only file counts are logged.","sort.open":"Open","sort.closed":"Closed","sort.choose":"Choose files","sort.dragFiles":"Drop files here","sort.accepted":"Accepted","sort.rejected":"Rejected","sort.local":"Files stay on this device.","sort.single":"Drag between columns.","sort.locked":"Both areas are closed. Try dropping the stamp.","sort.tray":"Tray","sort.keys":"Space · ↑ ↓ · Enter","sort.columns":"Ctrl + ← / → switches columns.","sort.treeTouch":"Drag a branch sideways to change its depth."},"zh-CN":{"sort.art0":"轨道","sort.art1":"脉冲","sort.art2":"绽放","sort.art3":"拱门","sort.art4":"棱镜","sort.art5":"新叶","sort.library":"图库","sort.edition":"选集","sort.board":"勾选多张作品一起拖动。","sort.scroll":"上下滑动标题可滚动列表，拖动六点手柄可移动卡片。","sort.blocked":"禁止投放","sort.placed":"已移动","sort.copied":"已复制","sort.cancelled":"已取消","sort.selected":"已选","sort.grid":"拖动作品调整顺序。","sort.tree":"拖动整个分支，或按 ← 和 → 调整层级。","sort.level":"层级","sort.virtual":"拖动右侧手柄，停在边缘即可滚动。","sort.drop":"将印章拖到开放区域，也可以拖回托盘。","sort.files":"日志仅记录文件数量。","sort.open":"开放","sort.closed":"关闭","sort.choose":"选择文件","sort.dragFiles":"将文件拖到此处","sort.accepted":"已接收","sort.rejected":"已拒绝","sort.local":"文件仅留在本机。","sort.single":"跨列拖动卡片。","sort.locked":"两个区域均已关闭，试试松手后印章会回到哪里。","sort.tray":"托盘","sort.keys":"空格 · ↑ ↓ · 回车","sort.columns":"按 Ctrl + ← / → 切换列。","sort.treeTouch":"拖动整个分支，左右移动调整层级。"},"zh-TW":{"sort.art0":"軌道","sort.art1":"脈衝","sort.art2":"綻放","sort.art3":"拱門","sort.art4":"稜鏡","sort.art5":"新葉","sort.library":"圖庫","sort.edition":"選集","sort.board":"勾選多張作品一起拖曳。","sort.scroll":"上下滑動標題可捲動清單，拖曳六點把手可移動卡片。","sort.blocked":"禁止放置","sort.placed":"已移動","sort.copied":"已複製","sort.cancelled":"已取消","sort.selected":"已選取","sort.grid":"拖曳作品調整順序。","sort.tree":"拖曳整個分支，或按 ← 和 → 調整層級。","sort.level":"層級","sort.virtual":"拖曳右側把手，停在邊緣即可捲動。","sort.drop":"將印章拖到開放區域，也可以拖回托盤。","sort.files":"記錄僅包含檔案數量。","sort.open":"開放","sort.closed":"關閉","sort.choose":"選擇檔案","sort.dragFiles":"將檔案拖曳到此處","sort.accepted":"已接收","sort.rejected":"已拒絕","sort.local":"檔案僅留在本機。","sort.single":"跨欄拖曳卡片。","sort.locked":"兩個區域皆已關閉，試試放開後印章會回到哪裡。","sort.tray":"托盤","sort.keys":"空白鍵 · ↑ ↓ · Enter","sort.columns":"按 Ctrl + ← / → 切換欄位。","sort.treeTouch":"拖曳整個分支，左右移動調整層級。"},"ja":{"sort.art0":"軌道","sort.art1":"鼓動","sort.art2":"開花","sort.art3":"アーチ","sort.art4":"プリズム","sort.art5":"新葉","sort.library":"作品集","sort.edition":"選集","sort.board":"複数の作品を選んで一緒に移動。","sort.scroll":"タイトルをスワイプしてスクロールし、6つの点があるハンドルをドラッグしてカードを移動します。","sort.blocked":"配置不可","sort.placed":"移動しました","sort.copied":"コピーしました","sort.cancelled":"キャンセルしました","sort.selected":"選択中","sort.grid":"作品をドラッグして並べ替えます。","sort.tree":"枝ごと移動するか、← と → で階層を変更します。","sort.level":"階層","sort.virtual":"右のハンドルをドラッグし、端で止めるとスクロールします。","sort.drop":"スタンプを開いているエリアに移すか、トレイに戻します。","sort.files":"記録されるのはファイル数だけです。","sort.open":"受入可","sort.closed":"受入不可","sort.choose":"ファイルを選択","sort.dragFiles":"ここにファイルをドロップ","sort.accepted":"受け付けた数","sort.rejected":"拒否した数","sort.local":"ファイルは端末内に残ります。","sort.single":"列をまたいでドラッグします。","sort.locked":"両方のエリアが閉じています。スタンプを離してみてください。","sort.tray":"トレイ","sort.keys":"スペース · ↑ ↓ · Enter","sort.columns":"Ctrl + ← / → で列を切り替えます。","sort.treeTouch":"枝ごとドラッグし、左右に動かして階層を変更します。"},"ko":{"sort.art0":"궤도","sort.art1":"맥박","sort.art2":"개화","sort.art3":"아치","sort.art4":"프리즘","sort.art5":"새잎","sort.library":"보관함","sort.edition":"선집","sort.board":"여러 작품을 선택해 함께 옮기세요.","sort.scroll":"제목을 쓸어 스크롤하고 점 여섯 개가 있는 핸들을 끌어 카드를 옮기세요.","sort.blocked":"놓을 수 없음","sort.placed":"이동 완료","sort.copied":"복사 완료","sort.cancelled":"취소됨","sort.selected":"선택됨","sort.grid":"작품을 끌어 순서를 바꾸세요.","sort.tree":"가지를 옮기거나 ← 및 → 로 깊이를 조절하세요.","sort.level":"단계","sort.virtual":"오른쪽 손잡이를 끌어 가장자리에 멈추면 스크롤됩니다.","sort.drop":"열린 영역으로 도장을 옮기거나 받침대로 되돌리세요.","sort.files":"파일 개수만 기록합니다.","sort.open":"열림","sort.closed":"닫힘","sort.choose":"파일 선택","sort.dragFiles":"여기에 파일을 놓으세요","sort.accepted":"허용","sort.rejected":"거부","sort.local":"파일은 이 기기에만 남습니다.","sort.single":"열 사이로 카드를 끌어 옮기세요.","sort.locked":"두 영역이 모두 닫혔습니다. 도장을 놓아 보세요.","sort.tray":"받침대","sort.keys":"스페이스 · ↑ ↓ · Enter","sort.columns":"Ctrl + ← / → 로 열을 전환합니다.","sort.treeTouch":"가지를 좌우로 끌어 깊이를 조절하세요."},"de":{"sort.art0":"Orbit","sort.art1":"Puls","sort.art2":"Blüte","sort.art3":"Bogen","sort.art4":"Prisma","sort.art5":"Blatt","sort.library":"Archiv","sort.edition":"Edition","sort.board":"Mehrere Drucke zusammen verschieben.","sort.scroll":"Zum Scrollen über den Titel wischen. Zum Verschieben der Karte an den sechs Punkten ziehen.","sort.blocked":"Gesperrt","sort.placed":"Verschoben","sort.copied":"Kopiert","sort.cancelled":"Abgebrochen","sort.selected":"Auswahl","sort.grid":"Drucke zum Sortieren ziehen.","sort.tree":"Zweig verschieben oder mit ← und → die Ebene ändern.","sort.level":"Ebene","sort.virtual":"Am Griff ziehen und zum Scrollen am Rand halten.","sort.drop":"Stempel in den offenen Bereich oder zurück in die Ablage ziehen.","sort.files":"Nur die Dateianzahl wird protokolliert.","sort.open":"Offen","sort.closed":"Gesperrt","sort.choose":"Dateien wählen","sort.dragFiles":"Dateien hier ablegen","sort.accepted":"Angenommen","sort.rejected":"Abgelehnt","sort.local":"Dateien bleiben auf diesem Gerät.","sort.single":"Karten zwischen Spalten ziehen.","sort.locked":"Beide Bereiche sind gesperrt. Den Stempel versuchsweise ablegen.","sort.tray":"Ablage","sort.keys":"Leertaste · ↑ ↓ · Eingabe","sort.columns":"Strg + ← / → wechselt die Spalte.","sort.treeTouch":"Zweig seitlich ziehen, um die Ebene zu ändern."},"fr":{"sort.art0":"Orbite","sort.art1":"Pouls","sort.art2":"Fleur","sort.art3":"Arche","sort.art4":"Prisme","sort.art5":"Feuille","sort.library":"Archives","sort.edition":"Édition","sort.board":"Sélectionnez plusieurs tirages.","sort.scroll":"Balayez le titre pour faire défiler la liste. Faites glisser les six points pour déplacer la carte.","sort.blocked":"Dépôt interdit","sort.placed":"Déplacé","sort.copied":"Copié","sort.cancelled":"Annulé","sort.selected":"Sélection","sort.grid":"Faites glisser un tirage pour le reclasser.","sort.tree":"Déplacez une branche ou changez de niveau avec ← et →.","sort.level":"Niveau","sort.virtual":"Tirez la poignée. Maintenez-la au bord pour faire défiler.","sort.drop":"Déplacez le tampon vers la zone ouverte ou son plateau.","sort.files":"Seul le nombre de fichiers est enregistré.","sort.open":"Ouverte","sort.closed":"Fermée","sort.choose":"Choisir des fichiers","sort.dragFiles":"Déposez les fichiers ici","sort.accepted":"Acceptés","sort.rejected":"Refusés","sort.local":"Les fichiers restent sur cet appareil.","sort.single":"Glissez les cartes entre les colonnes.","sort.locked":"Les deux zones sont fermées. Essayez de déposer le tampon.","sort.tray":"Plateau","sort.keys":"Espace · ↑ ↓ · Entrée","sort.columns":"Ctrl + ← / → change de colonne.","sort.treeTouch":"Faites glisser une branche horizontalement pour changer de niveau."},"es":{"sort.art0":"Órbita","sort.art1":"Pulso","sort.art2":"Flor","sort.art3":"Arco","sort.art4":"Prisma","sort.art5":"Hoja","sort.library":"Archivo","sort.edition":"Edición","sort.board":"Selecciona varias láminas para moverlas juntas.","sort.scroll":"Desliza el dedo sobre el título para recorrer la lista. Arrastra los seis puntos para mover la tarjeta.","sort.blocked":"No permitido","sort.placed":"Movido","sort.copied":"Copiado","sort.cancelled":"Cancelado","sort.selected":"Selección","sort.grid":"Arrastra una lámina para cambiar el orden.","sort.tree":"Mueve una rama o cambia de nivel con ← y →.","sort.level":"Nivel","sort.virtual":"Arrastra el asa y mantenla en el borde para desplazarte.","sort.drop":"Mueve el sello a la zona abierta o devuélvelo a la bandeja.","sort.files":"Solo se registra el número de archivos.","sort.open":"Abierta","sort.closed":"Cerrada","sort.choose":"Elegir archivos","sort.dragFiles":"Suelta los archivos aquí","sort.accepted":"Aceptados","sort.rejected":"Rechazados","sort.local":"Los archivos se quedan en este dispositivo.","sort.single":"Arrastra las tarjetas entre columnas.","sort.locked":"Las dos zonas están cerradas. Prueba a soltar el sello.","sort.tray":"Bandeja","sort.keys":"Espacio · ↑ ↓ · Intro","sort.columns":"Ctrl + ← / → cambia de columna.","sort.treeTouch":"Arrastra una rama hacia los lados para cambiar de nivel."},"pt-BR":{"sort.art0":"Órbita","sort.art1":"Pulso","sort.art2":"Flor","sort.art3":"Arco","sort.art4":"Prisma","sort.art5":"Folha","sort.library":"Acervo","sort.edition":"Edição","sort.board":"Selecione várias gravuras para movê-las juntas.","sort.scroll":"Deslize sobre o título para rolar a lista. Arraste os seis pontos para mover o cartão.","sort.blocked":"Não permitido","sort.placed":"Movido","sort.copied":"Copiado","sort.cancelled":"Cancelado","sort.selected":"Seleção","sort.grid":"Arraste uma gravura para mudar a ordem.","sort.tree":"Mova um ramo ou altere o nível com ← e →.","sort.level":"Nível","sort.virtual":"Arraste a alça e mantenha-a na borda para rolar.","sort.drop":"Mova o carimbo para a área aberta ou devolva-o à bandeja.","sort.files":"Só o número de arquivos é registrado.","sort.open":"Aberta","sort.closed":"Fechada","sort.choose":"Escolher arquivos","sort.dragFiles":"Solte os arquivos aqui","sort.accepted":"Aceitos","sort.rejected":"Recusados","sort.local":"Os arquivos ficam neste dispositivo.","sort.single":"Arraste os cartões entre as colunas.","sort.locked":"As duas áreas estão fechadas. Tente soltar o carimbo.","sort.tray":"Bandeja","sort.keys":"Espaço · ↑ ↓ · Enter","sort.columns":"Ctrl + ← / → alterna as colunas.","sort.treeTouch":"Arraste um ramo para os lados para mudar o nível."},"ru":{"sort.art0":"Орбита","sort.art1":"Пульс","sort.art2":"Цветок","sort.art3":"Арка","sort.art4":"Призма","sort.art5":"Лист","sort.library":"Архив","sort.edition":"Серия","sort.board":"Выберите несколько работ и переместите их вместе.","sort.scroll":"Проведите по названию, чтобы прокрутить список. Тяните за шесть точек, чтобы переместить карточку.","sort.blocked":"Запрещено","sort.placed":"Перемещено","sort.copied":"Скопировано","sort.cancelled":"Отменено","sort.selected":"Выбрано","sort.grid":"Перетащите работу, чтобы изменить порядок.","sort.tree":"Переместите ветку или измените уровень клавишами ← и →.","sort.level":"Уровень","sort.virtual":"Тяните за ручку. Задержите у края для прокрутки.","sort.drop":"Перетащите штамп в открытую область или верните в лоток.","sort.files":"В журнале хранится только количество файлов.","sort.open":"Открыто","sort.closed":"Закрыто","sort.choose":"Выбрать файлы","sort.dragFiles":"Перетащите файлы сюда","sort.accepted":"Принято","sort.rejected":"Отклонено","sort.local":"Файлы остаются на этом устройстве.","sort.single":"Перетаскивайте карточки между столбцами.","sort.locked":"Обе области закрыты. Попробуйте отпустить штамп.","sort.tray":"Лоток","sort.keys":"Пробел · ↑ ↓ · Ввод","sort.columns":"Ctrl + ← / → меняет столбец.","sort.treeTouch":"Тяните ветку влево или вправо, чтобы изменить уровень."}}`)};export{e as default};
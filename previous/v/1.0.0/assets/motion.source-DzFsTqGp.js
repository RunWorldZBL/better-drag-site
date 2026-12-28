var e={ts:`import {
  type Axis,
  type CancelBehavior,
  type DragMode,
  drag,
  type WebDragOptions,
} from 'better-drag'

type Value = number | boolean | string
type Settings = Record<string, Value>
type Tools = {
  t: (key: string) => string
  emit: (type: string, data: Settings) => void
  reducedMotion?: boolean
}

/** This function is shared by the live surface and its short generated example. */
export function configuration(settings: Settings): WebDragOptions {
  const p = settings
  const axis = p.axis === 'angle' ? Number(p.angle) : (p.axis as Axis)
  // One keyboard press must clear the dead zone and reach a grid point before release.
  const step = Math.max(
    Number(p.deadZone),
    p.snap ? (Number(p.grid) * (1 + Number(p.resistance))) / Number(p.sensitivity) : 10,
  )
  const spring = {
    mass: Number(p.mass),
    stiffness: Number(p.stiffness),
    damping: Number(p.damping),
  }
  return {
    axis,
    keyboard: step === 10 ? true : { step, accelerated: step * 5 },
    ...(axis === 'dynamic' ? { switchThreshold: Number(p.switchThreshold) } : {}),
    mode: (p.mode ?? 'auto') as DragMode,
    threshold: {
      mouse: Number(p.threshold),
      touch: Number(p.touchThreshold),
      pen: Number(p.penThreshold),
    },
    sensitivity: Number(p.sensitivity),
    resistance: Number(p.resistance),
    deadZone: Number(p.deadZone),
    ...(p.bounded ? { bounds: 'parent' } : {}),
    cancelBehavior: p.cancelBehavior as CancelBehavior,
    interruptible: Boolean(p.interruptible),
    inertia: p.inertia
      ? {
          mass: spring.mass,
          friction: Number(p.friction),
          deceleration: Number(p.deceleration),
          minSpeed: Number(p.minSpeed),
          maxSpeed: Number(p.maxSpeed),
        }
      : false,
    snap: p.snap ? { ...spring, grid: Number(p.grid), threshold: Number(p.snapThreshold) } : false,
    bounce:
      p.bounded && p.bounce
        ? { ...spring, elasticity: Number(p.elasticity), restitution: Number(p.restitution) }
        : false,
  }
}

// Keep bounds: 'parent' in both the live and downloadable examples. Size that
// parent in whole steps on either side of the origin, including after rotation.
export function fitGrid(handle: HTMLElement, grid: number) {
  const track = handle.parentElement
  const stage = track?.parentElement
  if (!track || !stage) return
  stage.style.setProperty('--grid', \`\${grid}px\`)
  const fit = (span: number, size: number) => {
    const space = Math.max(0, span - size)
    const steps = Math.floor(space / (2 * grid))
    // A short preview can still demonstrate the spring back to its only stop.
    return size + (steps ? steps * 2 * grid : Math.min(space, grid - 2))
  }
  const sizeTrack = (w: number, h: number) => {
    const width = fit(w, handle.offsetWidth)
    const height = fit(h, handle.offsetHeight)
    track.style.maxWidth = \`\${width}px\`
    track.style.maxHeight = \`\${height}px\`
  }
  // Fit the full-width track before its first paint, not a frame after the
  // placeholder has gone. Use CSS pixels even in scaled gallery previews.
  const initial = getComputedStyle(track)
  sizeTrack(Number.parseFloat(initial.width), Number.parseFloat(initial.height))
  const observer = new ResizeObserver(([entry]) => {
    if (entry) sizeTrack(entry.contentRect.width, entry.contentRect.height)
  })
  observer.observe(stage)
  return () => {
    observer.disconnect()
    track.style.maxWidth = ''
    track.style.maxHeight = ''
    stage.style.removeProperty('--grid')
  }
}

export function mount(root: HTMLElement, id: string, options: Settings, tools: Tools) {
  const stage = document.createElement('div')
  stage.className = 'bd-motion'
  stage.dataset.example = id
  const handle = document.createElement('button')
  handle.type = 'button'
  handle.className = 'motion-handle'
  handle.setAttribute('aria-label', tools.t('tools.object'))
  handle.title = tools.t('lab.keyboard')
  for (let i = 0; i < 6; i++) handle.append(document.createElement('i'))
  const ghost = document.createElement('div')
  ghost.className = 'motion-ghost'
  const track = document.createElement('div')
  track.className = 'motion-track'
  track.append(ghost, handle)
  const label = document.createElement('output')
  label.setAttribute('aria-live', 'off')
  label.className = 'motion-xy'
  stage.append(track, label)
  root.replaceChildren(stage)
  let settings = options
  let releaseGrid = options.snap ? fitGrid(handle, Number(options.grid)) : undefined
  function style() {
    stage.dataset.mode = String(settings.mode ?? 'auto')
    stage.dataset.snap = String(settings.snap)
  }
  style()
  const binding = drag(handle, {
    ...configuration(settings),
    ...(tools.reducedMotion ? { reducedMotion: true } : {}),
  })
  function render(x: number, y: number) {
    if (settings.mode === 'controlled') handle.style.transform = \`translate(\${x}px,\${y}px)\`
    if (settings.mode === 'events') ghost.style.translate = \`\${x}px \${y}px\`
    // Keep the readout away from the moving handle without measuring layout per frame.
    if (y > 3) label.toggleAttribute('data-top', true)
    else if (y <= 0) label.removeAttribute('data-top')
    label.value = \`X \${Math.round(x)}   Y \${Math.round(y)}\`
  }
  const off = binding.on('*', (e) => {
    if (e.type === 'change') render(e.x, e.y)
    tools.emit(e.type, {
      x: e.x,
      y: e.y,
      speed: Math.round(e.speed),
      direction: e.direction,
      phase: e.phase,
      ...(e.reason ? { reason: e.reason } : {}),
    })
  })
  render(0, 0)
  function cleanup() {
    off()
    binding.destroy()
    releaseGrid?.()
    stage.remove()
  }
  return Object.assign(cleanup, {
    reset() {
      binding.reset()
    },
    update(next: Settings) {
      if (next.snap !== settings.snap || next.grid !== settings.grid) {
        releaseGrid?.()
        releaseGrid = next.snap ? fitGrid(handle, Number(next.grid)) : undefined
      }
      if (next.mode !== settings.mode) {
        handle.style.transform = ''
        ghost.style.translate = ''
      }
      settings = next
      style()
      const config = configuration(next)
      if (!next.bounded) Object.assign(config, { bounds: undefined })
      binding.updateOptions(config)
      render(binding.position.x, binding.position.y)
      binding.refresh()
    },
  })
}
`,js:`import { drag, } from 'better-drag';
/** This function is shared by the live surface and its short generated example. */
export function configuration(settings) {
    const p = settings;
    const axis = p.axis === 'angle' ? Number(p.angle) : p.axis;
    // One keyboard press must clear the dead zone and reach a grid point before release.
    const step = Math.max(Number(p.deadZone), p.snap ? (Number(p.grid) * (1 + Number(p.resistance))) / Number(p.sensitivity) : 10);
    const spring = {
        mass: Number(p.mass),
        stiffness: Number(p.stiffness),
        damping: Number(p.damping),
    };
    return {
        axis,
        keyboard: step === 10 ? true : { step, accelerated: step * 5 },
        ...(axis === 'dynamic' ? { switchThreshold: Number(p.switchThreshold) } : {}),
        mode: (p.mode ?? 'auto'),
        threshold: {
            mouse: Number(p.threshold),
            touch: Number(p.touchThreshold),
            pen: Number(p.penThreshold),
        },
        sensitivity: Number(p.sensitivity),
        resistance: Number(p.resistance),
        deadZone: Number(p.deadZone),
        ...(p.bounded ? { bounds: 'parent' } : {}),
        cancelBehavior: p.cancelBehavior,
        interruptible: Boolean(p.interruptible),
        inertia: p.inertia
            ? {
                mass: spring.mass,
                friction: Number(p.friction),
                deceleration: Number(p.deceleration),
                minSpeed: Number(p.minSpeed),
                maxSpeed: Number(p.maxSpeed),
            }
            : false,
        snap: p.snap ? { ...spring, grid: Number(p.grid), threshold: Number(p.snapThreshold) } : false,
        bounce: p.bounded && p.bounce
            ? { ...spring, elasticity: Number(p.elasticity), restitution: Number(p.restitution) }
            : false,
    };
}
// Keep bounds: 'parent' in both the live and downloadable examples. Size that
// parent in whole steps on either side of the origin, including after rotation.
export function fitGrid(handle, grid) {
    const track = handle.parentElement;
    const stage = track?.parentElement;
    if (!track || !stage)
        return;
    stage.style.setProperty('--grid', \`\${grid}px\`);
    const fit = (span, size) => {
        const space = Math.max(0, span - size);
        const steps = Math.floor(space / (2 * grid));
        // A short preview can still demonstrate the spring back to its only stop.
        return size + (steps ? steps * 2 * grid : Math.min(space, grid - 2));
    };
    const sizeTrack = (w, h) => {
        const width = fit(w, handle.offsetWidth);
        const height = fit(h, handle.offsetHeight);
        track.style.maxWidth = \`\${width}px\`;
        track.style.maxHeight = \`\${height}px\`;
    };
    // Fit the full-width track before its first paint, not a frame after the
    // placeholder has gone. Use CSS pixels even in scaled gallery previews.
    const initial = getComputedStyle(track);
    sizeTrack(Number.parseFloat(initial.width), Number.parseFloat(initial.height));
    const observer = new ResizeObserver(([entry]) => {
        if (entry)
            sizeTrack(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(stage);
    return () => {
        observer.disconnect();
        track.style.maxWidth = '';
        track.style.maxHeight = '';
        stage.style.removeProperty('--grid');
    };
}
export function mount(root, id, options, tools) {
    const stage = document.createElement('div');
    stage.className = 'bd-motion';
    stage.dataset.example = id;
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'motion-handle';
    handle.setAttribute('aria-label', tools.t('tools.object'));
    handle.title = tools.t('lab.keyboard');
    for (let i = 0; i < 6; i++)
        handle.append(document.createElement('i'));
    const ghost = document.createElement('div');
    ghost.className = 'motion-ghost';
    const track = document.createElement('div');
    track.className = 'motion-track';
    track.append(ghost, handle);
    const label = document.createElement('output');
    label.setAttribute('aria-live', 'off');
    label.className = 'motion-xy';
    stage.append(track, label);
    root.replaceChildren(stage);
    let settings = options;
    let releaseGrid = options.snap ? fitGrid(handle, Number(options.grid)) : undefined;
    function style() {
        stage.dataset.mode = String(settings.mode ?? 'auto');
        stage.dataset.snap = String(settings.snap);
    }
    style();
    const binding = drag(handle, {
        ...configuration(settings),
        ...(tools.reducedMotion ? { reducedMotion: true } : {}),
    });
    function render(x, y) {
        if (settings.mode === 'controlled')
            handle.style.transform = \`translate(\${x}px,\${y}px)\`;
        if (settings.mode === 'events')
            ghost.style.translate = \`\${x}px \${y}px\`;
        // Keep the readout away from the moving handle without measuring layout per frame.
        if (y > 3)
            label.toggleAttribute('data-top', true);
        else if (y <= 0)
            label.removeAttribute('data-top');
        label.value = \`X \${Math.round(x)}   Y \${Math.round(y)}\`;
    }
    const off = binding.on('*', (e) => {
        if (e.type === 'change')
            render(e.x, e.y);
        tools.emit(e.type, {
            x: e.x,
            y: e.y,
            speed: Math.round(e.speed),
            direction: e.direction,
            phase: e.phase,
            ...(e.reason ? { reason: e.reason } : {}),
        });
    });
    render(0, 0);
    function cleanup() {
        off();
        binding.destroy();
        releaseGrid?.();
        stage.remove();
    }
    return Object.assign(cleanup, {
        reset() {
            binding.reset();
        },
        update(next) {
            if (next.snap !== settings.snap || next.grid !== settings.grid) {
                releaseGrid?.();
                releaseGrid = next.snap ? fitGrid(handle, Number(next.grid)) : undefined;
            }
            if (next.mode !== settings.mode) {
                handle.style.transform = '';
                ghost.style.translate = '';
            }
            settings = next;
            style();
            const config = configuration(next);
            if (!next.bounded)
                Object.assign(config, { bounds: undefined });
            binding.updateOptions(config);
            render(binding.position.x, binding.position.y);
            binding.refresh();
        },
    });
}
`,labels:{}};export{e as default};
import{F as e,M as l,S as c,_ as r,b as i,g,v as o}from"./index-DcBDoDft.js";import{recipes as s}from"./catalog-9Z-mbk7l.js";import{n,t}from"./collections-HNQ8-9UD.js";import{t as u}from"./Code-DVeBjgiR.js";var d=e(l(),1),f=r(),p={nested:`import { drag } from 'better-drag'

export function connect(panel: HTMLElement, rows: HTMLElement, mode: 'continuous' | 'discrete') {
  const list = drag(rows, {
    axis: 'y',
    handle: () => false,
    keyboard: false,
    threshold: 0,
    bounds: () => ({
      left: 0,
      right: 0,
      bottom: 0,
      top: Math.min(0, (rows.parentElement?.clientHeight ?? 0) - rows.scrollHeight),
    }),
  })
  const sheet = drag(panel, {
    axis: 'y',
    bounds: { left: 0, right: 0, top: -90, bottom: 0 },
    handoff: { axis: 'y', target: list, mode },
  })
  return () => {
    sheet.destroy()
    list.destroy()
  }
}
`,preview:`import { drag } from 'better-drag'
import { createPreviewQueue } from 'better-drag/async'

export function preview(
  thumb: HTMLElement,
  render: (x: number, signal: AbortSignal) => Promise<string>,
  show: (key: string, text: string) => void,
) {
  const queue = createPreviewQueue((x: number, { signal }) => render(x, signal), {
    debounce: 50,
    throttle: 80,
    concurrency: 2,
    apply: (text, { key }) => show(key, text),
  })
  const slider = drag(thumb, {
    axis: 'x',
    onChange: ({ x }) => {
      void queue.schedule(x, 'A')
      void queue.schedule(x, 'B')
    },
    onRelease: () => void queue.flush('A'),
    onCancel: ({ reason }) => {
      if (reason === 'destroyed' || reason === 'detached') queue.cancel()
      else void queue.flush()
    },
  })
  return () => {
    slider.destroy()
    queue.destroy()
  }
}
`,board:`import { sortable } from 'better-drag/dnd'

export function board(source: HTMLElement, destination: HTMLElement) {
  const lists = [source, destination].map((list) =>
    sortable(list, {
      group: 'tasks',
      touchHandle: '.grip',
      selected: (item) => Boolean(item.querySelector('input:checked')),
      accept: ({ from, to, items }) =>
        from === to || to !== destination || to.childElementCount + items.length <= 4,
    }),
  )
  return () => {
    for (const list of lists) list.destroy()
  }
}
`};function m(){let{link:e,route:l,t:r}=c(),m=t[l.locale],[h,a]=d.useState(!1);return f.jsxs(`div`,{className:`collection-page recipes-page`,children:[f.jsxs(`div`,{className:`collection-heading`,children:[f.jsxs(`div`,{children:[f.jsx(`h1`,{children:r(`nav.recipes`)}),f.jsx(`p`,{children:m.recipesLead})]}),f.jsxs(`a`,{className:`button`,href:e(`showcase`),children:[r(`nav.showcase`),` `,f.jsx(g,{name:`arrow-right-line`})]})]}),f.jsxs(`nav`,{className:`recipe-sections`,"aria-label":r(`nav.recipes`),children:[s.map(({id:e},l)=>f.jsxs(`a`,{href:`#recipe-${e}`,children:[f.jsxs(`span`,{children:[`0`,l+1]}),r(`demo.${e}`)]},e)),f.jsxs(`a`,{href:`#starters`,children:[f.jsx(g,{name:`code-s-slash-line`}),m.starters]})]}),s.map((l,c)=>{let{id:i}=l,o=l.id===`nested`&&h?l.alternative:l.query;return f.jsxs(`section`,{id:`recipe-${i}`,className:`recipe`,children:[f.jsxs(`div`,{className:`collection-copy`,children:[f.jsxs(`span`,{className:`collection-kicker`,children:[f.jsxs(`span`,{children:[`0`,c+1]}),` `,r(`demo.${i}`)]}),f.jsx(`h2`,{children:m[`${i}Title`]}),f.jsx(`p`,{children:m[`${i}Steps`]}),i===`nested`&&f.jsxs(`fieldset`,{className:`collection-choices`,"aria-label":r(`p.handoff`),children:[f.jsx(`button`,{type:`button`,"aria-pressed":!h,onClick:()=>a(!1),children:r(`opt.continuous`)}),f.jsx(`button`,{type:`button`,"aria-pressed":h,onClick:()=>a(!0),children:r(`opt.discrete`)})]}),f.jsx(`p`,{className:`recipe-note`,children:m[`${i}Note`]}),f.jsxs(`div`,{className:`button-row collection-ref`,children:[f.jsxs(`a`,{className:`text-link`,href:e(`guide`,l.guide),children:[r(`guide.${l.guide}`),` `,f.jsx(g,{name:`arrow-right-line`})]}),f.jsxs(`a`,{className:`text-link`,href:e(`api`,l.api),children:[f.jsx(`code`,{children:l.api}),` `,f.jsx(g,{name:`arrow-right-line`})]})]})]}),f.jsx(n,{id:i,query:o},o),f.jsxs(`details`,{className:`recipe-code`,children:[f.jsxs(`summary`,{children:[f.jsx(g,{name:`code-s-slash-line`}),r(`lab.code`),` `,f.jsxs(`code`,{children:[i,`.ts`]}),f.jsx(g,{name:`arrow-down-s-line`})]}),f.jsx(u,{title:`TypeScript`,source:p[i].trimEnd()})]})]},i)}),f.jsxs(`section`,{id:`starters`,className:`collection-bottom`,children:[f.jsxs(`div`,{className:`collection-copy`,children:[f.jsx(`h2`,{children:m.starters}),f.jsx(`p`,{children:m.starterSteps}),f.jsx(`div`,{className:`button-row`,children:f.jsxs(`a`,{className:`button primary`,href:`${o}/releases/tag/v${i.version}`,rel:`noreferrer`,children:[m.downloads,` `,f.jsx(g,{name:`arrow-right-up-line`})]})})]}),f.jsx(`div`,{className:`collection-sources`,children:[`typescript`,`react`].map(e=>f.jsxs(`a`,{href:`${o}/tree/main/examples/starters/${e}`,rel:`noreferrer`,children:[f.jsx(`span`,{children:e===`typescript`?`TypeScript`:`React`}),f.jsx(`code`,{children:e===`typescript`?`main.ts`:`main.tsx`}),f.jsx(g,{name:`arrow-right-up-line`})]},e))})]})]})}export{m as Recipes};
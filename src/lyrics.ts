import type { parseLrc } from './songs'

type Row = ReturnType<typeof parseLrc>[number]

function phrase(row: Row, end: number, jump: (time: number) => void) {
  const button = document.createElement('button')
  button.className = 'line'
  button.title = 'Sing from this line'
  button.onclick = () => jump(row.time)
  const words = row.text.match(/\S+/gu) ?? []
  // Estimate the onset of each word when only the line has a timestamp.
  const weights = words.map((word) =>
    Math.max(1, word.match(/[aeiouyáéíóú]+/gi)?.length ?? 0, word.length / 5),
  )
  const total = weights.reduce((sum, w) => sum + w, 0) + 0.5
  const duration = Math.min(end - row.time, Math.max(2.2, total * 0.65))
  let units = 0
  const spans = words.map((word, i) => {
    const span = document.createElement('span')
    if (i) button.append(' ')
    button.append(span)
    span.textContent = word
    const start = row.marks?.[i] ?? row.time + (duration * units) / total
    units += weights[i]!
    return { span, start }
  })
  return { button, row, spans }
}

// Alternate between two fixed positions. The singer can read ahead without
// having to find the same words again when a new phrase starts.
export class Lyrics {
  private items: ReturnType<typeof phrase>[] = []
  private slots = [document.createElement('div'), document.createElement('div')]
  private active = -1
  constructor(
    private viewport: HTMLElement,
    private jump: (time: number) => void,
  ) {}

  load(rows: Row[]) {
    this.items = rows.flatMap((row, i) =>
      row.text ? [phrase(row, rows[i + 1]?.time ?? row.time + 5, this.jump)] : [],
    )
    this.active = -1
    this.viewport.replaceChildren(...this.slots)
  }

  draw(t: number, first: Row | undefined, waiting: boolean, usable: boolean) {
    const index = this.items.findIndex((item) => item.row === first)
    if (this.active !== index) {
      this.active = index
      for (const [i, slot] of this.slots.entries()) {
        const item = index < 0 ? undefined : this.items[index + (index % 2 === i ? 0 : 1)]
        if (!item) slot.replaceChildren()
        else {
          item.button.removeAttribute('aria-current')
          for (const { span } of item.spans) span.classList.remove('sung')
          if (slot.firstChild !== item.button) slot.replaceChildren(item.button)
        }
      }
    }
    const current = this.items[index]
    if (!current) return
    for (const item of [current, this.items[index + 1]]) {
      if (item && item.button.disabled === usable) item.button.disabled = !usable
    }
    if (waiting && current.button.hasAttribute('aria-current')) current.button.removeAttribute('aria-current')
    else if (!waiting && !current.button.hasAttribute('aria-current'))
      current.button.setAttribute('aria-current', 'true')
    for (const { span, start } of current.spans) span.classList.toggle('sung', !waiting && t >= start)
  }
}

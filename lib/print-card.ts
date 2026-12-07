/**
 * Prints the piece card (tarjeta) on the thermal ticket printer (58 or 80 mm) or any printer.
 * Uses a hidden iframe so the rest of the screen is not printed.
 */
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export function printPieceCards(cards: { title: string; lines: string[] }[]) {
  if (cards.length === 0) return
  const body = cards.map((c) => `
    <section>
      <h1>${esc(c.title)}</h1>
      ${c.lines.map((l) => `<p>${esc(l)}</p>`).join('')}
    </section>`).join('')
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tarjetas</title><style>
    @page { size: 58mm auto; margin: 2mm; }
    body { font-family: Inter, Arial, sans-serif; margin: 0; color: #000; }
    section { width: 54mm; padding: 2mm 0 4mm; border-bottom: 1px dashed #000; page-break-after: always; }
    h1 { font-size: 15pt; margin: 0 0 1mm; letter-spacing: .5px; }
    p { font-size: 9.5pt; margin: .6mm 0; line-height: 1.25; }
  </style></head><body>${body}</body></html>`
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) { frame.remove(); return }
  doc.open(); doc.write(html); doc.close()
  setTimeout(() => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    setTimeout(() => frame.remove(), 1000)
  }, 150)
}

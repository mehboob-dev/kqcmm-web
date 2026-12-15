/**
 * Renders the calendar's today card to a canvas so it can be shared as a PNG.
 *
 * Canvas drawing (rather than capturing the DOM) keeps the image identical
 * across browsers and avoids foreignObject/font pitfalls. Colours mirror the
 * live hero: the accent comes from the active theme, the cream/gold details
 * are fixed.
 */

const CREAM = '#f3e7c6'
const GOLD = '#f0d590'
const INK = '#33502f'
const TEXT = '#f7f0dc'
const SERIF = "Georgia, 'Times New Roman', serif"

function parseHex(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec((hex || '').trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mixColor(from, to, amount) {
  const a = parseHex(from)
  const b = parseHex(to)
  if (!a || !b) return from
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * amount))
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t + '…'
}

function drawSquare(ctx, cx, cy, side, rotation) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rotation)
  ctx.strokeRect(-side / 2, -side / 2, side, side)
  ctx.restore()
}

function drawPattern(ctx, cx, cy, side) {
  ctx.save()
  ctx.strokeStyle = 'rgba(244, 236, 212, 0.16)'
  ctx.lineWidth = 1
  drawSquare(ctx, cx, cy, side, 0)
  drawSquare(ctx, cx, cy, side, Math.PI / 4)
  ctx.beginPath()
  ctx.arc(cx, cy, side * 0.34, 0, Math.PI * 2)
  ctx.stroke()
  drawSquare(ctx, cx, cy, side * 0.58, 0)
  drawSquare(ctx, cx, cy, side * 0.58, Math.PI / 4)
  ctx.restore()
}

export function drawHeroImage(canvas, opts) {
  const {
    accent = '#2e7d32',
    fontFamily = 'system-ui, sans-serif',
    todayLabel = 'Today',
    hijriDay = null,
    hijriMonthName = '',
    hijriYear = null,
    gregorianText = '',
    moonPath = null,
    moonPhaseLabel = '',
    illumination = null,
    eventsText = '',
    viewDayText = 'View day',
    width = 540,
    height = 540,
    scale = 2,
  } = opts

  canvas.width = width * scale
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)

  // Card background: the active accent, lifted at the top and deepened at the
  // bottom like the live hero gradient.
  const pad = 42
  const bg = ctx.createLinearGradient(0, 0, width, height)
  bg.addColorStop(0, mixColor(accent, '#fff8e2', 0.14))
  bg.addColorStop(0.5, accent)
  bg.addColorStop(1, mixColor(accent, '#0e140c', 0.3))
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  // Tiled star geometry across the whole square.
  const tile = 200
  for (let y = tile / 2; y < height + tile; y += tile) {
    for (let x = tile / 2; x < width + tile; x += tile) {
      drawPattern(ctx, x, y, 140)
    }
  }

  // Chip + Hijri year row.
  ctx.font = `800 13px ${fontFamily}`
  const chipText = todayLabel.toUpperCase()
  const chipW = ctx.measureText(chipText).width + 28
  const chipH = 32
  roundRect(ctx, pad, pad, chipW, chipH, chipH / 2)
  ctx.fillStyle = CREAM
  ctx.fill()
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(chipText, pad + chipW / 2, pad + chipH / 2 + 0.5)

  if (hijriYear != null) {
    ctx.font = `600 17px ${fontFamily}`
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(247, 240, 220, 0.92)'
    ctx.fillText(`${hijriYear} AH`, pad + chipW + 14, pad + chipH / 2 + 1)
  }

  // Moon panel.
  const panelW = 210
  const panelH = 116
  const panelX = width - pad - panelW
  const panelY = pad
  roundRect(ctx, panelX, panelY, panelW, panelH, 22)
  ctx.fillStyle = 'rgba(244, 236, 212, 0.1)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(244, 236, 212, 0.28)'
  ctx.lineWidth = 1
  ctx.stroke()

  const moonCx = panelX + 42
  const moonCy = panelY + panelH / 2
  const moonR = 27
  ctx.beginPath()
  ctx.arc(moonCx, moonCy, moonR, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(18, 24, 16, 0.5)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(244, 236, 212, 0.45)'
  ctx.stroke()
  if (moonPath) {
    ctx.save()
    ctx.translate(moonCx, moonCy)
    ctx.scale(moonR / 10, moonR / 10)
    ctx.fillStyle = '#f3e2ae'
    ctx.fill(new Path2D(moonPath))
    ctx.restore()
  }

  const moonTextX = panelX + 82
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `700 13px ${fontFamily}`
  ctx.fillStyle = TEXT
  ctx.fillText(fitText(ctx, moonPhaseLabel, panelW - 94), moonTextX, panelY + 52)
  if (illumination != null) {
    ctx.font = `11px ${fontFamily}`
    ctx.fillStyle = GOLD
    ctx.fillText(fitText(ctx, `${illumination}% illum.`, panelW - 94), moonTextX, panelY + 72)
  }

  // Hijri date (serif) and Gregorian line.
  let titleSize = 82
  let title = hijriDay != null ? `${hijriDay} ${hijriMonthName}`.trim() : '—'
  do {
    ctx.font = `700 ${titleSize}px ${SERIF}`
    if (ctx.measureText(title).width <= width - pad * 2 || titleSize <= 30) break
    titleSize -= 2
  } while (true)
  ctx.fillStyle = TEXT
  ctx.fillText(title, pad, 300)

  ctx.font = `22px ${fontFamily}`
  ctx.fillStyle = 'rgba(247, 240, 220, 0.82)'
  ctx.fillText(fitText(ctx, gregorianText, width - pad * 2), pad, 342)

  ctx.strokeStyle = 'rgba(244, 236, 212, 0.22)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(pad, 392)
  ctx.lineTo(width - pad, 392)
  ctx.stroke()

  // Footer: events pill on the left, View day button on the right.
  const btnH = 48
  const footY = height - pad - btnH
  ctx.font = `700 17px ${fontFamily}`
  const btnTextW = ctx.measureText(viewDayText).width
  const btnW = btnTextW + 52
  const btnX = width - pad - btnW

  roundRect(ctx, btnX, footY, btnW, btnH, btnH / 2)
  ctx.fillStyle = CREAM
  ctx.fill()
  ctx.fillStyle = INK
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(viewDayText, btnX + btnW / 2 - 6, footY + btnH / 2 + 1)
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(btnX + btnW - 22, footY + 18)
  ctx.lineTo(btnX + btnW - 16, footY + 24)
  ctx.lineTo(btnX + btnW - 22, footY + 30)
  ctx.stroke()

  const eventsMaxW = btnX - 14 - pad
  ctx.font = `600 17px ${fontFamily}`
  const events = fitText(ctx, eventsText, eventsMaxW - 40)
  const eventsW = Math.min(eventsMaxW, ctx.measureText(events).width + 40)
  roundRect(ctx, pad, footY, eventsW, btnH, btnH / 2)
  ctx.fillStyle = 'rgba(18, 24, 16, 0.32)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(pad + 22, footY + btnH / 2, 5.5, 0, Math.PI * 2)
  ctx.fillStyle = GOLD
  ctx.fill()
  ctx.fillStyle = TEXT
  ctx.textAlign = 'left'
  ctx.fillText(events, pad + 38, footY + btnH / 2 + 1)

  return canvas
}

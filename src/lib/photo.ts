import { rgbToHex } from './colour'

type Pixels = Uint8ClampedArray

/**
 * Cut a garment out of a plain background. The background colour is read from
 * the edges of the picture, then a flood fill works inward from those edges, so
 * a white shirt button is safe even when the wall behind is white.
 * Changes the pixels in place and returns the share that was cleared. If the
 * result looks wrong (almost nothing or almost everything), it changes nothing.
 */
export function cutOut(px: Pixels, w: number, h: number, tolerance = 42): number {
  const edge: number[] = []
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
  const median = (ch: number) => edge.map((p) => px[p * 4 + ch]).sort((a, b) => a - b)[edge.length >> 1]
  const bg = [median(0), median(1), median(2)]
  const near = (p: number) =>
    Math.hypot(px[p * 4] - bg[0], px[p * 4 + 1] - bg[1], px[p * 4 + 2] - bg[2]) < tolerance

  const clear = new Uint8Array(w * h)
  const stack: number[] = []
  const visit = (p: number) => { if (!clear[p] && near(p)) { clear[p] = 1; stack.push(p) } }
  edge.forEach(visit)
  let count = 0
  while (stack.length) {
    const p = stack.pop()!
    count++
    const x = p % w
    if (x > 0) visit(p - 1)
    if (x < w - 1) visit(p + 1)
    if (p >= w) visit(p - w)
    if (p < w * (h - 1)) visit(p + w)
  }
  const share = count / (w * h)
  if (share < 0.05 || share > 0.97) return 0
  for (let p = 0; p < clear.length; p++) if (clear[p]) px[p * 4 + 3] = 0
  return share
}

/** The most common colour among visible pixels, averaged within its group. */
export function mainColour(px: Pixels): string {
  const bins = new Map<number, [number, number, number, number]>()
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue
    const key = ((px[i] >> 5) << 6) | ((px[i + 1] >> 5) << 3) | (px[i + 2] >> 5)
    const b = bins.get(key) ?? [0, 0, 0, 0]
    b[0] += px[i]; b[1] += px[i + 1]; b[2] += px[i + 2]; b[3]++
    bins.set(key, b)
  }
  const top = [...bins.values()].sort((a, b) => b[3] - a[3])[0]
  return top ? rgbToHex(top[0] / top[3], top[1] / top[3], top[2] / top[3]) : '#888888'
}

export function visibleBounds(px: Pixels, w: number, h: number) {
  let left = w, right = -1, top = h, bottom = -1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[(y * w + x) * 4 + 3] > 20) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
  return right < 0 ? { x: 0, y: 0, w, h } : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 }
}

export interface PreparedPhoto { original: string; cut: string | null; colour: string }

export async function preparePhoto(file: Blob, max = 720): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  // Transparent pictures get white paper behind them in the uncut version.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const original = canvas.toDataURL('image/jpeg', 0.85)

  const data = ctx.getImageData(0, 0, w, h)
  const cleared = cutOut(data.data, w, h)
  const colour = mainColour(data.data)
  if (!cleared) return { original, cut: null, colour }

  ctx.putImageData(data, 0, 0)
  const b = visibleBounds(data.data, w, h)
  const out = document.createElement('canvas')
  out.width = b.w; out.height = b.h
  out.getContext('2d')!.drawImage(canvas, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h)
  return { original, cut: out.toDataURL('image/webp', 0.85), colour }
}

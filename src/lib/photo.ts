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

/** Turn a data address (data:image/...;base64,...) into a file without leaving the current step. */
export function dataUrlToBlob(url: string): Blob {
  const comma = url.indexOf(',')
  const type = /^data:([^;,]+)/.exec(url)?.[1] ?? 'application/octet-stream'
  const text = atob(url.slice(comma + 1))
  const bytes = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  return new Blob([bytes], { type })
}

/** The opposite, for backups, which are plain text. */
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'image/webp'};base64,${btoa(text)}`
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality = 0.85) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('Could not save the picture'))), type, quality))

/** What the cut-out step is doing right now, so the page can say so. */
export type CutProgress = { stage: 'download'; share: number } | { stage: 'cut' }

export interface PreparedPhoto {
  original: Blob
  cut: Blob | null
  colour: string
  /** Which cut-out worked: the downloaded model, the simple edge fill, or neither. */
  method: 'model' | 'simple' | null
}

/**
 * The model from @imgly/background-removal. It runs in the browser, so the photo
 * never leaves the device, but the model itself (tens of megabytes) downloads the
 * first time. The import is lazy so the rest of the app stays small.
 */
async function modelCutOut(picture: Blob, onProgress?: (p: CutProgress) => void): Promise<Blob> {
  const { removeBackground } = await import('@imgly/background-removal')
  return removeBackground(picture, {
    output: { format: 'image/png' },
    progress: (key, current, total) => {
      if (key.startsWith('fetch') && total > 0) onProgress?.({ stage: 'download', share: current / total })
      else onProgress?.({ stage: 'cut' })
    },
  })
}

/**
 * Resize a photo, then cut the garment out. The model is tried first, since it
 * copes with patterns, light fabrics and busy floors. If it cannot run (offline,
 * an old browser, a failed download), the simple edge fill takes over.
 */
export async function preparePhoto(file: Blob, onProgress?: (p: CutProgress) => void, max = 720): Promise<PreparedPhoto> {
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
  const original = await toBlob(canvas, 'image/jpeg')
  const whole = ctx.getImageData(0, 0, w, h)

  let method: PreparedPhoto['method'] = null
  let data: ImageData | null = null
  onProgress?.({ stage: 'cut' })
  try {
    const cutBitmap = await createImageBitmap(await modelCutOut(original, onProgress))
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(cutBitmap, 0, 0, w, h)
    cutBitmap.close()
    const result = ctx.getImageData(0, 0, w, h)
    const cleared = clearedShare(result.data)
    // Same sanity check as the simple cut: almost nothing or almost everything removed means it went wrong.
    if (cleared >= 0.05 && cleared <= 0.97) { data = result; method = 'model' }
  } catch (error) {
    console.warn('The cut-out model could not run, so the simple cut-out was used.', error)
  }
  if (!data) {
    const copy = new ImageData(new Uint8ClampedArray(whole.data), w, h)
    if (cutOut(copy.data, w, h)) { data = copy; method = 'simple' }
  }
  if (!data) return { original, cut: null, colour: mainColour(whole.data), method: null }

  ctx.clearRect(0, 0, w, h)
  ctx.putImageData(data, 0, 0)
  const b = visibleBounds(data.data, w, h)
  const out = document.createElement('canvas')
  out.width = b.w; out.height = b.h
  out.getContext('2d')!.drawImage(canvas, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h)
  return { original, cut: await toBlob(out, 'image/webp'), colour: mainColour(data.data), method }
}

/** Share of pixels that are see-through. */
export function clearedShare(px: Pixels): number {
  let n = 0
  for (let i = 3; i < px.length; i += 4) if (px[i] < 20) n++
  return n / (px.length / 4)
}

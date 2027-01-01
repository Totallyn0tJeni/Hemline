import { useEffect, useId, useState } from 'react'
import { seam } from '../lib/colour'
import type { Item, Kind } from '../lib/types'

interface Drawing { box: [number, number]; body: string; lines: string; dots?: [number, number][]; panels?: string }
const tall: [number, number] = [200, 240]
const flat: [number, number] = [210, 132]

/** Flat drawings that stand in until a piece has a photo. */
const DRAWINGS: Record<Kind, Drawing> = {
  tshirt: {
    box: tall,
    body: 'M70 38 Q100 58 130 38 L154 47 Q164 51 169 61 L190 101 Q176 111 160 115 L149 96 Q147 150 151 203 Q100 211 49 203 Q53 150 51 96 L40 115 Q24 111 10 101 L31 61 Q36 51 46 47 Z',
    lines: 'M63 41 Q100 71 137 41 M149 96 Q146 72 152 50 M51 96 Q54 72 48 50 M50 196 Q100 204 150 196 M15 95 Q29 104 43 107 M185 95 Q171 104 157 107',
  },
  shirt: {
    box: tall,
    body: 'M76 30 L124 30 L152 42 Q165 48 169 64 L189 186 Q178 192 166 192 L149 104 Q148 160 153 210 Q126 220 100 212 Q74 220 47 210 Q52 160 51 104 L34 192 Q22 192 11 186 L31 64 Q35 48 48 42 Z',
    lines: 'M76 30 L64 40 L82 66 L100 48 L118 66 L136 40 L124 30 M76 30 Q100 44 124 30 M95 52 L95 213 M106 52 L106 213 M149 104 Q146 74 152 46 M51 104 Q54 74 48 46 M14 170 L37 175 M186 170 L163 175 M118 92 h20 v22 q-10 8 -20 0 Z',
    dots: [[100.5, 76], [100.5, 102], [100.5, 128], [100.5, 154], [100.5, 180]],
  },
  sweater: {
    box: tall,
    body: 'M72 32 Q100 42 128 32 L156 44 Q170 50 174 68 L192 188 Q180 197 163 196 L148 114 Q147 160 150 208 Q100 216 50 208 Q53 160 52 114 L37 196 Q20 197 8 188 L26 68 Q30 50 44 44 Z',
    lines: 'M64 35 Q100 66 136 35 M72 32 Q100 54 128 32 M148 114 Q144 76 154 48 M52 114 Q56 76 46 48 M51 192 Q100 200 149 192 M10 174 Q24 182 40 181 M190 174 Q176 182 160 181 M62 195 v12 M74 196 v13 M87 197 v13 M100 197 v14 M113 197 v13 M126 196 v13 M138 195 v12',
  },
  kurta: {
    box: tall,
    body: 'M82 16 L118 16 L144 27 Q155 32 159 46 L180 150 Q170 157 157 156 L140 84 Q142 150 154 230 Q100 238 46 230 Q58 150 60 84 L43 156 Q30 157 20 150 L41 46 Q45 32 56 27 Z',
    lines: 'M82 16 Q82 26 94 30 M118 16 Q118 26 106 30 M82 16 Q100 28 118 16 M94 29 L94 104 L106 104 L106 29 M140 84 Q137 54 144 30 M60 84 Q63 54 56 30 M47 221 Q100 229 153 221 M48 215 Q100 223 152 215 M23 137 L47 143 M177 137 L153 143 M145 170 L152 228 M55 170 L48 228',
    dots: [[100, 46], [100, 64], [100, 82]],
  },
  jeans: {
    box: tall,
    body: 'M58 12 L142 12 Q152 100 154 230 Q134 234 113 230 Q108 150 100 82 Q92 150 87 230 Q66 234 46 230 Q48 100 58 12 Z',
    lines: 'M56 28 L144 28 M100 28 L100 82 M100 66 Q111 62 111 28 M62 28 Q62 48 82 50 M138 28 Q138 48 118 50 M47 222 L88 222 M112 222 L153 222 M70 12 v16 M130 12 v16 M51 100 Q50 160 50 222 M149 100 Q150 160 150 222',
    dots: [[100, 20]],
  },
  trousers: {
    box: tall,
    body: 'M62 10 L138 10 Q160 100 172 230 Q144 236 114 230 Q110 150 100 84 Q90 150 86 230 Q56 236 28 230 Q40 100 62 10 Z',
    lines: 'M59 25 L141 25 M100 25 L100 84 M78 25 Q72 120 57 231 M122 25 Q128 120 143 231 M56 38 L68 26 M144 38 L132 26 M88 25 Q86 50 84 62 M112 25 Q114 50 116 62',
  },
  skirt: {
    box: tall,
    body: 'M66 30 L134 30 Q152 100 180 196 Q100 220 20 196 Q48 100 66 30 Z',
    lines: 'M63 44 L137 44 M72 44 Q58 120 44 202 M86 44 Q80 120 72 207 M100 44 L100 209 M114 44 Q120 120 128 207 M128 44 Q142 120 156 202',
  },
  shorts: {
    box: tall,
    body: 'M58 50 L142 50 Q154 90 162 146 Q136 154 110 150 L100 108 L90 150 Q64 154 38 146 Q46 90 58 50 Z',
    lines: 'M54 64 L146 64 M100 64 L100 108 M41 138 Q66 145 92 142 M159 138 Q134 145 108 142 M96 60 L90 84 M104 60 L108 82 M54 76 Q52 110 47 146 M146 76 Q148 110 153 146',
  },
  dress: {
    box: tall,
    body: 'M68 8 L73 8 L78 40 Q100 62 122 40 L127 8 L132 8 L136 46 Q138 62 146 72 Q134 96 138 118 Q152 170 172 226 Q100 244 28 226 Q48 170 62 118 Q66 96 54 72 Q62 62 64 46 Z',
    lines: 'M64 106 Q100 116 136 106 M80 114 Q70 170 58 231 M100 116 Q102 170 98 236 M120 114 Q130 170 144 231 M70 72 Q82 88 86 106 M130 72 Q118 88 114 106',
  },
  jacket: {
    box: tall,
    body: 'M74 34 Q100 26 126 34 L154 46 Q170 52 174 70 L193 180 Q180 190 163 188 L148 116 Q148 160 152 200 Q100 208 48 200 Q52 160 52 116 L37 188 Q20 190 7 180 L26 70 Q30 52 46 46 Z',
    lines: 'M100 48 L100 205 M74 34 Q80 48 100 50 Q120 48 126 34 M70 38 Q78 58 100 60 Q122 58 130 38 M50 184 Q100 192 150 184 M10 166 Q24 174 40 173 M190 166 Q176 174 160 173 M66 130 L82 158 M134 130 L118 158 M148 116 Q145 80 153 50 M52 116 Q55 80 47 50',
    dots: [[100, 62]],
  },
  blazer: {
    box: tall,
    body: 'M78 24 L122 24 L152 38 Q166 44 170 62 L189 188 Q178 195 164 194 L148 106 Q148 160 156 214 Q132 222 108 214 L100 186 L92 214 Q68 222 44 214 Q52 160 52 106 L36 194 Q22 195 11 188 L30 62 Q34 44 48 38 Z',
    lines: 'M78 24 L62 58 L76 62 L70 74 L100 130 L130 74 L124 62 L138 58 L122 24 M84 27 L100 62 L116 27 M100 130 L100 186 M148 106 Q145 72 152 42 M52 106 Q55 72 48 42 M60 158 h26 v7 h-26 Z M114 158 h26 v7 h-26 Z M116 92 h18 M14 172 L38 178 M186 172 L162 178',
    dots: [[104, 138], [104, 160]],
  },
  coat: {
    box: tall,
    body: 'M80 10 L120 10 L148 22 Q160 28 164 44 L183 156 Q172 164 158 162 L144 88 Q148 160 160 230 Q100 240 40 230 Q52 160 56 88 L42 162 Q28 164 17 156 L36 44 Q40 28 52 22 Z',
    lines: 'M80 10 L62 44 L78 48 L72 60 L112 104 M120 10 L138 44 L122 48 L128 60 L100 90 M86 13 L100 40 L114 13 M112 104 L114 234 M144 88 Q141 56 148 26 M56 88 Q59 56 52 26 M60 142 L72 138 L76 164 L64 168 Z M142 142 L130 138 L126 164 L138 168 Z M20 142 L44 147 M180 142 L156 147',
    dots: [[90, 112], [104, 112], [90, 138], [104, 138]],
  },
  sneakers: {
    box: flat,
    body: 'M14 92 Q10 60 20 34 Q30 26 44 34 Q58 42 74 32 L84 28 Q104 54 134 64 Q184 70 196 94 Q202 98 200 108 Q197 118 184 118 L26 118 Q12 118 12 106 Z',
    lines: 'M13 100 L200 100 M84 28 Q72 46 56 52 M74 72 Q112 74 134 64 M88 34 L76 46 M96 44 L84 56 M106 52 L95 64 M118 59 L108 70 M20 58 Q34 62 40 100 M150 68 Q150 90 164 100',
  },
  loafers: {
    box: flat,
    body: 'M14 96 Q8 66 20 48 Q32 44 46 54 Q66 60 92 46 Q106 44 118 54 Q144 68 172 72 Q198 80 198 104 L198 112 L62 112 L58 120 L16 120 Z',
    lines: 'M14 103 L198 103 M92 46 Q86 70 104 84 M118 54 Q108 70 118 88 M104 84 L118 88 M118 54 Q146 78 190 84 M24 50 Q40 74 34 102 M60 57 Q74 80 76 103',
  },
  boots: {
    box: flat,
    body: 'M42 6 Q70 12 102 6 Q100 40 108 58 Q134 68 164 74 Q192 82 192 108 L192 116 L82 116 L78 126 L34 126 Q30 100 38 70 Q44 36 42 6 Z',
    lines: 'M34 108 L192 108 M58 10 Q54 50 62 82 L92 82 Q96 40 88 10 M66 12 v68 M73 12 v70 M80 12 v68 M108 58 Q112 80 104 108',
  },
  bag: {
    box: [200, 200],
    body: 'M46 82 L58 82 Q58 18 100 18 Q142 18 142 82 L154 82 Q166 82 168 94 L182 172 Q184 186 168 187 L32 187 Q16 186 18 172 L32 94 Q34 82 46 82 Z M70 82 L130 82 Q130 30 100 30 Q70 30 70 82 Z',
    lines: 'M34 92 Q40 128 100 130 Q160 128 166 92 M92 122 h16 v18 h-16 Z M22 176 L178 176',
    dots: [[64, 90], [136, 90]],
  },
  scarf: {
    box: tall,
    body: 'M58 30 Q100 8 142 30 Q160 44 150 66 Q142 82 124 88 L142 222 L106 228 L98 120 L84 214 L48 206 L72 86 Q50 80 48 62 Q44 42 58 30 Z',
    lines: 'M66 40 Q100 62 140 38 M60 58 Q100 86 150 58 M72 86 Q98 98 124 88 M98 120 L96 94 M108 212 L140 206 M52 192 L87 199 M114 227 v-14 M122 226 v-15 M131 224 v-14 M58 208 l3 -13 M67 210 l3 -13 M76 212 l2 -13',
  },
}

/** A temporary address for a stored photo, released when the picture leaves the page. */
function usePhotoUrl(photo?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!photo) { setUrl(undefined); return }
    const next = URL.createObjectURL(photo)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [photo])
  return url
}

export function Garment({ item, className }: { item: Pick<Item, 'kind' | 'colour' | 'pattern' | 'photo' | 'name'>; className?: string }) {
  const id = useId()
  const photoUrl = usePhotoUrl(item.photo)
  if (item.photo) return photoUrl ? <img className={className} src={photoUrl} alt={item.name} /> : null
  const d = DRAWINGS[item.kind]
  const line = seam(item.colour)
  const pattern = item.pattern === 'Solid' ? null : item.pattern
  return (
    <svg className={className} viewBox={`0 0 ${d.box[0]} ${d.box[1]}`} role="img" aria-label={item.name}>
      {pattern && (
        <defs>
          <pattern id={id} width={pattern === 'Striped' ? 12 : 18} height={pattern === 'Striped' ? 12 : 18} patternUnits="userSpaceOnUse">
            {pattern === 'Striped'
              ? <rect width="12" height="4" fill="#fff" opacity=".85" />
              : <path d="M0 4 H18 M4 0 V18 M0 7 H18 M7 0 V18" stroke={line} strokeWidth="1" opacity=".75" />}
          </pattern>
        </defs>
      )}
      <path d={d.body} fill={item.colour} fillRule="evenodd" />
      {pattern && <path d={d.body} fill={`url(#${id})`} fillRule="evenodd" />}
      <path d={d.body} fill="none" stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
      <path d={d.lines} fill="none" stroke={line} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      {d.dots?.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.4" fill={line} />)}
    </svg>
  )
}

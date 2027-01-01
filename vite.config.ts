import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// "npm run build -- --mode single" packs the whole app into one page.
// That page leaves out the cut-out model, which is far too big to pack in.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  resolve: mode === 'single'
    ? { alias: { '@imgly/background-removal': fileURLToPath(new URL('./src/lib/no-model.ts', import.meta.url)) } }
    : undefined,
}))

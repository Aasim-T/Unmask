import { defineConfig } from 'vite'
// Both local fonts and the small setup illustration must travel with the offline shell.
export default defineConfig({ build: { assetsInlineLimit: 500_000, outDir: 'site' } })

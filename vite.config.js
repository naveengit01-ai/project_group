import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

// The app version (package.json), sent with every Android request so the
// server can ask outdated apps to update (backend middleware/appVersion.js).
const appVersion = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version

// Which app a build is for (see src/lib/variant.js): "user" by default, for
// dwjd.online and the DWJD app, or "rider" for the DWJD Rider app
// (VITE_APP_VARIANT=rider, set by scripts/build-apk.ps1). Fixed at build
// time, so each build leaves out the other app's screens.
const appVariant = process.env.VITE_APP_VARIANT === 'rider' ? 'rider' : 'user'

// Writes app-variant.txt ("user" or "rider") into the build, so
// scripts/build-apk.ps1 can check each APK carries the right app. The rider
// build also gets its own page title (screen readers announce it).
const appVariantFile = {
  name: 'dwjd-app-variant',
  transformIndexHtml(html) {
    if (appVariant !== 'rider') return html
    return html.replace(/<title>[^<]*<\/title>/, "<title>DWJD Rider · Don't Waste Just Deliver</title>")
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'app-variant.txt', source: appVariant })
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), appVariantFile],
  define: {
    'import.meta.env.VITE_APP_VARIANT': JSON.stringify(appVariant),
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion),
  },
})

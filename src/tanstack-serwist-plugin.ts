import path from 'node:path'

import { injectManifest } from '@serwist/build'
import type { Plugin } from 'vite'
import { build } from 'vite'

export function tanstackSerwistPlugin(): Plugin {
  let rootDir = ''
  let isProduction = false
  // Vite can trigger multiple lifecycle hooks during a single run. Guard the
  // custom SW build so we do not rebuild/inject more than once per mode.
  let hasBuiltDev = false
  let hasBuiltProduction = false

  return {
    name: 'tanstack-serwist',
    configResolved(config) {
      rootDir = config.root
      isProduction = config.isProduction
    },
    async buildStart() {
      if (!isProduction && !hasBuiltDev) {
        hasBuiltDev = true
        await buildServiceWorker(rootDir, false)
      }
    },
    async closeBundle() {
      if (isProduction && !hasBuiltProduction) {
        hasBuiltProduction = true
        await buildServiceWorker(rootDir, true)
      }
    },
  }
}

async function buildServiceWorker(rootDir: string, production: boolean) {
  const outName = 'sw.js'
  const outDir = production
    ? // Production SW needs to sit next to the built client assets so Serwist can
      // inject a precache manifest for the final output.
      path.resolve(rootDir, 'dist', 'client')
    : // In dev we emit to public/ so Vite can serve a stable /sw.js path without
      // going through the production manifest injection flow.
      path.resolve(rootDir, 'public')
  const swSrc = path.resolve(rootDir, 'src', 'sw.ts')
  const swDest = path.resolve(outDir, outName)
  const env = production ? 'production' : 'dev'

  console.log(`\n🔧 [SERWIST] Building service worker (${env})...`)

  try {
    await build({
      root: rootDir,
      configFile: false,
      define: {
        'process.env.NODE_ENV': JSON.stringify(
          production ? 'production' : 'development',
        ),
      },
      build: {
        lib: {
          entry: swSrc,
          formats: ['es'],
          fileName: () => outName,
        },
        outDir,
        emptyOutDir: false,
        minify: production,
        rollupOptions: {
          output: {
            entryFileNames: outName,
          },
        },
      },
      logLevel: 'error',
    })

    if (production) {
      const result = await injectManifest({
        swSrc: swDest,
        swDest,
        globDirectory: outDir,
        // Precache the built app shell and static assets that let the SPA boot
        // offline. Runtime API/image/font caching still happens in src/sw.ts.
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest,woff,woff2}'],
        injectionPoint: 'self.__SW_MANIFEST',
      })

      const cacheSize = (result.size / 1024 / 1024).toFixed(2)

      console.log(
        `✅ [SERWIST] Precached ${result.count} files (${cacheSize} MB)`,
      )
    } else {
      console.log('✅ [SERWIST] Dev service worker built')
    }
  } catch (error) {
    console.error('❌ [SERWIST] Failed to build service worker:', error)
    throw error
  }
}

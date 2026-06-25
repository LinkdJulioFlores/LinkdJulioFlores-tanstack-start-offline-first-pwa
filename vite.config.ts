import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { tanstackSerwistPlugin } from './src/tanstack-serwist-plugin'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackStart({
      spa: {
        // SPA mode emits /_shell.html, which the service worker can return for
        // offline navigations so the client app still boots without the server.
        enabled: true,
      },
    }),
    tanstackSerwistPlugin(),
    viteReact(),
  ],
})

export default config

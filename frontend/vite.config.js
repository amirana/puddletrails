import { defineConfig, loadEnv } from 'vite'
import { checkMap } from './api/map-status.js'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { POSTHOG_KEY = '' } = loadEnv(mode, import.meta.dirname, 'POSTHOG_KEY')
  // Only the public project token belongs in the browser bundle.
  if (POSTHOG_KEY && !/^phc_[A-Za-z0-9_-]+$/.test(POSTHOG_KEY)) {
    throw new Error('POSTHOG_KEY must be a public PostHog project token (phc_).')
  }

  const { VITE_GOOGLE_MAPS_API_KEY } = loadEnv(mode, import.meta.dirname, 'VITE_GOOGLE_MAPS_API_KEY')
  function serveMapStatus(server) {
    server.middlewares.use('/api/map-status', (req, res) => checkMap(req, res, VITE_GOOGLE_MAPS_API_KEY?.trim()))
  }

  return {
    plugins: [react(), tailwindcss(), {
      name: 'map-status',
      configureServer: serveMapStatus,
      configurePreviewServer: serveMapStatus,
    }],
    define: {
      'import.meta.env.PUBLIC_POSTHOG_TOKEN': JSON.stringify(POSTHOG_KEY),
    },
  }
})

import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const { POSTHOG_KEY = '' } = loadEnv(mode, import.meta.dirname, 'POSTHOG_KEY')
  // Only the public project token belongs in the browser bundle.
  if (POSTHOG_KEY && !/^phc_[A-Za-z0-9_-]+$/.test(POSTHOG_KEY)) {
    throw new Error('POSTHOG_KEY must be a public PostHog project token (phc_).')
  }

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.PUBLIC_POSTHOG_TOKEN': JSON.stringify(POSTHOG_KEY),
    },
  }
})

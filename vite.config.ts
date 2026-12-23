import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/**
 * Production Content Security Policy.
 *
 * The policy is injected into the built index.html only. During development Vite
 * needs inline scripts and a websocket connection for hot reload, so the policy is
 * applied to packaged builds where it actually protects the user.
 */
const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: wcmedia:",
  "media-src 'self' data: blob: wcmedia:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

function injectCspMeta(): Plugin {
  return {
    name: 'worshipcast-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<!--app-csp-->',
        `<meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`,
      );
    },
  };
}

export default defineConfig({
  // Relative base so the built renderer can be loaded from file:// inside Electron.
  base: './',
  plugins: [react(), injectCspMeta()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    // Not the Vite default, so another project on this computer cannot take its place.
    port: 5623,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome122',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});

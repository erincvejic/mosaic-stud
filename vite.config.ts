import { defineConfig } from 'vite';

// Lets background removal use several processor cores. It works without these, only slower.
const headers = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  base: './', // relative paths let the built site be published in any folder
  worker: { format: 'es' },
  server: { headers },
  preview: { headers },
  // Prepared up front, because finding them later would reload the page and lose the photo.
  optimizeDeps: { include: ['@imgly/background-removal', 'onnxruntime-web', 'jspdf'] },
});

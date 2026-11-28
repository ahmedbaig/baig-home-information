import { fileURLToPath } from 'node:url';
import { isMockEnabled, mockApi, serveModule } from '@dashboard/mock';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const edge = process.env.EDGE_URL ?? 'http://127.0.0.1:8080';
const proxy = isMockEnabled() ? undefined : { '/api': { target: edge, changeOrigin: false } };

const kitOptions = {
  preprocess: vitePreprocess(),
  adapter: adapter({ pages: 'dist/app', assets: 'dist/app', fallback: 'index.html', strict: true }),
  compilerOptions: {
    runes: ({ filename }: { filename: string }) =>
      filename.split(/[/\\]/).includes('node_modules') ? undefined : true
  }
};

export default defineConfig({
  plugins: [
    mockApi(),
    serveModule({ dir: fileURLToPath(new URL('./dist/module', import.meta.url)) }),
    sveltekit(kitOptions)
  ],
  envPrefix: ['VITE_', 'PUBLIC_'],
  server: { port: 5181, strictPort: true, proxy },
  preview: { port: 4181, strictPort: true, proxy }
});

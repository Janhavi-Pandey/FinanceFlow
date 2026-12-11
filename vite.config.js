import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const sourceDir = path.resolve(rootDir, 'src');
const outputDir = path.resolve(rootDir, 'dist');

const pages = [
  'index.html',
  'homepage.html',
  'login-page.html',
  'sign-up-page.html',
  'reset-password.html',
  'landing-pg.html',
  'transaction.html',
  'privacy.html',
  'terms.html'
];

export default defineConfig({
  root: sourceDir,
  envDir: rootDir,
  server: {
    proxy: {
      '/api': 'http://localhost:3000'
    }
  },
  build: {
    outDir: outputDir,
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(pages.map((page) => [page.replace('.html', ''), path.resolve(sourceDir, page)]))
    }
  }
});

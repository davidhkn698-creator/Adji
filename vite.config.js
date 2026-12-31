import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Vite plugin that injects every built JS/CSS/asset file from dist/assets/
 * into dist/sw.js so the installed PWA works 100% offline — even on its
 * very first offline launch after installation from Chrome.
 */
function offlinePrecachePlugin() {
  return {
    name: 'adji-offline-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve('dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath)) return;

      const assetUrls = [];
      if (fs.existsSync(assetsDir)) {
        for (const file of fs.readdirSync(assetsDir)) {
          if (!file.endsWith('.map')) {
            assetUrls.push(`/assets/${file}`);
          }
        }
      }
      // Public files keep their stable root URLs and must also work offline.
      if (fs.existsSync(path.join(distDir, 'trophy-awards.jpg'))) {
        assetUrls.push('/trophy-awards.jpg');
      }

      const version = `adji-offline-${Date.now()}`;
      let sw = fs.readFileSync(swPath, 'utf-8');
      sw = sw.replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = '${version}';`);
      sw = sw.replace(
        '/* __INJECT_ASSETS__ */',
        assetUrls.map((u) => `  '${u}',`).join('\n')
      );
      fs.writeFileSync(swPath, sw, 'utf-8');
      console.log(`[offline-precache] Injected ${assetUrls.length} asset(s) into dist/sw.js (${version})`);
    },
  };
}

export default defineConfig({
  plugins: [offlinePrecachePlugin()],
  build: {
    // Ship a compact production bundle without source-map files.
    minify: 'esbuild',
    sourcemap: false,
  },
});

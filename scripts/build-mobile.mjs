import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const assetsDir = path.join(distDir, 'assets');
const spritesDir = path.join(root, 'public', 'sprites');
const outFile = path.join(root, 'JUEGO_CELULAR.html');

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const assetFiles = fs.readdirSync(assetsDir);
const cssFile = assetFiles.find(f => f.endsWith('.css'));
const jsFile = assetFiles.find(f => f.endsWith('.js'));

if (!cssFile || !jsFile) {
  throw new Error('Faltan archivos CSS/JS en dist/assets. Ejecuta vite build primero.');
}

const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
const jsContent = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

// Embed all sprites in public/sprites as Base64 data URIs for 100% offline mobile play!
const embeddedSprites = {};
if (fs.existsSync(spritesDir)) {
  for (const name of fs.readdirSync(spritesDir)) {
    const ext = path.extname(name).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' :
      ext === '.webp' ? 'image/webp' :
      ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : null;
    if (!mime) continue;
    const b64 = fs.readFileSync(path.join(spritesDir, name)).toString('base64');
    embeddedSprites[`/sprites/${name}`] = `data:${mime};base64,${b64}`;
  }
}

// Replace external asset links with inline <style> + embedded sprites + classic inline <script> (works 100% offline on Android/iOS Chrome!)
let singleHtml = indexHtml
  .replace(/<link[^>]+rel="stylesheet"[^>]*>/g, () => `<style>\n${cssContent}\n</style>`)
  .replace(
    /<script[^>]+type="module"[^>]*src="[^"]+"[^>]*><\/script>/g,
    () =>
      `<script>window.__EMBEDDED_SPRITES__ = ${JSON.stringify(embeddedSprites)};</script>\n` +
      `<script>\n${jsContent}\n</script>`
  );

fs.writeFileSync(outFile, singleHtml, 'utf8');
const kb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`✓ JUEGO_CELULAR.html actualizado (${kb} kB, ${Object.keys(embeddedSprites).length} sprites embebidos)`);

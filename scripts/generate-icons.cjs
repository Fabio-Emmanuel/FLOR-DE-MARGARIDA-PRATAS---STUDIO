const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

// Create the high-resolution SVG of Flor de Margarida Pratas
// Designed for crystal-clear rendering at both 180x180 and 512x512
function createSvg(size, paddingRatio = 0.18, bgColor = '#ffffff', fgColor = '#1c1917') {
  const contentSize = size * (1 - 2 * paddingRatio);
  const offset = size * paddingRatio;

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${size}" height="${size}" fill="${bgColor}" />
  
  <g transform="translate(${offset}, ${offset}) scale(${contentSize / 100})">
    <!-- Círculo com abertura para a haste floral à esquerda -->
    <path
      d="M 24 36 A 38 38 0 1 1 24 64"
      stroke="${fgColor}"
      stroke-width="2.6"
      stroke-linecap="round"
      fill="none"
    />

    <!-- 3 pontos delicados no arco direito -->
    <circle cx="90" cy="40" r="2.2" fill="${fgColor}" />
    <circle cx="91.5" cy="50" r="2.2" fill="${fgColor}" />
    <circle cx="90" cy="60" r="2.2" fill="${fgColor}" />

    <!-- Haste botânica da Margarida à esquerda -->
    <path
      d="M 23 68 C 21 54 18 42 16 38"
      stroke="${fgColor}"
      stroke-width="2.6"
      stroke-linecap="round"
      fill="none"
    />

    <!-- Folhinhas da haste -->
    <path
      d="M 21 64 C 14 62 10 59 13 54 C 17 56 20 60 21 64 Z"
      stroke="${fgColor}"
      stroke-width="2.0"
      fill="none"
    />
    <path
      d="M 20 61 C 25 57 28 53 26 49 C 22 52 20 57 20 61 Z"
      stroke="${fgColor}"
      stroke-width="2.0"
      fill="none"
    />
    <path
      d="M 18 53 C 12 51 9 47 11 43 C 15 45 17 49 18 53 Z"
      stroke="${fgColor}"
      stroke-width="2.0"
      fill="none"
    />
    <path
      d="M 17 50 C 22 47 24 43 23 39 C 19 42 17 46 17 50 Z"
      stroke="${fgColor}"
      stroke-width="2.0"
      fill="none"
    />

    <!-- Receptáculo da flor -->
    <path
      d="M 13.5 38 L 19.5 38 L 16.5 42 Z"
      fill="${fgColor}"
    />

    <!-- Pétalas da flor da margarida -->
    <path
      d="M 14 38 C 12 34 11 31 13 29 C 15 29 16 33 16.5 38 C 17 33 18 29 20 29 C 22 31 21 34 19 38"
      stroke="${fgColor}"
      stroke-width="2.0"
      stroke-linejoin="round"
      fill="none"
    />
    <path
      d="M 16.5 38 C 16.5 33 16.5 30 16.5 28"
      stroke="${fgColor}"
      stroke-width="2.0"
      stroke-linecap="round"
      fill="none"
    />

    <!-- Letra M central moderna e refinada -->
    <path
      d="M 36 68 L 36 32 L 50 56 L 64 32 L 64 68"
      stroke="${fgColor}"
      stroke-width="4.2"
      stroke-linecap="round"
      stroke-linejoin="miter"
      fill="none"
    />
  </g>
</svg>`;
}

async function run() {
  const publicDir = path.resolve(__dirname, '../public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // 1. Generate icon.svg
  const rawSvg = createSvg(512, 0.16, '#ffffff', '#1c1917');
  fs.writeFileSync(path.join(publicDir, 'icon.svg'), rawSvg);

  // 2. Generate apple-touch-icon.png (180x180) - specifically formatted for iOS Safari
  const appleSvg = createSvg(180, 0.18, '#ffffff', '#1c1917');
  await sharp(Buffer.from(appleSvg))
    .png({ quality: 100, compressionLevel: 9 })
    .toFile(path.join(publicDir, 'apple-touch-icon.png'));

  // Also precomposed version for legacy iOS compatibility
  await sharp(Buffer.from(appleSvg))
    .png({ quality: 100, compressionLevel: 9 })
    .toFile(path.join(publicDir, 'apple-touch-icon-precomposed.png'));

  // 3. Generate pwa-192x192.png
  const pwa192Svg = createSvg(192, 0.16, '#ffffff', '#1c1917');
  await sharp(Buffer.from(pwa192Svg))
    .png({ quality: 100, compressionLevel: 9 })
    .toFile(path.join(publicDir, 'pwa-192x192.png'));

  // 4. Generate pwa-512x512.png
  const pwa512Svg = createSvg(512, 0.16, '#ffffff', '#1c1917');
  await sharp(Buffer.from(pwa512Svg))
    .png({ quality: 100, compressionLevel: 9 })
    .toFile(path.join(publicDir, 'pwa-512x512.png'));

  // 5. Generate pwa-maskable-512x512.png (with 22% safe-zone margin for Android squircle/circle clipping)
  const maskableSvg = createSvg(512, 0.22, '#ffffff', '#1c1917');
  await sharp(Buffer.from(maskableSvg))
    .png({ quality: 100, compressionLevel: 9 })
    .toFile(path.join(publicDir, 'pwa-maskable-512x512.png'));

  // 6. Generate favicons
  const fav32Svg = createSvg(32, 0.12, '#ffffff', '#1c1917');
  await sharp(Buffer.from(fav32Svg))
    .png()
    .toFile(path.join(publicDir, 'favicon-32x32.png'));

  const fav16Svg = createSvg(16, 0.10, '#ffffff', '#1c1917');
  await sharp(Buffer.from(fav16Svg))
    .png()
    .toFile(path.join(publicDir, 'favicon-16x16.png'));

  // Copy 32x32 to favicon.ico (valid PNG favicon)
  fs.copyFileSync(path.join(publicDir, 'favicon-32x32.png'), path.join(publicDir, 'favicon.ico'));

  console.log('All icons generated successfully in /public!');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

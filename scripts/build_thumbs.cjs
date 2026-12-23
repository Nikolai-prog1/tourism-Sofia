// Преизчислява размерите за телефон и списъците след промяна на снимките.
// Нужен е sharp само при подмяна на изображенията.
const sharp = require('sharp');
const { mkdirSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const web = join(__dirname, '../web');

async function build() {
  await sharp(join(web, 'images/sofia.webp')).resize(1200).webp({ quality: 78 })
    .toFile(join(web, 'images/sofia-mobile.webp'));
  const root = join(web, 'data/photos');
  for (const name of readdirSync(root, { recursive: true })) {
    if (!name.endsWith('.jpg')) continue;
    const dest = join(web, 'images/thumbs', name.replace(/\.jpg$/, '.webp'));
    mkdirSync(require('node:path').dirname(dest), { recursive: true });
    await sharp(join(root, name)).rotate().resize(176, 176, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 }).toFile(dest);
  }
}
build().catch(error => { console.error(error); process.exitCode = 1; });

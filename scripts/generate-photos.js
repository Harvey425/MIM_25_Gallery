import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Scan the 'download' folder because that's where the original PNGs are
const downloadDir = path.join(__dirname, '../public/photos/download');
const photosDir = path.join(__dirname, '../public/photos');
const transDir = path.join(__dirname, '../public/photos/trans');
const outputFile = path.join(__dirname, '../src/photos.json');

const photos = [];

if (fs.existsSync(downloadDir)) {
    const files = fs.readdirSync(downloadDir);

    let idCounter = 0;
    files.forEach(file => {
        if (file.toLowerCase().endsWith('.png')) {
            const name = path.parse(file).name;

            // Paths for loading (WebP)
            const webpPath = path.join(photosDir, `${name}.webp`);
            const transWebpPath = path.join(transDir, `${name}.webp`);

            // Only include if BOTH webp files exist
            if (fs.existsSync(webpPath) && fs.existsSync(transWebpPath)) {
                photos.push({
                    id: idCounter++,
                    src: `/photos/${name}.webp`,            // Display WebP (in public/photos)
                    transSrc: `/photos/trans/${name}.webp`, // Sphere WebP (in public/photos/trans)
                    downloadSrc: `/photos/download/${file}`, // Download PNG (in public/photos/download)
                    alt: name
                });
            } else {
                console.warn(`Skipping ${name}: missing webp files (display: ${fs.existsSync(webpPath)}, trans: ${fs.existsSync(transWebpPath)})`);
            }
        }
    });
}

fs.writeFileSync(outputFile, JSON.stringify(photos, null, 2));
console.log(`Generated photos.json with ${photos.length} items.`);

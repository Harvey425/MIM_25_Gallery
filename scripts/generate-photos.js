import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const photosDir = path.join(__dirname, '../public/photos');
const outputFile = path.join(__dirname, '../src/photos.json');

const photos = [];

if (fs.existsSync(photosDir)) {
    const files = fs.readdirSync(photosDir);

    let idCounter = 0;
    files.forEach(file => {
        if (file.toLowerCase().endsWith('.png')) {
            const name = path.parse(file).name;

            // Paths
            // We assume WebP conversion has run

            photos.push({
                id: idCounter++,
                src: `/photos/${name}.webp`,          // Display WebP
                transSrc: `/photos/trans/${name}.webp`, // Sphere WebP
                downloadSrc: `/photos/${file}`,         // Download PNG
                alt: name
            });
        }
    });
}

fs.writeFileSync(outputFile, JSON.stringify(photos, null, 2));
console.log(`Generated photos.json with ${photos.length} items.`);

import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const photosDir = path.join(__dirname, '../public/photos');
const transDir = path.join(__dirname, '../public/photos/trans');

async function convertDirectory(dir) {
    if (!fs.existsSync(dir)) {
        console.log(`Directory not found: ${dir}`);
        return;
    }

    const files = fs.readdirSync(dir);
    for (const file of files) {
        if (file.toLowerCase().endsWith('.png')) {
            const inputPath = path.join(dir, file);
            const outputPath = path.join(dir, file.replace(/\.png$/i, '.webp'));

            if (!fs.existsSync(outputPath)) {
                console.log(`Converting ${file} to WebP...`);
                try {
                    await sharp(inputPath)
                        .webp({ quality: 80 })
                        .toFile(outputPath);
                    console.log(`Converted: ${file}`);
                } catch (err) {
                    console.error(`Error converting ${file}:`, err);
                }
            } else {
                console.log(`Skipping ${file} (WebP already exists)`);
            }
        }
    }
}

async function main() {
    console.log('Starting WebP conversion...');
    await convertDirectory(photosDir);
    await convertDirectory(transDir);
    console.log('Conversion complete!');
}

main();

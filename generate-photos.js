import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const photosDir = path.join(__dirname, 'public', 'photos');
const transDir = path.join(__dirname, 'public', 'photos', 'trans');
const outputFile = path.join(__dirname, 'src', 'photos.json');

// Get all files in the photos directory (excluding the trans subdirectory)
try {
    const files = fs.readdirSync(photosDir);
    const imageFiles = files.filter(file => {
        const ext = path.extname(file).toLowerCase();
        // Exclude directories like 'trans'
        return ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext);
    });

    const photoData = imageFiles.map((file, index) => {
        // Check if a corresponding file exists in trans directory
        // We assume same filename
        const transPath = path.join(transDir, file);
        let transSrc = `/photos/${file}`; // Default to original if no trans version

        if (fs.existsSync(transPath)) {
            transSrc = `/photos/trans/${file}`;
        }

        return {
            id: index,
            src: `/photos/${file}`,
            transSrc: transSrc,
            alt: `Photo ${index + 1}`
        };
    });

    fs.writeFileSync(outputFile, JSON.stringify(photoData, null, 2));
    console.log(`Successfully generated photos.json with ${photoData.length} photos.`);
} catch (err) {
    console.error('Error generating photo list:', err);
}

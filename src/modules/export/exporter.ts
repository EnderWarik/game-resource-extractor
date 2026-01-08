import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { ExportResult } from '../../types';
import { CONFIG } from '../../config';

export async function exportToJson(result: ExportResult): Promise<void> {
    await mkdir(CONFIG.outputDir, { recursive: true });
    const filepath = join(CONFIG.outputDir, 'result.json');
    await writeFile(filepath, JSON.stringify(result, null, 2));
}

export async function exportToCsv(result: ExportResult): Promise<void> {
    await mkdir(CONFIG.outputDir, { recursive: true });

    const resourcesCsv = [
        'id,url,filename,mimeType,size,width,height,isAtlas',
        ...result.resources.map(r =>
            `${r.id},${r.url},${r.filename},${r.mimeType},${r.size},${r.width || ''},${r.height || ''},${r.isAtlas}`
        )
    ].join('\n');

    await writeFile(join(CONFIG.outputDir, 'resources.csv'), resourcesCsv);

    if (result.slicedSprites.length > 0) {
        const spritesCsv = [
            'atlasId,spriteName,filename,x,y,width,height',
            ...result.slicedSprites.map(s =>
                `${s.atlasId},${s.spriteName},${s.filename},${s.x},${s.y},${s.width},${s.height}`
            )
        ].join('\n');

        await writeFile(join(CONFIG.outputDir, 'sprites.csv'), spritesCsv);
    }
}

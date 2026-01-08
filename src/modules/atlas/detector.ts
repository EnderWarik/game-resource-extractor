import sharp from 'sharp';
import { CapturedResource, AtlasDescriptor } from '../../types';

const MIN_ATLAS_SIZE = 256;
const POT_SIZES = [256, 512, 1024, 2048, 4096];

export async function detectAtlases(
    resources: CapturedResource[],
    resourcesDir: string
): Promise<AtlasDescriptor[]> {
    const atlases: AtlasDescriptor[] = [];

    for (const resource of resources) {
        const ext = resource.filename.split('.').pop()?.toLowerCase();
        if (!['png', 'jpg', 'jpeg', 'webp', 'avif'].includes(ext || '')) continue;

        try {
            const filepath = `${resourcesDir}/${resource.filename}`;
            const metadata = await sharp(filepath).metadata();

            if (!metadata.width || !metadata.height) continue;

            resource.width = metadata.width;
            resource.height = metadata.height;

            if (isLikelyAtlas(metadata.width, metadata.height, resource.size)) {
                resource.isAtlas = true;
                atlases.push({
                    imageFile: resource.filename,
                    frames: []
                });
                console.log(`Atlas detected: ${resource.filename} (${metadata.width}x${metadata.height})`);
            }
        } catch (e) {
            console.log(`Failed to read ${resource.filename}: ${e}`);
        }
    }

    return atlases;
}

function isLikelyAtlas(width: number, height: number, size: number): boolean {
    if (width < MIN_ATLAS_SIZE && height < MIN_ATLAS_SIZE) return false;

    const isPOT = POT_SIZES.includes(width) || POT_SIZES.includes(height);
    const isLarge = width >= 512 || height >= 512;
    const isBigFile = size > 50000;

    return (isPOT || isLarge) && isBigFile;
}

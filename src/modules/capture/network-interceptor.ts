import { BrowserContext, Response } from 'playwright';
import { CapturedResource } from '../../types';
import { createHash } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { CONFIG } from '../../config';

const capturedHashes = new Set<string>();
const atlasDescriptors: Map<string, Buffer> = new Map();

export function createResourceCollector(): {
    resources: CapturedResource[];
    blobs: CapturedResource[];
} {
    return { resources: [], blobs: [] };
}

export function getAtlasDescriptors(): Map<string, Buffer> {
    return atlasDescriptors;
}

export async function setupContextInterceptor(
    context: BrowserContext,
    collector: { resources: CapturedResource[]; blobs: CapturedResource[] }
): Promise<void> {
    await mkdir(CONFIG.resourcesDir, { recursive: true });
    await mkdir(CONFIG.blobDir, { recursive: true });

    context.on('response', async (response: Response) => {
        const url = response.url();
        const contentType = response.headers()['content-type'] || '';
        const lower = url.toLowerCase();

        // Debug logging
        if (process.env.DOCKER === 'true' && (lower.includes('.png') || lower.includes('.avif') || lower.includes('blob:'))) {
            console.log(`[DEBUG] Saw URL: ${url} (Type: ${contentType})`);
        }

        const isBlob = url.startsWith('blob:');
        const isImage = isImageUrl(url, contentType);
        const isDescriptor = lower.endsWith('.json') || lower.endsWith('.xml') || lower.endsWith('.atlas');

        if (!isImage && !isDescriptor && !isBlob) return;

        try {
            const body = await response.body();

            if (body.length < 50) return;

            const hash = createHash('md5').update(body).digest('hex');

            if (isDescriptor) {
                atlasDescriptors.set(url, body);
                const filename = `${hash}${getDescriptorExt(url)}`;
                await writeFile(join(CONFIG.resourcesDir, filename), body);
                console.log(`Descriptor: ${filename}`);
                return;
            }

            if (capturedHashes.has(hash)) return;
            capturedHashes.add(hash);

            const ext = isBlob ? '.png' : getExtension(url, contentType);
            const filename = `${hash}${ext}`;
            const dir = isBlob ? CONFIG.blobDir : CONFIG.resourcesDir;
            const filepath = join(dir, filename);

            await writeFile(filepath, body);

            const resource: CapturedResource = {
                id: hash,
                url,
                filename,
                mimeType: contentType || 'image/png',
                size: body.length,
                isAtlas: !isBlob,
                timestamp: Date.now()
            };

            if (isBlob) {
                collector.blobs.push(resource);
                console.log(`Blob: ${filename} (${body.length} bytes)`);
            } else {
                collector.resources.push(resource);
                console.log(`Resource: ${filename} (${body.length} bytes)`);
            }
        } catch {
            // Response body not available
        }
    });
}

function isImageUrl(url: string, mimeType: string): boolean {
    const lower = url.toLowerCase();
    const mime = mimeType.toLowerCase();

    const imageExtensions = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif', '.bmp'];

    if (imageExtensions.some(ext => lower.includes(ext))) return true;
    if (mime.startsWith('image/')) return true;
    if (lower.includes('texture') || lower.includes('atlas') || lower.includes('sprite')) return true;

    return false;
}

function getDescriptorExt(url: string): string {
    if (url.includes('.json')) return '.json';
    if (url.includes('.xml')) return '.xml';
    if (url.includes('.atlas')) return '.atlas';
    return '.txt';
}

function getExtension(url: string, mimeType: string): string {
    const lower = url.toLowerCase();

    if (lower.includes('.avif')) return '.avif';
    if (lower.includes('.png')) return '.png';
    if (lower.includes('.jpg') || lower.includes('.jpeg')) return '.jpg';
    if (lower.includes('.webp')) return '.webp';
    if (lower.includes('.gif')) return '.gif';
    if (lower.includes('.svg')) return '.svg';

    if (mimeType.includes('avif')) return '.avif';
    if (mimeType.includes('png')) return '.png';
    if (mimeType.includes('jpeg')) return '.jpg';
    if (mimeType.includes('webp')) return '.webp';
    if (mimeType.includes('gif')) return '.gif';
    if (mimeType.includes('svg')) return '.svg';

    return '.bin';
}

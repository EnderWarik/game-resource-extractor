import { Page } from 'playwright';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { CapturedResource } from '../../types';
import { CONFIG } from '../../config';

export async function saveResources(
    page: Page,
    resources: CapturedResource[]
): Promise<void> {
    await mkdir(CONFIG.resourcesDir, { recursive: true });

    for (const resource of resources) {
        try {
            const response = await page.request.get(resource.url);
            const buffer = await response.body();
            const filepath = join(CONFIG.resourcesDir, resource.filename);
            await writeFile(filepath, buffer);
        } catch {
            console.log(`Failed to save: ${resource.url}`);
        }
    }
}

export async function saveBuffer(
    filename: string,
    buffer: Buffer,
    subdir: string = ''
): Promise<string> {
    const dir = subdir ? join(CONFIG.outputDir, subdir) : CONFIG.outputDir;
    await mkdir(dir, { recursive: true });
    const filepath = join(dir, filename);
    await writeFile(filepath, buffer);
    return filepath;
}

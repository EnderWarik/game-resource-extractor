import { join } from 'path';
import { CONFIG } from './config';
import { ExportResult, SlicedSprite, CapturedResource } from './types';
import { createBrowser, createContext, createPage, navigateToGame, autoPlay } from './modules/automation';
import { createResourceCollector, setupContextInterceptor, getAtlasDescriptors } from './modules/capture';
import { detectAtlases, sliceAtlasByDescriptor, sliceAtlasByCCL, parseDescriptors, matchAtlasToFile } from './modules/atlas';
import { exportToJson, exportToCsv } from './modules/export';

async function processAtlases(resources: CapturedResource[]): Promise<SlicedSprite[]> {
    const descriptorBuffers = getAtlasDescriptors();
    const atlasDescriptors = parseDescriptors(descriptorBuffers);
    const detectedAtlases = await detectAtlases(resources, CONFIG.resourcesDir);

    const allSprites: SlicedSprite[] = [];
    const processedAtlases = new Set<string>();

    for (const [atlasName, parsed] of atlasDescriptors) {
        const filename = matchAtlasToFile(atlasName, resources);
        if (!filename) continue;

        const atlasPath = join(CONFIG.resourcesDir, filename);

        try {
            const sprites = await sliceAtlasByDescriptor(
                atlasPath,
                atlasName,
                parsed.descriptor.frames,
                parsed.originalSize
            );
            allSprites.push(...sprites);
            processedAtlases.add(filename);
            console.log(`Sliced ${atlasName}: ${sprites.length} sprites`);
        } catch (e) {
            console.log(`Failed ${atlasName}: ${e}`);
        }
    }

    for (const atlas of detectedAtlases) {
        if (processedAtlases.has(atlas.imageFile)) continue;

        const atlasName = atlas.imageFile.replace(/\.[^.]+$/, '');
        const atlasPath = join(CONFIG.resourcesDir, atlas.imageFile);

        try {
            const sprites = await sliceAtlasByCCL(atlasPath, atlasName);
            allSprites.push(...sprites);
            console.log(`Sliced ${atlasName} (CCL): ${sprites.length} sprites`);
        } catch {
            continue;
        }
    }

    return allSprites;
}

async function main(): Promise<void> {
    console.log('Starting game resource extractor...');

    const browser = await createBrowser();
    const context = await createContext(browser);
    const collector = createResourceCollector();

    await setupContextInterceptor(context, collector);

    const page = await createPage(context);

    console.log('Navigating to game...');
    await navigateToGame(page);

    console.log('Auto-playing (10 spins)...');
    await autoPlay(page, CONFIG.spinsCount);

    await page.waitForTimeout(2000);

    console.log(`\nResources: ${collector.resources.length}`);
    console.log(`Blobs (ready sprites): ${collector.blobs.length}`);

    const atlasSprites = await processAtlases(collector.resources);

    const blobSprites: SlicedSprite[] = collector.blobs.map(b => ({
        atlasId: 'game-generated',
        spriteName: b.id,
        filename: b.filename,
        x: 0, y: 0, width: 0, height: 0
    }));

    const allSprites = [...atlasSprites, ...blobSprites];
    console.log(`\nTotal sprites: ${allSprites.length} (${atlasSprites.length} from atlases, ${blobSprites.length} from blobs)`);

    const allResources = [...collector.resources, ...collector.blobs];
    const descriptors = getAtlasDescriptors();

    const result: ExportResult = {
        capturedAt: new Date().toISOString(),
        gameUrl: CONFIG.gameUrl,
        resources: allResources,
        atlases: [...parseDescriptors(descriptors).values()].map(p => p.descriptor),
        slicedSprites: allSprites,
        stats: {
            totalResources: allResources.length,
            totalSize: allResources.reduce((sum, r) => sum + r.size, 0),
            atlasesDetected: descriptors.size,
            spritesExtracted: allSprites.length
        }
    };

    console.log('Exporting results...');
    await exportToJson(result);
    await exportToCsv(result);

    await browser.close();

    console.log('\nDone!');
    console.log(`Atlas sprites: ${CONFIG.atlasDir}`);
    console.log(`Blob sprites: ${CONFIG.blobDir}`);
}

main().catch(console.error);

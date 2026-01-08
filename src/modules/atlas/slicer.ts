import sharp from 'sharp';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import { AtlasDescriptor, AtlasFrame, SlicedSprite } from '../../types';
import { CONFIG } from '../../config';

export async function sliceAtlasByDescriptor(
    atlasPath: string,
    atlasId: string,
    frames: AtlasFrame[],
    originalSize?: { w: number; h: number }
): Promise<SlicedSprite[]> {
    const sprites: SlicedSprite[] = [];
    const outputDir = join(CONFIG.atlasDir, atlasId);
    await mkdir(outputDir, { recursive: true });

    const metadata = await sharp(atlasPath).metadata();
    if (!metadata.width || !metadata.height) return sprites;

    let scaleX = 1;
    let scaleY = 1;

    if (originalSize) {
        scaleX = metadata.width / originalSize.w;
        scaleY = metadata.height / originalSize.h;
    }

    for (const frame of frames) {
        try {
            const x = Math.floor(frame.x * scaleX);
            const y = Math.floor(frame.y * scaleY);
            const width = Math.floor(frame.width * scaleX);
            const height = Math.floor(frame.height * scaleY);

            if (x < 0 || y < 0 || width <= 0 || height <= 0) continue;
            if (x + width > metadata.width || y + height > metadata.height) continue;

            const filename = `${frame.name}.png`;

            await sharp(atlasPath)
                .extract({ left: x, top: y, width, height })
                .toFile(join(outputDir, filename));

            sprites.push({
                atlasId,
                spriteName: frame.name,
                filename,
                x, y, width, height
            });
        } catch {
            continue;
        }
    }

    return sprites;
}

export async function sliceAtlasByCCL(
    atlasPath: string,
    atlasId: string
): Promise<SlicedSprite[]> {
    const sprites: SlicedSprite[] = [];
    const outputDir = join(CONFIG.atlasDir, atlasId);
    await mkdir(outputDir, { recursive: true });

    const image = sharp(atlasPath);
    const { data, info } = await image.raw().ensureAlpha().toBuffer({ resolveWithObject: true });

    const frames = findSpriteBounds(data, info.width, info.height);

    for (let i = 0; i < frames.length; i++) {
        const frame = frames[i];
        const spriteName = `sprite_${i.toString().padStart(3, '0')}`;
        const filename = `${spriteName}.png`;

        await sharp(atlasPath)
            .extract({
                left: frame.x,
                top: frame.y,
                width: frame.width,
                height: frame.height
            })
            .toFile(join(outputDir, filename));

        sprites.push({
            atlasId,
            spriteName,
            filename,
            x: frame.x,
            y: frame.y,
            width: frame.width,
            height: frame.height
        });
    }

    return sprites;
}

function findSpriteBounds(
    data: Buffer,
    width: number,
    height: number
): AtlasFrame[] {
    const visited = new Set<number>();
    const frames: AtlasFrame[] = [];
    const ALPHA_THRESHOLD = 10;
    const MIN_SPRITE_SIZE = 16;

    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            const alpha = data[idx + 3];

            if (alpha > ALPHA_THRESHOLD && !visited.has(y * width + x)) {
                const box = floodFill(data, width, height, x, y, visited, ALPHA_THRESHOLD);

                const w = box.maxX - box.minX + 1;
                const h = box.maxY - box.minY + 1;

                if (w >= MIN_SPRITE_SIZE && h >= MIN_SPRITE_SIZE) {
                    frames.push({
                        name: `sprite_${frames.length}`,
                        x: box.minX,
                        y: box.minY,
                        width: w,
                        height: h
                    });
                }
            }
        }
    }

    return mergeCloseFrames(frames);
}

interface BoundingBox {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}

function floodFill(
    data: Buffer,
    width: number,
    height: number,
    startX: number,
    startY: number,
    visited: Set<number>,
    threshold: number
): BoundingBox {
    const stack: [number, number][] = [[startX, startY]];
    const box: BoundingBox = {
        minX: startX,
        minY: startY,
        maxX: startX,
        maxY: startY
    };

    while (stack.length > 0) {
        const [x, y] = stack.pop()!;
        const key = y * width + x;

        if (visited.has(key)) continue;
        if (x < 0 || x >= width || y < 0 || y >= height) continue;

        const idx = key * 4;
        if (data[idx + 3] <= threshold) continue;

        visited.add(key);

        box.minX = Math.min(box.minX, x);
        box.minY = Math.min(box.minY, y);
        box.maxX = Math.max(box.maxX, x);
        box.maxY = Math.max(box.maxY, y);

        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }

    return box;
}

function mergeCloseFrames(frames: AtlasFrame[], gap: number = 4): AtlasFrame[] {
    if (frames.length === 0) return frames;

    const merged: AtlasFrame[] = [];
    const used = new Set<number>();

    for (let i = 0; i < frames.length; i++) {
        if (used.has(i)) continue;

        let current = { ...frames[i] };
        used.add(i);

        let changed = true;
        while (changed) {
            changed = false;
            for (let j = 0; j < frames.length; j++) {
                if (used.has(j)) continue;

                if (framesOverlap(current, frames[j], gap)) {
                    current = mergeTwo(current, frames[j]);
                    used.add(j);
                    changed = true;
                }
            }
        }

        merged.push(current);
    }

    return merged;
}

function framesOverlap(a: AtlasFrame, b: AtlasFrame, gap: number): boolean {
    return !(
        a.x + a.width + gap < b.x ||
        b.x + b.width + gap < a.x ||
        a.y + a.height + gap < b.y ||
        b.y + b.height + gap < a.y
    );
}

function mergeTwo(a: AtlasFrame, b: AtlasFrame): AtlasFrame {
    const minX = Math.min(a.x, b.x);
    const minY = Math.min(a.y, b.y);
    const maxX = Math.max(a.x + a.width, b.x + b.width);
    const maxY = Math.max(a.y + a.height, b.y + b.height);

    return {
        name: a.name,
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY
    };
}

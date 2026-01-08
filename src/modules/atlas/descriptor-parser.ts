import { AtlasDescriptor, AtlasFrame } from '../../types';

interface TexturePackerFrame {
    frame: { x: number; y: number; w: number; h: number };
    rotated: boolean;
    trimmed: boolean;
}

interface TexturePackerAtlas {
    frames: Record<string, TexturePackerFrame>;
    meta: {
        image: string;
        size: { w: number; h: number };
    };
}

export interface ParsedAtlas {
    descriptor: AtlasDescriptor;
    originalSize: { w: number; h: number };
}

export function parseDescriptors(
    descriptorBuffers: Map<string, Buffer>
): Map<string, ParsedAtlas> {
    const atlasMap = new Map<string, ParsedAtlas>();

    for (const [, buffer] of descriptorBuffers) {
        try {
            const json = JSON.parse(buffer.toString());
            parseBundle(json, atlasMap);
        } catch {
            continue;
        }
    }

    return atlasMap;
}

function parseBundle(json: any, atlasMap: Map<string, ParsedAtlas>): void {
    if (Array.isArray(json)) {
        for (const item of json) {
            parseBundle(item, atlasMap);
        }
        return;
    }

    if (json.tex) {
        for (const [atlasName, atlasData] of Object.entries(json.tex)) {
            const atlas = atlasData as TexturePackerAtlas;
            if (!atlas.frames || !atlas.meta) continue;

            const frames: AtlasFrame[] = [];
            for (const [spriteName, spriteData] of Object.entries(atlas.frames)) {
                frames.push({
                    name: spriteName.replace('.png', ''),
                    x: spriteData.frame.x,
                    y: spriteData.frame.y,
                    width: spriteData.frame.w,
                    height: spriteData.frame.h
                });
            }

            if (frames.length > 0) {
                atlasMap.set(atlasName, {
                    descriptor: {
                        imageFile: atlasName,
                        frames
                    },
                    originalSize: atlas.meta.size
                });
            }
        }
    }

    if (typeof json === 'object') {
        for (const value of Object.values(json)) {
            if (typeof value === 'object' && value !== null) {
                parseBundle(value, atlasMap);
            }
        }
    }
}

export function matchAtlasToFile(
    atlasName: string,
    resources: { filename: string; url: string }[]
): string | null {
    for (const res of resources) {
        const urlLower = res.url.toLowerCase();
        if (urlLower.includes(`${atlasName}_level`) ||
            urlLower.includes(`${atlasName}.`)) {
            return res.filename;
        }
    }
    return null;
}

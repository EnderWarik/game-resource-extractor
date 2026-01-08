export interface CapturedResource {
    id: string;
    url: string;
    filename: string;
    mimeType: string;
    size: number;
    width?: number;
    height?: number;
    isAtlas: boolean;
    timestamp: number;
}

export interface AtlasFrame {
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface AtlasDescriptor {
    imageFile: string;
    frames: AtlasFrame[];
}

export interface SlicedSprite {
    atlasId: string;
    spriteName: string;
    filename: string;
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface ExportResult {
    capturedAt: string;
    gameUrl: string;
    resources: CapturedResource[];
    atlases: AtlasDescriptor[];
    slicedSprites: SlicedSprite[];
    stats: {
        totalResources: number;
        totalSize: number;
        atlasesDetected: number;
        spritesExtracted: number;
    };
}

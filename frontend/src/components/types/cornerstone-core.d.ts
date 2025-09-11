// Cornerstone Core 타입 정의
declare module "cornerstone-core" {
    export interface Image {
        imageId: string;
        width: number;
        height: number;
        rows: number;
        columns: number;
        intercept: number;
        slope: number;
        windowCenter: number;
        windowWidth: number;
        render: (enabledElement: EnabledElement, invalidated: boolean) => void;
        getPixelData: () => Uint16Array | Int16Array | Uint8Array;
    }

    export interface EnabledElement {
        element: HTMLElement;
        image?: Image;
        viewport: Viewport;
        canvas: HTMLCanvasElement;
        invalid: boolean;
        needsRedraw: boolean;
    }

    export interface Viewport {
        scale: number;
        translation: { x: number; y: number };
        voi: {
            windowWidth: number;
            windowCenter: number;
        };
        invert: boolean;
        pixelReplication: boolean;
        rotation: number;
        hflip: boolean;
        vflip: boolean;
        modalityLUT?: any;
        voiLUT?: any;
    }


    const cornerstone: {
        enable: typeof enable;
        disable: typeof disable;
        displayImage: typeof displayImage;
        loadImage: typeof loadImage;
        loadAndCacheImage: typeof loadAndCacheImage;
        registerImageLoader: typeof registerImageLoader;
        getViewport: typeof getViewport;
        setViewport: typeof setViewport;
        resize: typeof resize;
        reset: typeof reset;
        invalidate: typeof invalidate;
        draw: typeof draw;
        getImage: typeof getImage;
        getEnabledElement: typeof getEnabledElement;
        getEnabledElements?: typeof getEnabledElements;
    };

    export = cornerstone; // ← import * as cornerstone ... 과 호환
}
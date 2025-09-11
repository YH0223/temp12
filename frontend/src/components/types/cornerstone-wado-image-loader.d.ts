// types/cornerstone-wado-image-loader.d.ts
declare module 'cornerstone-wado-image-loader' {
    export const external: {
        cornerstone: any;
        dicomParser: any;
    };

    export const wadouri: {
        loadImage: (imageId: string) => Promise<any>;
        // (선택) dataSetCacheManager 등 필요 시 추가
    };

    export const wadors: {
        loadImage: (imageId: string) => Promise<any>;
    };
}

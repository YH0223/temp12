// src/lib/cornerstone/setup.ts
'use client';

let initPromise: Promise<any> | null = null;
let _cs: any | null = null;
let _tools: any | null = null;

export async function setupCornerstone() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
        const csMod = await import('cornerstone-core');
        const cornerstone: any = (csMod as any).default ?? csMod;

        const dpMod = await import('dicom-parser');
        const dicomParser: any = (dpMod as any).default ?? dpMod;

        const wadoMod = await import('cornerstone-wado-image-loader');
        const wado: any = (wadoMod as any).default ?? wadoMod;

        const mathMod = await import('cornerstone-math');
        const cornerstoneMath: any = (mathMod as any).default ?? mathMod;

        const toolsMod = await import('cornerstone-tools'); // ★ 추가
        const cornerstoneTools: any = (toolsMod as any).default ?? toolsMod;

        const hammerMod = await import('hammerjs');
        const Hammer: any = (hammerMod as any).default ?? (hammerMod as any);

        // wado external
        wado.external.cornerstone = cornerstone;
        wado.external.dicomParser = dicomParser;

        // 워커/코덱 설정(필요시 경로 수정)
        wado.webWorkerManager.initialize({
            maxWebWorkers: navigator.hardwareConcurrency ? Math.min(4, navigator.hardwareConcurrency) : 2,
            startWebWorkersOnDemand: true,
            taskConfiguration: { decodeTask: { initializeCodecsOnStartup: false, strict: false } },
            webWorkerPath: '/cornerstone/webWorker.js',
            codecsPath: '/cornerstone/codecs.js',
        });

        // 필요시 인증 헤더
        wado.configure({
            beforeSend: (xhr: XMLHttpRequest) => {
                const token = localStorage.getItem('accessToken');
                if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                xhr.setRequestHeader(
                    'Accept',
                    'multipart/related; type="application/octet-stream", application/octet-stream, application/dicom, image/jpeg, image/jp2'
                );
            },
            useWebWorkers: true,
        });

        // 로더 등록
        if (wado?.wadors?.loadImage) {
            cornerstone.registerImageLoader('wadors', wado.wadors.loadImage);
            if (wado?.wadors?.metaData?.provider) {
                cornerstone.metaData?.addProvider?.(wado.wadors.metaData.provider);
            }
        }
        if (wado?.wadouri?.loadImage) {
            cornerstone.registerImageLoader('wadouri', wado.wadouri.loadImage);
        }

        // ★ cornerstone-tools 설정
        cornerstoneTools.external.cornerstone = cornerstone;
        cornerstoneTools.external.cornerstoneMath = cornerstoneMath;
        cornerstoneTools.external.Hammer = Hammer;

        try { cornerstoneTools.init({ globalToolSyncEnabled: true }); } catch {}

        const { LengthTool, AngleTool, RectangleRoiTool, PanTool, ZoomTool, StackScrollTool, WwwcTool } = cornerstoneTools;
        [LengthTool, AngleTool, RectangleRoiTool, PanTool, ZoomTool, StackScrollTool, WwwcTool].forEach((T: any) => {
            try { cornerstoneTools.addTool(T); } catch {}
        });

        // 풀 조정
        cornerstone.imageLoadPoolManager.maxNumRequests = 6;

        _cs = cornerstone;
        _tools = cornerstoneTools;
    })();

    return initPromise;
}

export async function getCornerstone(): Promise<any> {
    if (!_cs) await setupCornerstone();
    return _cs!;
}

export function getCornerstoneTools(): any {
    if (!_tools) throw new Error('cornerstone-tools not initialized. Call setupCornerstone() first.');
    return _tools!;
}

// src/lib/cornerstone/setup.ts
'use client';

let initPromise: Promise<any> | null = null;
let csSingleton: any | null = null;
let toolsSingleton: any | null = null;

export async function setupCornerstone(): Promise<{ cornerstone: any; tools: any }> {
    if (typeof window === 'undefined') return { cornerstone: null, tools: null };
    if (csSingleton && toolsSingleton) return { cornerstone: csSingleton, tools: toolsSingleton };
    if (initPromise) return initPromise as any;

    initPromise = (async () => {
        const csMod = await import('cornerstone-core');
        const cornerstone: any = (csMod as any).default ?? csMod;

        const mathMod = await import('cornerstone-math');
        const cornerstoneMath: any = (mathMod as any).default ?? mathMod;

        const hammerMod = await import('hammerjs');
        const Hammer: any = (hammerMod as any).default ?? (hammerMod as any);

        const dpMod = await import('dicom-parser');
        const dicomParser: any = (dpMod as any).default ?? dpMod;

        const loaderMod = await import('cornerstone-wado-image-loader');
        const wado: any = (loaderMod as any).default ?? loaderMod;

        const toolsMod = await import('cornerstone-tools');
        const tools: any = (toolsMod as any).default ?? toolsMod;

        // --- wado externals & config
        wado.external.cornerstone = cornerstone;
        wado.external.dicomParser = dicomParser;
        wado.configure({
            useWebWorkers: false,
            beforeSend: (xhr: XMLHttpRequest) => {
                try {
                    xhr.setRequestHeader(
                        'Accept',
                        'multipart/related; type="application/octet-stream", application/octet-stream, application/dicom, image/jpeg, image/jp2'
                    );
                    const token = localStorage.getItem('accessToken');
                    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                } catch {}
            },
        });

        // --- tools externals → init → addTool (이 순서 중요)
        tools.external.cornerstone = cornerstone;
        tools.external.cornerstoneMath = cornerstoneMath;
        tools.external.Hammer = Hammer;

        if (!toolsSingleton) {
            try { tools.init({ showSVGCursors: true, globalToolSyncEnabled: true }); } catch {}

            // 측정/조작 툴
            try { tools.addTool(tools.LengthTool); } catch {}
            try { tools.addTool(tools.AngleTool); } catch {}
            try { tools.addTool(tools.RectangleRoiTool); } catch {}
            try { tools.addTool(tools.PanTool); } catch {}
            try { tools.addTool(tools.ZoomTool); } catch {}

            // 스택/휠/윈도우윙(권장)
            try { tools.addTool(tools.StackScrollTool); } catch {}
            try { tools.addTool(tools.StackScrollMouseWheelTool); } catch {}
            try { tools.addTool(tools.WwwcTool); } catch {}
            try { tools.addTool(tools.WwwcRegionTool); } catch {}

            // segmentation 경고 제거(모듈이 로드되어 있으면)
            try {
                const seg = tools.getModule?.('segmentation');
                if (seg?.configuration) {
                    const lut = buildColorLUT(256);           // ← 같은 파일 하단에 정의
                    seg.configuration.colorLUT = lut;
                    seg.configuration.segmentsPerLabelmap = lut.length;
                }
            } catch {}

            toolsSingleton = tools;
        }

        // 이벤트 로그(선택)
        try {
            const events = (cornerstone as any).events ?? (cornerstone as any).eventTarget;
            events?.addEventListener?.('cornerstoneimageloadfailed', (e: any) => {
                console.error('[cornerstone] image load failed', e?.detail);
            });
            events?.addEventListener?.('cornerstoneimageloadprogress', (e: any) => {
                const { imageId, percentComplete } = e?.detail || {};
                console.log('[cornerstone] progress', percentComplete, imageId);
            });
        } catch {}

        csSingleton = cornerstone;
        return { cornerstone, tools };
    })();

    return initPromise as any;
}

export function getCornerstone(): any {
    if (!csSingleton) throw new Error('Cornerstone not initialized. Call await setupCornerstone() first.');
    return csSingleton;
}

export function getCornerstoneTools(): any {
    if (!toolsSingleton) throw new Error('Tools not initialized. Call await setupCornerstone() first.');
    return toolsSingleton;
}

/** ===== 아래 두 유틸을 같은 파일에 두어 TS2304 예방 ===== */
function buildColorLUT(n: number) {
    const arr: number[][] = new Array(n);
    for (let i = 0; i < n; i++) {
        const hue = (i * 137) % 360;
        const [r, g, b] = hslToRgb(hue / 360, 0.6, 0.5);
        arr[i] = [r, g, b, 255]; // RGBA
    }
    // 필요 시 0번 인덱스를 완전 투명으로
    // arr[0] = [0, 0, 0, 0];
    return arr;
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
    if (s === 0) {
        const v = Math.round(l * 255);
        return [v, v, v];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const tc = (t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };
    const r = Math.round(tc(h + 1 / 3) * 255);
    const g = Math.round(tc(h) * 255);
    const b = Math.round(tc(h - 1 / 3) * 255);
    return [r, g, b];
}

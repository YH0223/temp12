'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigation } from '@/contexts/AppContext';
import { setupCornerstone } from '@/lib/cornerstone/setup';
import { useDicomStudy, useDicomLoadingState } from '@/hooks/useDicomData';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
    ArrowLeft,
    ZoomIn,
    ZoomOut,
    Eye,
    Play,
    Pause,
    RotateCcw,
    RotateCw,
} from 'lucide-react';
import { CornerstoneViewport } from '@/components/viewer/CornerstoneViewport';
import { usePrefetchCornerstone } from '@/hooks/usePreFetchCornerStone';
import { getCornerstone, getCornerstoneTools } from '@/lib/cornerstone/setup';

interface ViewerPageProps {
    studyKey: number;
}
type WheelMode = 'stack' | 'zoom' | 'mixed';

// ▼ 타일(뷰포트)별 상태: WW/WC 추가
type ViewportState = {
    seriesIndex: number | null;
    imageIndex: number;
    wc: number; // window center
    ww: number; // window width
};

// 기본 WL/WW 프리셋
const WL_PRESETS: Record<string, { wc: number; ww: number }> = {
    'Soft Tissue': { wc: 40, ww: 400 },
    Lung: { wc: -600, ww: 1500 },
    Bone: { wc: 300, ww: 1500 },
    Brain: { wc: 40, ww: 80 },
};

const DEFAULT_WC = 40;
const DEFAULT_WW = 400;

export function ViewerPage({ studyKey }: ViewerPageProps) {
    // Cornerstone 초기화
    useEffect(() => {
        (async () => {
            try {
                await setupCornerstone();
            } catch (err) {
                console.warn('Cornerstone already initialized:', err);
            }
        })();
    }, []);

    const { navigateTo } = useNavigation();
    const { manifest, isLoading, error, progress, reload } = useDicomStudy(studyKey);
    const loadingState = useDicomLoadingState();

    // Series & 이미지 인덱스 상태
    const [selectedSeriesIndex, setSelectedSeriesIndex] = useState<number | null>(null);
    const [currentImageIndex, setCurrentImageIndex] = useState(0);

    // 전역(공통) 상태
    const [zoom, setZoom] = useState(1);
    const [invert, setInvert] = useState(false);
    const [wheelBehavior, setWheelBehavior] = useState<WheelMode>('mixed');
    const [annotations, setAnnotations] = useState(true);
    const [interpolate, setInterpolate] = useState(true);
    const [rotation, setRotation] = useState(0);

    // Cine 재생
    const [isPlaying, setIsPlaying] = useState(false);
    const fpsRef = useRef(12);
    const rafRef = useRef<number | null>(null);
    const lastTimeRef = useRef(0);

    // 멀티뷰포트
    const [layout, setLayout] = useState<{ rows: number; cols: number }>({ rows: 1, cols: 1 });
    const [activeViewport, setActiveViewport] = useState(0);
    const viewportCount = layout.rows * layout.cols;

    // ▼ 뷰포트 배열(각 타일별 wc/ww 보유)
    const [viewports, setViewports] = useState<ViewportState[]>([
        { seriesIndex: null, imageIndex: 0, wc: DEFAULT_WC, ww: DEFAULT_WW },
    ]);

    // 시리즈별 imageIds 캐시
    const seriesImageIds = useMemo(() => {
        const map = new Map<number, string[]>();
        (manifest?.series ?? []).forEach((s, i) => {
            const ids = (s.instances ?? [])
                .map((inst) => inst.fileUrl)
                .filter((u): u is string => !!u)
                .map((u) => `wadouri:${u}`);
            map.set(i, ids);
        });
        return map;
    }, [manifest]);

    // 좌클릭에 바인딩할 활성 툴 변경
    const setActiveTool = async (toolName: 'Length' | 'Angle' | 'RectangleRoi') => {
        const cs: any = await getCornerstone();
        const tools: any = getCornerstoneTools();
        const enabled = cs.getEnabledElements?.() ?? [];
        const setActiveForEl =
            tools.setToolActiveForElement?.bind(tools) ??
            ((el: any, name: string, opts?: any) => tools.setToolActive(name, { ...opts, element: el }));
        const setPassiveForEl =
            tools.setToolPassiveForElement?.bind(tools) ??
            ((el: any, name: string) => tools.setToolPassive(name, { element: el }));

        enabled.forEach(({ element }: any) => {
            setActiveForEl(element, toolName, { mouseButtonMask: 1 });
            setActiveForEl(element, 'Zoom', { mouseButtonMask: 2 });
            setActiveForEl(element, 'Pan', { mouseButtonMask: 4 });
            (['Length', 'Angle', 'RectangleRoi'] as const).forEach((n) => {
                if (n !== toolName) setPassiveForEl(element, n);
            });
        });
    };

    const clearAllAnnotations = async () => {
        const cs: any = await getCornerstone();
        const tools: any = getCornerstoneTools();
        const enabled = cs.getEnabledElements?.() ?? [];
        enabled.forEach(({ element }: any) => {
            tools.clearToolState?.(element, 'Length');
            tools.clearToolState?.(element, 'Angle');
            tools.clearToolState?.(element, 'RectangleRoi');
            cs.updateImage?.(element);
        });
    };

    // Study 로드 시 첫 시리즈 자동 선택
    useEffect(() => {
        if (manifest && manifest.series.length > 0 && selectedSeriesIndex == null) {
            setSelectedSeriesIndex(0);
            setCurrentImageIndex(0);
        }
    }, [manifest, selectedSeriesIndex]);

    // 레이아웃 바뀌면 길이 맞추기
    useEffect(() => {
        setViewports((prev) => {
            const next = Array.from({ length: viewportCount }, (_, i) =>
                    prev[i] ?? {
                        seriesIndex: selectedSeriesIndex ?? 0,
                        imageIndex: i,
                        wc: DEFAULT_WC,
                        ww: DEFAULT_WW,
                    },
            );
            return next;
        });
    }, [viewportCount, selectedSeriesIndex]);

    // 선택된 시리즈 기준으로 연속 슬라이스 채우기
    useEffect(() => {
        if (selectedSeriesIndex == null) return;
        const ids = seriesImageIds.get(selectedSeriesIndex) ?? [];
        if (ids.length === 0) return;

        setViewports(
            Array.from({ length: viewportCount }, (_, i) => ({
                seriesIndex: selectedSeriesIndex,
                imageIndex: Math.min(currentImageIndex + i, Math.max(0, ids.length - 1)),
                wc: DEFAULT_WC,
                ww: DEFAULT_WW,
            })),
        );
        setActiveViewport(0);
    }, [selectedSeriesIndex, currentImageIndex, viewportCount, seriesImageIds]);

    // 시리즈 카드를 클릭하면 "활성 타일"에만 할당
    const assignSeriesToActiveViewport = (seriesIdx: number) => {
        const ids = seriesImageIds.get(seriesIdx) ?? [];
        setViewports((vps) => {
            const copy = [...vps];
            const prevIdx = copy[activeViewport]?.imageIndex ?? 0;
            copy[activeViewport] = {
                ...copy[activeViewport],
                seriesIndex: seriesIdx,
                imageIndex: Math.min(prevIdx, Math.max(0, ids.length - 1)),
                // wc/ww는 유지(필요하면 기본값으로 초기화)
                // wc: DEFAULT_WC,
                // ww: DEFAULT_WW,
            };
            return copy;
        });
    };

    // 전체 선택 변경(초기 UX 보존용 - 필요 없으면 제거 가능)
    const handleSeriesSelect = (idx: number) => {
        setSelectedSeriesIndex(idx);
        setCurrentImageIndex(0);
        setZoom(1);
        setInvert(false);
        setRotation(0);
    };

    // 활성 타일 참조 & 패치 헬퍼
    const vp = viewports[activeViewport];
    const setActiveVP = (patch: Partial<ViewportState>) => {
        setViewports((prev) => {
            const copy = [...prev];
            copy[activeViewport] = { ...copy[activeViewport], ...patch };
            return copy;
        });
    };

    // 현재 선택된 시리즈
    const selectedSeries =
        selectedSeriesIndex != null ? manifest?.series[selectedSeriesIndex] ?? null : null;

    // 현재 시리즈 imageIds (wadouri)
    const imageIds = useMemo(() => {
        return (selectedSeries?.instances ?? [])
            .map((inst) => inst.fileUrl)
            .filter((u): u is string => !!u)
            .map((u) => `wadouri:${u}`);
    }, [selectedSeries]);

    // 인접 슬라이스 프리페치
    usePrefetchCornerstone(imageIds, currentImageIndex);

    // 슬라이스 이동
    const handleImageNavigation = (dir: 'prev' | 'next') => {
        if (!imageIds.length) return;
        if (dir === 'prev') setCurrentImageIndex((v) => Math.max(0, v - 1));
        else setCurrentImageIndex((v) => Math.min(imageIds.length - 1, v + 1));
    };

    // 줌 제어(전역)
    const handleZoom = (dir: 'in' | 'out') => {
        setZoom((z) => (dir === 'in' ? Math.min(z * 1.2, 5) : Math.max(z / 1.2, 0.1)));
    };

    // 전체 리셋: 활성 타일의 WW/WC만 초기화 + 전역 값은 전역대로
    const resetAll = () => {
        setActiveVP({ wc: DEFAULT_WC, ww: DEFAULT_WW });
        setZoom(1);
        setInvert(false);
        setRotation(0);
    };

    // Cine 루프
    useEffect(() => {
        if (!isPlaying || imageIds.length <= 1) return;
        const step = (t: number) => {
            if (!lastTimeRef.current) lastTimeRef.current = t;
            const dt = t - lastTimeRef.current;
            const interval = 1000 / fpsRef.current;
            if (dt >= interval) {
                setCurrentImageIndex((v) => (v + 1) % imageIds.length);
                lastTimeRef.current = t;
            }
            rafRef.current = requestAnimationFrame(step);
        };
        rafRef.current = requestAnimationFrame(step);
        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
            lastTimeRef.current = 0;
        };
    }, [isPlaying, imageIds.length]);

    // 로딩/에러/빈 상태 처리
    if (studyKey == null) {
        return (
            <div className="h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-300 mb-4">DICOM 뷰어</h2>
                    <p className="text-gray-500 mb-6">Study가 선택되지 않았습니다.</p>
                    <Button onClick={() => navigateTo('search')} variant="outline">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        검색으로 돌아가기
                    </Button>
                </div>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-300 mb-4">DICOM 로딩 중...</h2>
                    <div className="w-64 bg-gray-700 rounded-full h-2 mb-4">
                        <div
                            className="bg-red-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                    <p className="text-gray-500">{progress.toFixed(0)}% 완료</p>
                    {loadingState.currentFile && (
                        <p className="text-sm text-gray-600 mt-2">로딩 중: {loadingState.currentFile}</p>
                    )}
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-red-400 mb-4">로딩 오류</h2>
                    <p className="text-gray-400 mb-6">{error}</p>
                    <div className="space-x-4">
                        <Button onClick={reload} variant="outline">
                            다시 시도
                        </Button>
                        <Button onClick={() => navigateTo('search')} variant="ghost">
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            돌아가기
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    if (!manifest) {
        return (
            <div className="h-screen bg-gray-900 flex items-center justify-center">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-300 mb-4">데이터 없음</h2>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen bg-gray-900 flex flex-col">
            {/* 헤더 */}
            <div className="bg-gray-800 border-b border-gray-700 p-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <Button onClick={() => navigateTo('search')} variant="ghost" size="sm">
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            돌아가기
                        </Button>
                        <Separator orientation="vertical" className="h-6" />
                        <div>
                            <h1 className="text-lg font-semibold text-gray-100">{manifest.study.patientName}</h1>
                            <p className="text-sm text-gray-400">
                                {manifest.study.studyDescription} • {manifest.study.studyDate}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center space-x-2">
                        {manifest.study.modality && <Badge variant="outline">{manifest.study.modality}</Badge>}
                        <Badge variant="secondary">{manifest.study.numberOfSeries} Series</Badge>
                        <Badge variant="secondary">{manifest.study.numberOfInstances} Images</Badge>
                    </div>
                </div>
            </div>

            <div className="flex-1 flex min-h-0">
                {/* 사이드바 - Series 목록 */}
                <div className="w-80 h-full bg-gray-850 border-r border-gray-700 overflow-y-auto">
                    <div className="p-4">
                        <h3 className="text-md font-semibold text-gray-200 mb-4">Series 목록</h3>
                        <div className="space-y-2">
                            {manifest.series.map((series, idx) => (
                                <Card
                                    key={series.seriesInstanceUID}
                                    className={`cursor-pointer transition-all ${
                                        selectedSeriesIndex === idx
                                            ? 'border-red-500 bg-red-900/20'
                                            : 'border-gray-600 hover:border-gray-500'
                                    }`}
                                    onClick={() => assignSeriesToActiveViewport(idx)}
                                >
                                    <CardHeader className="pb-2">
                                        <CardTitle className="text-sm text-gray-200">
                                            Series {series.seriesNumber ?? idx + 1}
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="pt-0">
                                        <p className="text-xs text-gray-400 mb-2">
                                            {series.seriesDescription ?? '(no description)'}
                                        </p>
                                        <div className="flex justify-between items-center">
                                            <Badge variant="outline" className="text-xs">
                                                {series.modality}
                                            </Badge>
                                            <span className="text-xs text-gray-500">
                        {series.numberOfInstances} images
                      </span>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                </div>

                {/* 메인 뷰어 영역 */}
                <div className="flex-1 flex flex-col">
                    {/* 뷰어 툴바 */}
                    <div className="bg-gray-800 border-b border-gray-700 p-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center flex-wrap gap-2">
                                {/* 줌 */}
                                <Button variant="outline" size="sm" onClick={() => handleZoom('out')}>
                                    <ZoomOut className="w-4 h-4" />
                                </Button>
                                <span className="text-sm text-gray-400 min-w-16 text-center">
                  {(zoom * 100).toFixed(0)}%
                </span>
                                <Button variant="outline" size="sm" onClick={() => handleZoom('in')}>
                                    <ZoomIn className="w-4 h-4" />
                                </Button>
                                <Separator orientation="vertical" className="h-6" />

                                {/* 회전 */}
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                                >
                                    <RotateCcw className="w-4 h-4" />
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setRotation((r) => (r + 90) % 360)}
                                >
                                    <RotateCw className="w-4 h-4" />
                                </Button>
                                <Separator orientation="vertical" className="h-6" />

                                {/* 반전 */}
                                <Button
                                    variant={invert ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => setInvert((v) => !v)}
                                >
                                    <Eye className="w-4 h-4" />
                                </Button>

                                {/* WL/WC 슬라이더: 활성 타일만 조절 */}
                                <div className="flex items-center gap-2 ml-2">
                                    <span className="text-xs text-gray-400">WC</span>
                                    <input
                                        type="range"
                                        min={-1200}
                                        max={1200}
                                        value={vp?.wc ?? DEFAULT_WC}
                                        onChange={(e) => setActiveVP({ wc: parseInt(e.target.value, 10) })}
                                    />
                                    <span className="text-xs text-gray-400 w-10 text-right">
                    {vp?.wc ?? DEFAULT_WC}
                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-gray-400">WW</span>
                                    <input
                                        type="range"
                                        min={1}
                                        max={4000}
                                        value={vp?.ww ?? DEFAULT_WW}
                                        onChange={(e) => setActiveVP({ ww: parseInt(e.target.value, 10) })}
                                    />
                                    <span className="text-xs text-gray-400 w-10 text-right">
                    {vp?.ww ?? DEFAULT_WW}
                  </span>
                                </div>

                                {/* 프리셋: 활성 타일에만 적용 */}
                                <div className="flex items-center gap-2 ml-2">
                                    {Object.keys(WL_PRESETS).map((name) => (
                                        <Button
                                            key={name}
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setActiveVP({ wc: WL_PRESETS[name].wc, ww: WL_PRESETS[name].ww })
                                            }
                                        >
                                            {name}
                                        </Button>
                                    ))}
                                </div>

                                {/* 휠 동작 */}
                                <select
                                    className="ml-2 px-2 py-1 border rounded bg-gray-900 text-sm"
                                    value={wheelBehavior}
                                    onChange={(e) => setWheelBehavior(e.target.value as any)}
                                    title="Wheel behavior"
                                >
                                    <option value="slice">Wheel: Slice</option>
                                    <option value="zoom">Wheel: Zoom</option>
                                    <option value="mixed">Wheel: Mixed</option>
                                </select>

                                {/* 주석/보간 */}
                                <label className="ml-2 text-xs text-gray-300 flex items-center gap-1">
                                    <input
                                        type="checkbox"
                                        checked={annotations}
                                        onChange={(e) => setAnnotations(e.target.checked)}
                                    />
                                    Annotations
                                </label>
                                <label className="ml-2 text-xs text-gray-300 flex items-center gap-1">
                                    <input
                                        type="checkbox"
                                        checked={interpolate}
                                        onChange={(e) => setInterpolate(e.target.checked)}
                                    />
                                    Interpolation
                                </label>
                                <Separator orientation="vertical" className="h-6" />

                                {/* Measurement 툴 */}
                                <div className="flex items-center gap-1">
                                    <Button variant="outline" size="sm" onClick={() => setActiveTool('Length')}>
                                        Length
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => setActiveTool('Angle')}>
                                        Angle
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setActiveTool('RectangleRoi')}
                                    >
                                        Rect ROI
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={clearAllAnnotations}
                                        title="모든 뷰포트의 측정/ROI 삭제"
                                    >
                                        Clear
                                    </Button>
                                </div>

                                {/* 레이아웃 */}
                                <div className="flex items-center gap-1 ml-2">
                                    <Button variant="outline" size="sm" onClick={() => setLayout({ rows: 1, cols: 1 })}>
                                        1×1
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => setLayout({ rows: 1, cols: 2 })}>
                                        1×2
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => setLayout({ rows: 2, cols: 2 })}>
                                        2×2
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => setLayout({ rows: 3, cols: 3 })}>
                                        3×3
                                    </Button>
                                </div>

                                {/* 리셋 */}
                                <Button className="ml-2" variant="outline" size="sm" onClick={resetAll}>
                                    Reset
                                </Button>
                            </div>

                            {/* 씨네 컨트롤 */}
                            {selectedSeries && imageIds.length > 0 && (
                                <div className="flex items-center gap-3">
                                    <div className="text-sm text-gray-400">
                                        이미지 {currentImageIndex + 1} / {imageIds.length}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setCurrentImageIndex((v) => Math.max(0, v - 1))}
                                            disabled={currentImageIndex === 0}
                                        >
                                            이전
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setCurrentImageIndex((v) => Math.min(imageIds.length - 1, v + 1))}
                                            disabled={currentImageIndex >= imageIds.length - 1}
                                        >
                                            다음
                                        </Button>
                                        <div className="flex items-center gap-2 ml-2">
                                            <input
                                                type="number"
                                                className="w-14 px-2 py-1 border rounded bg-gray-900 text-sm"
                                                defaultValue={fpsRef.current}
                                                min={1}
                                                max={60}
                                                onChange={(e) => (fpsRef.current = Math.max(1, Math.min(60, Number(e.target.value) || 12)))}
                                                title="FPS"
                                            />
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => setIsPlaying((p) => !p)}
                                                disabled={imageIds.length <= 1}
                                                title="Space"
                                            >
                                                {isPlaying ? (
                                                    <span className="flex items-center gap-1">
                            <Pause className="w-4 h-4" /> Pause
                          </span>
                                                ) : (
                                                    <span className="flex items-center gap-1">
                            <Play className="w-4 h-4" /> Play
                          </span>
                                                )}
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 이미지 표시 영역 */}
                    <div className="flex-1 bg-black relative overflow-hidden">
                        {manifest.series.length > 0 ? (
                            <div
                                className="w-full h-full grid gap-[2px] bg-gray-800"
                                style={{
                                    gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
                                    gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
                                }}
                                onContextMenu={(e) => e.preventDefault()}
                            >
                                {Array.from({ length: viewportCount }).map((_, i) => {
                                    const vp = viewports[i];
                                    const sIdx = vp?.seriesIndex ?? selectedSeriesIndex ?? 0;
                                    const ids = seriesImageIds.get(sIdx) ?? [];

                                    return (
                                        <div
                                            key={`viewport-${i}`}
                                            className={`relative ${
                                                activeViewport === i ? 'ring-2 ring-red-500' : 'ring-1 ring-gray-700'
                                            }`}
                                            onClick={() => setActiveViewport(i)}
                                        >
                                            {ids.length > 0 ? (
                                                <CornerstoneViewport
                                                    imageIds={ids}
                                                    index={Math.min(vp?.imageIndex ?? 0, Math.max(0, ids.length - 1))}
                                                    onIndexChange={(next) =>
                                                        setViewports((prev) => {
                                                            const copy = [...prev];
                                                            copy[i] = { ...copy[i], seriesIndex: sIdx, imageIndex: next };
                                                            return copy;
                                                        })
                                                    }
                                                    // ▼ 타일별 WW/WC 전달
                                                    windowCenter={vp?.wc ?? DEFAULT_WC}
                                                    windowWidth={vp?.ww ?? DEFAULT_WW}
                                                    // 공통 옵션
                                                    zoom={zoom}
                                                    invert={invert}
                                                    fitToWindow
                                                    enablePrefetch
                                                    wheelBehavior={wheelBehavior}
                                                    zoomStep={0.2}
                                                    minZoom={0.1}
                                                    maxZoom={5}
                                                    rotation={rotation as any}
                                                    interpolate={interpolate}
                                                    className="w-full h-full"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
                                                    시리즈를 선택하세요
                                                </div>
                                            )}

                                            {/* 좌상단 오버레이(개별 타일 표기) */}
                                            {annotations && ids.length > 0 && (
                                                <div className="absolute left-1 top-1 text-[10px] bg-black/50 text-gray-100 px-1 py-0.5 rounded pointer-events-none">
                                                    VP {i + 1} • S
                                                    {manifest.series[sIdx]?.seriesNumber ?? sIdx + 1} •{' '}
                                                    {(viewports[i]?.imageIndex ?? 0) + 1}/{ids.length} • WC/W
                                                    {vp?.wc ?? DEFAULT_WC}/{vp?.ww ?? DEFAULT_WW}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-gray-500">
                                Series를 선택해주세요
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

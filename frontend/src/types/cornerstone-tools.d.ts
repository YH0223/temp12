// types/cornerstone-tools.d.ts
declare module 'cornerstone-tools' {
    // v3는 default export 객체
    const cornerstoneTools: {
        // 외부 바인딩
        external: {
            cornerstone?: any;
            cornerstoneMath?: any;
            Hammer?: any;
        };

        // 초기화/전역 레지스트리
        init: (opts?: any) => void;
        addTool: (tool: any) => void;

        // 상태 제어
        setToolActive: (toolName: string, options?: any) => void;
        setToolPassive: (toolName: string) => void;
        setToolEnabled: (toolName: string) => void;
        setToolDisabled: (toolName: string) => void;

        // 툴스테이트 유틸(지우기 등)
        clearToolState?: (element: HTMLElement, toolName: string) => void;

        // 도구들(필요한 것만 나열)
        ZoomTool: any;
        PanTool: any;
        WindowLevelTool: any;
        RotateTool: any;
        LengthTool: any;
        RectangleRoiTool: any;
        CircleRoiTool: any;
        EllipticalRoiTool?: any;
        AngleTool: any;
    };

    export default cornerstoneTools;
}

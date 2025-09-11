declare module 'cornerstone-tools' {
    type MouseButtonMask = 1 | 2 | 4;

    const cornerstoneTools: {
        external: {
            cornerstone?: any;
            cornerstoneMath?: any;
            Hammer?: any;
        };

        init: (opts?: any) => void;
        addTool: (tool: any) => void;

        // 전역 활성화 (빌드/버전에 따라 존재)
        setToolActive?: (toolName: string, opts?: { mouseButtonMask?: MouseButtonMask }) => void;
        setToolPassive?: (toolName: string) => void;
        setToolEnabled?: (toolName: string) => void;
        setToolDisabled?: (toolName: string) => void;

        // 엘리먼트 단위 활성화 (권장)
        setToolActiveForElement?: (el: HTMLElement, toolName: string, opts?: { mouseButtonMask?: MouseButtonMask }) => void;
        setToolPassiveForElement?: (el: HTMLElement, toolName: string) => void;

        clearToolState?: (el: HTMLElement, toolName: string) => void;

        // 사용 도구들
        ZoomTool: any;
        PanTool: any;
        WindowLevelTool: any;
        RotateTool: any;
        LengthTool: any;
        RectangleRoiTool: any;
        AngleTool: any;
    };

    export default cornerstoneTools;
}
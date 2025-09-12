/**
 * 의료 영상 관련 타입 정의
 */

// 환자 정보
export interface Patient {
  id: string;
  name: string;

  studyDate: string;
  modality: ModalityType;
  studyDescription: string;
  images: string[]; // DICOM 이미지 경로
  birthDate?: string;
  patientId?: string;
  studyInstanceUID?: string;
  seriesInstanceUID?: string;
  studyKey: number;
  bodyPart:string;
}

// 의료 영상 모달리티 타입 (DICOM 코드 기준)
export type ModalityType =
    | 'CT'   // Computed Tomography
    | 'MR'   // Magnetic Resonance
    | 'CR'   // Computed Radiography
    | 'DR'   // Digital Radiography
    | 'DX'   // Digital X-Ray
    | 'XA'   // X-Ray Angiography
    | 'US'   // Ultrasound
    | 'ES'   // Endoscopy
    | 'NM'   // Nuclear Medicine
    | 'PT'   // PET (Positron Emission Tomography)
    | 'XR'   // Mammography
    | 'RF'   // Radio Fluoroscopy
    | 'MG'
    | 'OT';  // Other
// 뷰 모드 타입
export type ViewMode = 'login' | 'signup' | 'main' | 'search' | 'viewer'|'admin' |'user-management';

// 뷰어 상태
export interface ViewerState {
  zoomLevel: number;
  brightness: number;
  contrast: number;
  rotation: number;
  pan: {
    x: number;
    y: number;
  };
  windowLevel: {
    width: number;
    center: number;
  };
  invert: boolean;
  measureMode: boolean;
}

// 썸네일 상태
export interface ThumbnailState {
  selectedIndex: number;
  scrollIndex: number;
  visibleCount: number;
}

// 측정 도구 타입
export type MeasurementTool = 
  | 'length'    // 길이 측정
  | 'angle'     // 각도 측정
  | 'rectangle' // 사각형 ROI
  | 'circle'    // 원형 ROI
  | 'ellipse'   // 타원형 ROI
  | 'freehand'; // 자유형 ROI

// 측정 결과
export interface MeasurementResult {
  id: string;
  type: MeasurementTool;
  value: number;
  unit: string;
  coordinates: {
    start: { x: number; y: number };
    end: { x: number; y: number };
  };
  timestamp: string;
}

// DICOM 태그 정보
export interface DicomTag {
  tag: string;
  vr: string;  // Value Representation
  value: any;
  description?: string;
}

// DICOM 메타데이터
export interface DicomMetadata {
  patientName?: string;
  patientID?: string;
  studyDate?: string;
  studyTime?: string;
  modality?: ModalityType;
  studyDescription?: string;
  seriesDescription?: string;
  instanceNumber?: number;
  sliceThickness?: number;
  pixelSpacing?: [number, number];
  imageOrientation?: number[];
  imagePosition?: number[];
  windowCenter?: number;
  windowWidth?: number;
  rescaleIntercept?: number;
  rescaleSlope?: number;
  tags?: DicomTag[];
}

// 영상 정보
export interface ImageInfo {
  imageId: string;
  width: number;
  height: number;
  metadata: DicomMetadata;
  isLoaded: boolean;
  loadTime?: number;
  error?: string;
}

// 검색 필터
export interface SearchFilter {
  patientName?: string;
  patientId?: string;
  studyDate?: {
    from: string;
    to: string;
  };
  modality?: ModalityType[];
  studyDescription?: string;
}

// API 응답 타입
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// 페이지네이션
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// 환자 검색 응답
export interface PatientSearchResponse {
  patients: Patient[];
  pagination: Pagination;
}

// 로그인 요청/응답
export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    username: string;
    name: string;
    role: UserRole;
    permissions: Permission[];
  };
}

// 사용자 역할
export type UserRole = 'admin' | 'doctor' | 'technician' | 'viewer';

// 권한
export type Permission = 
  | 'view_images'
  | 'edit_annotations'
  | 'delete_images'
  | 'manage_users'
  | 'export_images'
  | 'print_images';

// 사용자 정보
export interface User {
  id: string;
  username: string;
  name: string;
  email?: string;
  lastLogin?: string;
  isActive: boolean;
}
// 회원가입 요청 상태
export type SignupStatus = 'pending' | 'approved' | 'rejected';

// 회원가입 요청 정보
export interface SignupRequest {
    id: string;
    name: string;
    username: string;
    phone: string;
    position: string; // 직급
    status: SignupStatus;
    requestDate: string;
    approvedDate?: string;
    rejectedDate?: string;
    approvedBy?: string; // 승인자 ID
    rejectedBy?: string; // 거절자 ID
    rejectionReason?: string; // 거절 사유
}

// 회원가입 승인/거절 요청
export interface ApprovalRequest {
    requestId: string;
    action: 'approve' | 'reject';
    reason?: string; // 거절 시 사유
}

// 회원관리 필터
export interface UserManagementFilter {
    status?: SignupStatus;
    position?: string;
    searchTerm?: string; // 이름 또는 아이디로 검색
}

export interface StudySummaryDto {
    studyKey: number;
    studyUid: string;
    studyDate: string;
    studyTime: string;
    studyDesc: string;
    modality: string;
    bodyPart: string;
    accessionNum: string;
    pid: string;
    pname: string;
}

export interface PagedResponse<T> {
    content: T[];
    page:{
        totalElements: number;
        totalPages: number;
        number: number; // 현재 페이지 번호
        size: number;   // 페이지 크기
    }
}
export interface ReportNoteDto {
    id?: number
    studyKey: number
    findings?: string
    impression?: string
    author?: string
    createdAt?: string
    updatedAt?: string
}
export interface AuthResponse {
    accessToken: string
    refreshToken: string
    username: string
    displayName: string
}
// src/lib/api.ts
"use client"
import axios, { type AxiosError, type AxiosRequestConfig } from "axios"
import type {PagedResponse, StudySummaryDto, AuthResponse, ReportNoteDto} from "@/types/medical.types"
// (필요 시) 타입 정의
export interface PendingSignupDto {
    id: number
    username: string
    displayName?: string
    requestedAt: string // ISO string
}
export interface Page<T> {
    content: T[]
    totalElements: number
    totalPages: number
    number: number // current page
    size: number
}

// 타입도 선언
export interface AuditLog {
    id: number;
    username: string;
    action: string;
    resourceType: string;
    resourceId: string;
    success: boolean;
    clientIp?: string;
    userAgent?: string;
    timestamp: string;
}
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://210.94.241.38:8080"

// axios config에 커스텀 플래그를 쓰기 위한 타입 확장 (재선시도 표시)
declare module "axios" {
    export interface AxiosRequestConfig {
        _retry?: boolean
        _skipAuthFlow?: boolean
    }
}

class ApiClient {
    private baseURL: string

    // ❌ withCredentials: true (쿠키 미사용 시 불필요)
    // ✅ baseURL는 생성자 인자 사용
    private axiosInstance

    constructor(baseURL: string) {
        this.baseURL = baseURL
        this.axiosInstance = axios.create({ baseURL: this.baseURL, withCredentials: false })

        this.axiosInstance.interceptors.request.use((config) => {
            const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null
            if (token) {
                config.headers = config.headers || {};
                (config.headers as any).Authorization = `Bearer ${token}`
            }


            return config
        })

        this.axiosInstance.interceptors.response.use(
            (res) => res,
            async (error: AxiosError) => {
                const resp = error.response
                const original = error.config as AxiosRequestConfig
                if (resp?.status === 401 && !original._retry) {
                    original._retry = true
                    const ok = await this.refreshToken()
                    if (ok) {
                        const newToken = localStorage.getItem("accessToken")
                        original.headers = { ...(original.headers || {}), Authorization: `Bearer ${newToken}` }
                        return this.axiosInstance(original)
                    } else {
                        await this.logout()
                    }
                }
                return Promise.reject(error)
            },
        )
    }

    // --- 기존 fetch 기반 request는 그대로 두셔도 됩니다 ---
    private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
        const url = `${this.baseURL}${endpoint}`
        const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null
        const config: RequestInit = {
            headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }), ...options.headers },
            ...options,
        }
        const res = await fetch(url, config)
        if (res.status === 401) {
            const refreshed = await this.refreshToken()
            if (refreshed) {
                const newToken = localStorage.getItem("accessToken")
                const retryConfig: RequestInit = { ...config, headers: { ...(config.headers || {}), Authorization: `Bearer ${newToken}` } }
                const retry = await fetch(url, retryConfig)
                if (!retry.ok) throw new Error(`HTTP error! status: ${retry.status}`)
                return retry.json()
            } else {
                this.clearLocal()
                throw new Error("Authentication failed")
            }
        }
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`)
        // 204인 경우 본문 없음
        return (res.status === 204 ? (undefined as T) : res.json()) as T
    }

    async login(credentials: { username: string; password: string }) {
        const r = await this.request<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify(credentials) })
        localStorage.setItem("accessToken", r.accessToken)
        localStorage.setItem("refreshToken", r.refreshToken)
        localStorage.setItem("username", r.username)
        localStorage.setItem("displayName", r.displayName)
        return r
    }
    async requestSignup(userData: { username: string; password: string; displayName?: string }) {
        // 백엔드: POST /api/auth/signup → 202 + { message, username }
        return this.request<{ message: string; username: string }>("/api/auth/signup", {
            method: "POST",
            body: JSON.stringify(userData),
        })
    }
    async signup(userData: { username: string; password: string; displayName: string; email?: string }) {
        const r = await this.request<AuthResponse>("/api/auth/signup", { method: "POST", body: JSON.stringify(userData) })
        localStorage.setItem("accessToken", r.accessToken)
        localStorage.setItem("refreshToken", r.refreshToken)
        localStorage.setItem("username", r.username)
        localStorage.setItem("displayName", r.displayName)
        return r
    }

    async refreshToken(): Promise<boolean> {
        try {
            const refreshToken = typeof window !== "undefined" ? localStorage.getItem("refreshToken") : null
            if (!refreshToken) return false
            const res = await fetch(`${this.baseURL}/api/auth/refresh`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ refreshToken }),
            })
            if (!res.ok) return false
            const data: AuthResponse = await res.json()
            localStorage.setItem("accessToken", data.accessToken)
            localStorage.setItem("refreshToken", data.refreshToken)
            return true
        } catch {
            return false
        }
    }

    async logout(): Promise<void> {
        try {
            const refreshToken = typeof window !== "undefined" ? localStorage.getItem("refreshToken") : null
            if (refreshToken) {
                await this.request("/api/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) })
            }
        } catch { /* ignore */ }
        this.clearLocal()
    }

    // 로컬 정리 전용
    private clearLocal() {
        localStorage.removeItem("accessToken")
        localStorage.removeItem("refreshToken")
        localStorage.removeItem("username")
        localStorage.removeItem("displayName")
    }


    isAuthenticated() { return !!(typeof window !== "undefined" && localStorage.getItem("accessToken")) }
    getUser() {
        return {
            username: typeof window !== "undefined" ? (localStorage.getItem("username") ?? undefined) : undefined,
            displayName: typeof window !== "undefined" ? (localStorage.getItem("displayName") ?? undefined) : undefined,
        }
    }

    // ====== Admin: Pending Signups ======
    async listPendingSignups(page = 0, size = 20) {
        const res = await this.axiosInstance.get<Page<PendingSignupDto>>("/api/admin/pending", { params: { page, size } })
        return res.data
    }

    async approvePending(id: number) {
        await this.axiosInstance.post(`/api/admin/pending/${id}/approve`)
    }

    async rejectPending(id: number) {
        await this.axiosInstance.delete(`/api/admin/pending/${id}`)
    }

    // ====== 기존 DICOM 등 기타 메서드 생략 ======




// ✅ 이 메서드는 axiosInstance를 사용하므로 이제 자동으로 Authorization이 붙고, 401이면 자동 리프레시 후 재시도됩니다.
    public async searchDicomStudies(
        params: {
            pid?: string
            pname?: string
            accession?: string
            studyDesc?: string
            modality?: string
            bodyPart?: string
            fromDate?: string
            toDate?: string
        },
        page = 0,
        size = 20,
    ): Promise<PagedResponse<StudySummaryDto>> {
        const res = await this.axiosInstance.get<PagedResponse<StudySummaryDto>>(
            "/api/dicom/query",
            { params: { ...params, page, size } }
        )
        return res.data
    }

    // ✅ studyKey로 manifest 조회 (백엔드 엔드포인트에 맞게 경로 조정)
    async getStudyManifest(studyKey: number, onProgress?: (p: number) => void) {
        const res = await this.axiosInstance.get(`/api/studies/${studyKey}/manifest`, {
            onDownloadProgress: (e) => {
                if (e.total) onProgress?.((e.loaded / e.total) * 100);
            },
        });
        return res.data; // 서버의 StudyManifest JSON
    }
    async getAuditLogs(page = 0, size = 20) {
        const res = await this.axiosInstance.get<PagedResponse<AuditLog>>("/api/auditreq", {
            params: { page, size },
        });
        return res.data;
    }

    async getReport(studyKey: number): Promise<ReportNoteDto | null> {
        try {
            const res = await this.axiosInstance.get<ReportNoteDto>(`/api/reports/${studyKey}`)
            return res.data ?? null
        } catch (e: any) {
            if (e?.response?.status === 404) return null
            if (e?.response?.status === 204) return null
            // 없는 경우 null로 처리, 그 외는 그대로 throw
            throw e
        }
    }

    async upsertReport(studyKey: number, payload: { findings?: string; impression?: string }): Promise<ReportNoteDto> {
        const res = await this.axiosInstance.put<ReportNoteDto>(`/api/reports/${studyKey}`, payload)
        return res.data
    }

    // 회원정보 수정 (현재 비밀번호 필요)
    async updateProfile(payload: { displayName?: string;currentPassword: string }) {
        const res = await this.axiosInstance.put("/api/auth/profile", payload);
        // 서버가 갱신된 표시 이름을 돌려주면 localStorage 반영
        if (res?.data?.displayName) {
            localStorage.setItem("displayName", res.data.displayName);
        }
        return res.data;
    }

// 비밀번호 변경
    async changePassword(payload: { currentPassword: string; newPassword: string }) {
        const res = await this.axiosInstance.put("/api/auth/password", payload);
        return res.data;
    }

// 회원 탈퇴
    async deleteAccount(payload: { currentPassword: string }) {
        const res = await this.axiosInstance.post("/api/auth/deactivate",  payload );
        return res.data;
    }

}


export const apiClient = new ApiClient(API_BASE_URL)

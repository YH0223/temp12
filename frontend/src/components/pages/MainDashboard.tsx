"use client"

import React from "react"
import { Header } from "@/components/layout/Header"
import { useApp, useAuth } from "@/contexts/AppContext"
import { PatientSearch } from "@/components/medical/PatientSearch"
import type { Patient } from "@/types/medical.types"


export const MainDashboard: React.FC = () => {
    const { navigateTo, selectPatient } = useApp()
    const { currentUser } = useAuth()

    // 환자 선택 핸들러
    const handlePatientSelect = (patient: Patient) => {
        selectPatient(patient)
    }

    // 표시용 안전 이름
    const userName =
        (currentUser as any)?.name ?? (currentUser as any)?.displayName ?? (currentUser as any)?.username ?? "사용자"

    return (
        <div className="h-screen bg-gray-800 flex flex-col">
            <Header currentView="main" />

            {/* 메인 컨텐츠 영역 */}
            <main className="flex-1 p-6 overflow-hidden">
                <div className="max-w-full mx-auto px-2 sm:px-3 lg:px-4 h-full">
                    {/* 환영 메시지 */}
                    <div className="mt-4 mb-6">
                        <h1 className="text-3xl font-bold text-gray-100 mb-2">안녕하세요, {userName}님! 👋</h1>
                        <p className="text-gray-400">의료영상뷰어 대시보드에 오신 것을 환영합니다.</p>
                    </div>

                    {/* 단일 레이아웃 */}
                    <div className="h-full" style={{ height: 'calc(100vh - 200px)' }}>
                        {/* 환자 검색 (필터 포함) */}
                        <PatientSearch onPatientSelect={handlePatientSelect} />
                    </div>
                </div>
            </main>
        </div>
    )
}
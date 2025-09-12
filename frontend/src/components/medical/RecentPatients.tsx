"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Clock, User } from "lucide-react"
import type {ModalityType, Patient, StudySummaryDto} from "@/types/medical.types"
import { useDicomStudySearch } from "@/hooks/useDicomStudySearch"

interface RecentPatientsProps {
    onPatientSelect?: (patient: Patient) => void
}

export const RecentPatients: React.FC<RecentPatientsProps> = ({ onPatientSelect }) => {
    // 최근 7일간의 검사 데이터를 가져오기
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const last7Days = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10).replace(/-/g, '')

    const {
        searchResults,
        isLoading,
        error,
    } = useDicomStudySearch({
        initialCondition: {
            fromDate: last7Days,
            toDate: today
        },
        initialPage: 0,
        initialSize: 10, // 최근 10건만
        debounceTime: 0,
    })

    const normalizeModality = (m?: string) => {
        const key = (m ?? "").toUpperCase()
        const map: Record<string, string> = {
            CT: "CT",
            MR: "MRI",
            MRI: "MRI",
            CR: "X-Ray",
            DX: "X-Ray",
            XR: "X-Ray",
            "X-RAY": "X-Ray",
            US: "US",
            PT: "PET",
            PET: "PET",
            NM: "SPECT",
            SPECT: "SPECT",
        }
        return map[key] ?? "CT"
    }
    function normalizeCode(input?: string): ModalityType {
        const k = (input ?? "").trim().toUpperCase();
        // 흔한 별칭/라벨 → 코드로 통일
        if (k === "MRI") return "MR";
        if (k === "X-RAY" || k === "XR") return "DX"; // 화면은 X-Ray로 보이지만 내부 대표 코드는 DX로 통일
        // 이미 코드면 그대로, 모르는 값은 CT로 폴백
        const possible: ModalityType[] = ["CT","MR","CR","DR","DX","XA","US","ES","NM","PT","MG","RF","OT"];
        return (possible as readonly string[]).includes(k) ? (k as ModalityType) : "CT";
    }
    const createPatientFromStudy = (s: StudySummaryDto): Patient => ({
        studyKey: s.studyKey,
        id: s.studyUid,
        name: s.pname ?? "Anonymous",
        patientId: s.pid,
        modality: normalizeCode(s.modality),      // ✅ 단일 ModalityType
        // (선택) 원시 코드 배열이 필요하면 추가 필드로
        // modalityCodes: toCodesFromModality(s.modality),
        studyDescription: s.studyDesc ?? "",
        images: [],
        birthDate: undefined,
        bodyPart: s.bodyPart ?? "",
        studyInstanceUID: s.studyUid,
        seriesInstanceUID: undefined,
        studyDate:s.studyDate ?? "",

    })

    const formatDate = (dateStr: string, timeStr?: string) => {
        if (!dateStr) return ""
        try {
            const year = dateStr.slice(0, 4)
            const month = dateStr.slice(4, 6)
            const day = dateStr.slice(6, 8)
            const date = `${year}-${month}-${day}`

            if (timeStr && timeStr.length >= 4) {
                const hour = timeStr.slice(0, 2)
                const minute = timeStr.slice(2, 4)
                return `${month}/${day} ${hour}:${minute}`
            }
            return `${month}/${day}`
        } catch {
            return dateStr
        }
    }

    const handlePatientClick = (study: StudySummaryDto) => {
        const patient = createPatientFromStudy(study)
        onPatientSelect?.(patient)
    }

    return (
        <Card className="h-full">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                    <Clock className="h-5 w-5" />
                    최근 검사
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 max-h-96 overflow-y-auto">
                {isLoading && (
                    <div className="text-center py-8 text-gray-400">
                        <Clock className="h-8 w-8 mx-auto mb-2 animate-spin" />
                        <p className="text-sm">로딩 중...</p>
                    </div>
                )}

                {error && (
                    <div className="text-center py-8 text-red-400">
                        <p className="text-sm">오류가 발생했습니다</p>
                    </div>
                )}

                {!isLoading && !error && searchResults?.content && searchResults.content.length === 0 && (
                    <div className="text-center py-8 text-gray-400">
                        <User className="h-8 w-8 mx-auto mb-2" />
                        <p className="text-sm">최근 검사 기록이 없습니다</p>
                    </div>
                )}

                {!isLoading && !error && searchResults?.content?.map((study) => (
                    <div
                        key={study.studyKey}
                        className="p-3 rounded-lg border border-gray-600 hover:border-gray-500 hover:bg-gray-700 cursor-pointer transition-all"
                        onClick={() => handlePatientClick(study)}
                    >
                        <div className="flex items-start justify-between mb-2">
                            <div className="flex-1 min-w-0">
                                <h4 className="font-medium text-white text-sm truncate">
                                    {study.pname || 'Anonymous'}
                                </h4>
                                <p className="text-xs text-gray-400 truncate">
                                    ID: {study.pid}
                                </p>
                            </div>
                            <Badge variant="outline" className="ml-2 text-xs">
                                {study.modality}
                            </Badge>
                        </div>

                        <div className="space-y-1">
                            {study.studyDesc && (
                                <p className="text-xs text-gray-300 truncate">
                                    {study.studyDesc}
                                </p>
                            )}
                            <p className="text-xs text-gray-500">
                                {formatDate(study.studyDate, study.studyTime)}
                            </p>
                        </div>
                    </div>
                ))}
            </CardContent>
        </Card>
    )
}



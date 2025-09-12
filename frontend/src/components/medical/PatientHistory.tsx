"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar } from "lucide-react"
import type { StudySummaryDto, PagedResponse } from "@/types/medical.types"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"

interface PatientHistoryProps {
    selectedPatient?: StudySummaryDto | null
    onStudySelect?: (study: StudySummaryDto) => void
}

export const PatientHistory: React.FC<PatientHistoryProps> = ({ selectedPatient, onStudySelect }) => {
    const pid = selectedPatient?.pid
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [data, setData] = useState<PagedResponse<StudySummaryDto> | null>(null)

    // 페이지네이션(필요하면 사용; 우선 1페이지로 충분하면 고정해도 됨)
    const [page, setPage] = useState(0)
    const size = 10 // 이력은 보통 적으니 10개 정도

    const studies = data?.content ?? []
    const current = data?.page?.number ?? 0
    const totalPages = data?.page?.totalPages ?? 0
    const totalElements = data?.page?.totalElements ?? 0

    // 날짜/시간 포맷
    const formatDate = (dateStr?: string) => {
        if (!dateStr || dateStr.length !== 8) return dateStr ?? "-"
        const y = dateStr.slice(0, 4), m = dateStr.slice(4, 6), d = dateStr.slice(6, 8)
        return `${y}-${m}-${d}`
    }
    const formatTime = (timeStr?: string) => {
        if (!timeStr || timeStr.length < 4) return timeStr ?? "-"
        const hh = timeStr.slice(0, 2), mm = timeStr.slice(2, 4)
        return `${hh}:${mm}`
    }

    // 선택 환자 변경 시 0페이지부터 로드
    useEffect(() => {
        setData(null)
        setPage(0)
        setError(null)
        if (!pid) return
        const load = async () => {
            setLoading(true)
            try {
                // ✅ pid 기반 검색. 서버가 최신순 정렬을 기본으로 주지 않으면, 백엔드에서 정렬 추가 권장
                const res = await apiClient.searchDicomStudies({ pid }, 0, size)
                setData(res)
            } catch (e: any) {
                setError(e?.message ?? "검사 이력 조회 중 오류가 발생했습니다.")
            } finally {
                setLoading(false)
            }
        }
        load()
    }, [pid])

    // 페이지 변경
    const go = async (nextPage: number) => {
        if (!pid) return
        setLoading(true)
        setError(null)
        try {
            const res = await apiClient.searchDicomStudies({ pid }, nextPage, size)
            setData(res)
            setPage(res.page?.number ?? nextPage)
        } catch (e: any) {
            setError(e?.message ?? "페이지 이동 중 오류가 발생했습니다.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <Card className="h-full">
            <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                    <Calendar className="h-4 w-4" />
                    과거 검사 이력
                </CardTitle>
                {selectedPatient && (
                    <div className="text-sm text-gray-400">
                        환자: {selectedPatient.pname} ({selectedPatient.pid})
                    </div>
                )}
            </CardHeader>

            <CardContent className="p-0">
                {!selectedPatient ? (
                    <div className="p-4 text-center text-gray-500">
                        환자를 선택하면 과거 검사 이력이 표시됩니다.
                    </div>
                ) : loading && !data ? (
                    <div className="p-4 text-center text-gray-500">불러오는 중...</div>
                ) : error ? (
                    <div className="p-4 text-center text-red-400">{error}</div>
                ) : (
                    <div className="max-h-80 overflow-y-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-700 sticky top-0">
                            <tr>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-300">검사 설명</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-300">검사일시</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-300">검사 장비</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-300">부위</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-300">시리즈</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-300">이미지</th>
                                <th className="px-3 py-2 text-left text-xs font-medium text-gray-300">Verify</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-600">
                            {studies.map((study) => (
                                <tr
                                    key={study.studyKey}
                                    className="hover:bg-gray-700 cursor-pointer transition-colors"
                                    onClick={() => onStudySelect?.(study)}
                                >
                                    <td className="px-3 py-2 text-gray-300 max-w-32 truncate">
                                        {study.studyDesc || "-"}
                                    </td>
                                    <td className="px-3 py-2 text-gray-300">
                                        <div>{formatDate(study.studyDate)}</div>
                                        <div className="text-xs text-gray-500">{formatTime(study.studyTime)}</div>
                                    </td>
                                    <td className="px-3 py-2">
                                        <Badge variant="outline" className="text-xs">
                                            {study.modality}
                                        </Badge>
                                    </td>
                                    <td className="px-3 py-2 text-gray-300">{study.bodyPart || "-"}</td>
                                    <td className="px-3 py-2 text-gray-300 text-center">-</td>
                                    <td className="px-3 py-2 text-gray-300 text-center">-</td>
                                    <td className="px-3 py-2 text-center">
                                        <span className="inline-block w-2 h-2 bg-green-500 rounded-full"></span>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>

                        {studies.length === 0 && (
                            <div className="p-4 text-center text-gray-500">과거 검사 이력이 없습니다.</div>
                        )}

                        {/* 페이지네이션 (필요 시) */}
                        {totalPages > 1 && (
                            <div className="flex items-center justify-between p-3 text-gray-300">
                                <div>총 {totalElements}건 / {totalPages}페이지 (현재 {current + 1}페이지)</div>
                                <div className="space-x-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={current <= 0 || loading}
                                        onClick={() => go(current - 1)}
                                    >
                                        이전
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={current >= totalPages - 1 || loading}
                                        onClick={() => go(current + 1)}
                                    >
                                        다음
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    )
}

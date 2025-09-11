"use client"

import React, { useState } from 'react'
import { PatientCard } from "./PatientCard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Search, X } from "lucide-react"
import type { Patient, StudySummaryDto, ModalityType } from "@/types/medical.types"
import { useDicomStudySearch } from "@/hooks/useDicomStudySearch"

interface PatientSearchResultsProps {
    searchFilters: {
        studyDesc: string
        accession: string
        modalities: ModalityType[]
    }
    onPatientSelect?: (patient: Patient) => void
}

export const PatientSearchResults: React.FC<PatientSearchResultsProps> = ({
                                                                              searchFilters,
                                                                              onPatientSelect
                                                                          }) => {
    // 환자명/ID 검색 상태
    const [localPid, setLocalPid] = useState("")
    const [localPname, setLocalPname] = useState("")

    const {
        searchResults,
        isLoading,
        error,
        currentPage,
        handlePageChange,
        setCondition,
        setModalityCondition,
        refetch,
    } = useDicomStudySearch({
        debounceTime: 400,
        initialSize: 10
    })

    // 검색 필터가 변경될 때마다 훅에 반영
    React.useEffect(() => {
        setCondition("pid", localPid)
        setCondition("pname", localPname)
        setCondition("studyDesc", searchFilters.studyDesc)
        setCondition("accession", searchFilters.accession)
        setModalityCondition(searchFilters.modalities)

        // 필터가 있을 때만 자동 검색
        const hasFilters = localPid || localPname ||
            searchFilters.studyDesc || searchFilters.accession ||
            searchFilters.modalities.length > 0
        if (hasFilters) {
            refetch()
        }
    }, [localPid, localPname, searchFilters, setCondition, setModalityCondition, refetch])

    // 검색 실행
    const handleSearch = () => {
        refetch()
    }

    // Enter 키 처리
    const handleEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            handleSearch()
        }
    }

    // Study → Patient 매핑
    const normalizeModality = (m?: string): ModalityType => {
        const key = (m ?? "").toUpperCase()
        const map: Record<string, ModalityType> = {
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

    const createPatientFromStudy = (s: StudySummaryDto): Patient => ({
        studyKey: s.studyKey,
        id: s.studyUid,
        patientName: s.pname ?? 'Anonymous',
        patientId: s.pid,
        modality: normalizeModality(s.modality),
        studyDescription: s.studyDesc ?? '',
        images: [],
        birthDate: undefined,
        bodyPart: s.bodyPart ?? '',
        studyInstanceUID: s.studyUid,
        seriesInstanceUID: undefined,
    })

    const handlePatientSelect = (study: StudySummaryDto) => {
        const p = createPatientFromStudy(study)
        onPatientSelect?.(p)
    }

    const hasActiveFilters =
        localPid.trim() !== "" ||
        localPname.trim() !== "" ||
        searchFilters.studyDesc.trim() !== "" ||
        searchFilters.accession.trim() !== "" ||
        searchFilters.modalities.length > 0

    const totalPages = searchResults?.page?.totalPages ?? 0
    const totalElements = searchResults?.page?.totalElements ?? 0

    return (
        <div className="space-y-4 h-full flex flex-col">
            {/* 환자명/ID 검색 */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Search className="h-5 w-5" />
                        환자 검색
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                            <Input
                                type="text"
                                placeholder="환자명 또는 ID 입력"
                                value={localPname || localPid}
                                onChange={(e) => {
                                    setLocalPname(e.target.value)
                                    setLocalPid(e.target.value)
                                }}
                                onKeyDown={handleEnter}
                                className="pl-10"
                            />
                        </div>
                        <Button onClick={handleSearch} disabled={isLoading}>
                            검색
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* 검색 결과 영역 */}
            <div className="flex-1 overflow-y-auto space-y-4">
                {/* 로딩 상태 */}
                {isLoading && (
                    <div className="text-center py-12 text-gray-400">
                        <Search className="h-12 w-12 text-gray-600 mx-auto mb-4 animate-bounce" />
                        <h3 className="text-lg font-medium">검색 중...</h3>
                        <p>잠시만 기다려 주세요.</p>
                    </div>
                )}

                {/* 오류 상태 */}
                {error && (
                    <div className="text-center py-12">
                        <X className="h-12 w-12 text-red-600 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-red-400 mb-2">오류 발생</h3>
                        <p className="text-red-500">{error}</p>
                    </div>
                )}

                {/* 결과 없음 */}
                {!isLoading && !error && (
                    <>
                        {(!searchResults || totalElements === 0) && !hasActiveFilters ? (
                            <div className="text-center py-12">
                                <Search className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                                <h3 className="text-lg font-medium text-gray-400 mb-2">환자 및 검사 검색</h3>
                                <p className="text-gray-500">환자명 또는 아이디를 입력하고 검색하세요.</p>
                            </div>
                        ) : (!searchResults || totalElements === 0) && hasActiveFilters ? (
                            <div className="text-center py-12">
                                <Search className="h-12 w-12 text-gray-600 mx-auto mb-4" />
                                <h3 className="text-lg font-medium text-gray-400 mb-2">검색 결과 없음</h3>
                                <p className="text-gray-500">입력하신 조건에 맞는 검색결과가 없습니다.</p>
                            </div>
                        ) : (
                            <>
                                {/* 결과 요약 */}
                                <div className="text-sm text-gray-400 mb-4">
                                    총 {totalElements}개의 검색 결과
                                    {searchFilters.modalities.length > 0 &&
                                        ` (${searchFilters.modalities.join(", ")} 모달리티)`
                                    }
                                </div>

                                {/* 검색 결과 */}
                                <div className="space-y-4">
                                    {searchResults?.content.map((study) => (
                                        <PatientCard
                                            key={study.studyKey}
                                            patient={createPatientFromStudy(study)}
                                            onClick={() => handlePatientSelect(study)}
                                        />
                                    ))}
                                </div>

                                {/* 페이지네이션 */}
                                {totalPages > 1 && (
                                    <div className="flex justify-center items-center mt-6 space-x-2">
                                        <Button
                                            onClick={() => handlePageChange(currentPage - 1)}
                                            disabled={currentPage === 0 || isLoading}
                                            variant="outline"
                                            className="bg-gray-600 text-white hover:bg-gray-500 disabled:opacity-50"
                                        >
                                            이전
                                        </Button>
                                        <span className="text-white">
                                        {currentPage + 1} / {totalPages}
                                    </span>
                                        <Button
                                            onClick={() => handlePageChange(currentPage + 1)}
                                            disabled={currentPage >= totalPages - 1 || isLoading}
                                            variant="outline"
                                            className="bg-gray-600 text-white hover:bg-gray-500 disabled:opacity-50"
                                        >
                                            다음
                                        </Button>
                                    </div>
                                )}
                            </>
                        )}
                    </>
                )}
            </div>
        </div>
    )
}
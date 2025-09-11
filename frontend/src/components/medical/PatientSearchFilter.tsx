"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Filter, X, Search } from "lucide-react"
import type { ModalityType } from "@/types/medical.types"

// 화면에 보여줄 라벨
const modalityLabels = ["CT","MRI","X-Ray","Angio","Ultrasound","Endoscopy"] as const
type ModalityLabel = typeof modalityLabels[number]

// 라벨 -> 실제 코드(여러 코드 가능)
const labelToCodes: Record<ModalityLabel, string[]> = {
    CT: ["CT"],
    MRI: ["MR"],
    "X-Ray": ["CR", "DR"], // 일반 X-ray는 CR/DR 모두
    Angio: ["XA"],
    Ultrasound: ["US"],
    Endoscopy: ["ES"],
}

interface PatientSearchFilterProps {
    onSearch: (filters: {
        studyDesc: string
        accession: string
        modalities: ModalityType[]
    }) => void
}

export const PatientSearchFilter: React.FC<PatientSearchFilterProps> = ({ onSearch }) => {
    const [localStudyDesc, setLocalStudyDesc] = useState("")
    const [localAccession, setLocalAccession] = useState("")
    // ✅ 화면 선택은 "라벨"로 관리
    const [selectedLabels, setSelectedLabels] = useState<ModalityLabel[]>([])
    const [isExpanded, setIsExpanded] = useState(false)

    const handleSearch = () => {
        // 라벨 -> 코드로 평탄화
        const codes = selectedLabels.flatMap((l) => labelToCodes[l] ?? [])
        const uniqueCodes = Array.from(new Set(codes))
        onSearch({
            studyDesc: localStudyDesc,
            accession: localAccession,
            modalities: uniqueCodes as ModalityType[], // ModalityType이 코드들을 포함하도록 정의돼 있어야 합니다.
        })
    }

    const handleEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") handleSearch()
    }

    const toggleLabel = (label: ModalityLabel) => {
        setSelectedLabels((prev) =>
            prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
        )
    }

    const clearFilters = () => {
        setLocalStudyDesc("")
        setLocalAccession("")
        setSelectedLabels([])
    }

    const hasActiveFilters =
        localStudyDesc.trim() !== "" ||
        localAccession.trim() !== "" ||
        selectedLabels.length > 0

    return (
        <Card className={`h-fit ${!isExpanded ? "min-h-[80px] flex items-center" : ""}`}>
            <CardHeader className={`${!isExpanded ? "py-3 w-full" : "pb-3"}`}>
                <div className="flex items-center justify-between w-full">
                    <CardTitle className={`flex items-center gap-2 ${!isExpanded ? "text-sm" : "text-base"}`}>
                        <Filter className={`${!isExpanded ? "h-4 w-4" : "h-5 w-5"}`} />
                        검색 필터
                    </CardTitle>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="text-gray-400 flex-shrink-0 text-xs"
                    >
                        {isExpanded ? "접기" : "펼치기"}
                    </Button>
                </div>
            </CardHeader>

            {isExpanded && (
                <CardContent className="space-y-4">
                    {/* 모달리티 필터 (라벨 선택) */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-300">모달리티</label>
                        <div className="flex flex-wrap gap-2">
                            {modalityLabels.map((label) => (
                                <Badge
                                    key={label}
                                    variant={selectedLabels.includes(label) ? "default" : "outline"}
                                    className="cursor-pointer hover:bg-red-700"
                                    onClick={() => toggleLabel(label)}
                                >
                                    {label}
                                </Badge>
                            ))}
                        </div>
                    </div>

                    {/* 추가 필터 */}
                    <div className="space-y-3">
                        <div>
                            <label className="text-sm font-medium text-gray-300">Accession Number</label>
                            <Input
                                type="text"
                                placeholder="Accession Number"
                                value={localAccession}
                                onChange={(e) => setLocalAccession(e.target.value)}
                                onKeyDown={handleEnter}
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-gray-300">검사 설명</label>
                            <Input
                                type="text"
                                placeholder="검사 설명"
                                value={localStudyDesc}
                                onChange={(e) => setLocalStudyDesc(e.target.value)}
                                onKeyDown={handleEnter}
                                className="mt-1"
                            />
                        </div>
                    </div>

                    {/* 액션 버튼 */}
                    <div className="flex gap-2 pt-2">
                        <Button onClick={handleSearch} className="flex-1">
                            검색
                        </Button>
                        {hasActiveFilters && (
                            <Button
                                variant="ghost"
                                onClick={clearFilters}
                                className="text-red-400 hover:text-red-300"
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>

                    {/* 활성 필터 요약 (라벨 표시) */}
                    {hasActiveFilters && (
                        <div className="text-xs text-gray-400 pt-2 border-t border-gray-600">
                            {selectedLabels.length > 0 && <span>{selectedLabels.join(", ")} 선택</span>}
                        </div>
                    )}
                </CardContent>
            )}
        </Card>
    )
}
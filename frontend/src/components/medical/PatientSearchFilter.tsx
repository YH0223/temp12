"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Filter, X, Search } from "lucide-react"
import type { ModalityType } from "@/types/medical.types"

const modalityOptions: ModalityType[] = ["CT", "MRI", "X-Ray", "US", "PET", "SPECT"]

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
    const [selectedModalities, setSelectedModalities] = useState<ModalityType[]>([])
    const [isExpanded, setIsExpanded] = useState(false)

    const handleSearch = () => {
        onSearch({
            studyDesc: localStudyDesc,
            accession: localAccession,
            modalities: selectedModalities
        })
    }

    const handleEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            handleSearch()
        }
    }

    const toggleModality = (modality: ModalityType) => {
        setSelectedModalities((prev) =>
            prev.includes(modality) ? prev.filter((m) => m !== modality) : [...prev, modality]
        )
    }

    const clearFilters = () => {
        setLocalStudyDesc("")
        setLocalAccession("")
        setSelectedModalities([])
    }

    const hasActiveFilters =
        localStudyDesc.trim() !== "" ||
        localAccession.trim() !== "" ||
        selectedModalities.length > 0

    return (
        <Card className={`h-fit ${!isExpanded ? 'min-h-[80px] flex items-center' : ''}`}>
            <CardHeader className={`${!isExpanded ? 'py-3 w-full' : 'pb-3'}`}>
                <div className="flex items-center justify-between w-full">
                    <CardTitle className={`flex items-center gap-2 ${!isExpanded ? 'text-sm' : 'text-base'}`}>
                        <Filter className={`${!isExpanded ? 'h-4 w-4' : 'h-5 w-5'}`} />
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
                    {/* 모달리티 필터 */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-300">모달리티</label>
                        <div className="flex flex-wrap gap-2">
                            {modalityOptions.map((modality) => (
                                <Badge
                                    key={modality}
                                    variant={selectedModalities.includes(modality) ? "default" : "outline"}
                                    className="cursor-pointer hover:bg-red-700"
                                    onClick={() => toggleModality(modality)}
                                >
                                    {modality}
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

                    {/* 활성 필터 요약 */}
                    {hasActiveFilters && (
                        <div className="text-xs text-gray-400 pt-2 border-t border-gray-600">
                            {selectedModalities.length > 0 && (
                                <span>{selectedModalities.join(", ")} 모달리티</span>
                            )}
                        </div>
                    )}
                </CardContent>
            )}
        </Card>
    )
}
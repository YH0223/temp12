"use client"

import type React from "react"
import {Card, CardContent} from "@/components/ui/card"
import {Badge} from "@/components/ui/badge"
import type {Patient} from "@/types/medical.types"
import {User, FileText} from "lucide-react"

interface PatientCardProps {
    patient: Patient,
    onClick?: () => void
    onDoubleClick?: () => void
}

export const PatientCard: React.FC<PatientCardProps> = ({patient, onClick, onDoubleClick}) => {
    return (
        <div
            className="cursor-pointer hover:bg-gray-700 transition-colors border border-gray-600 bg-gray-800 rounded-lg p-4"
            onClick={onClick}
            onDoubleClick={onDoubleClick}
        >
            <div className="flex items-center justify-between">
                {/* 왼쪽: 환자 기본 정보 */}
                <div className="flex items-center gap-4 flex-1">
                    <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-gray-400"/>
                        <span className="font-medium text-white min-w-20">{patient.name}</span>
                    </div>
                    <div className="text-sm text-gray-300">
                        ID: {patient.patientId}
                    </div>
                    {patient.studyDescription && (
                        <div className="flex items-center gap-1 text-sm text-gray-300 max-w-xs">
                            <FileText className="h-3 w-3 text-gray-500 flex-shrink-0"/>
                            <span className="truncate">{patient.studyDescription}</span>
                        </div>
                    )}
                    {patient.modality && (
                        <div className="text-sm text-gray-300">
                            검사방법: {patient.modality}
                        </div>
                    )}
                </div>

                {/* 오른쪽: 모달리티 배지 */}
                <div className="flex-shrink-0">
                    <Badge variant="outline" className="text-xs">
                        {patient.modality}
                    </Badge>
                </div>
            </div>
        </div>
    )
}
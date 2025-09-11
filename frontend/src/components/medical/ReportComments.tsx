"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { FileText, Save, Edit3 } from "lucide-react"
import type { StudySummaryDto, ReportNoteDto } from "@/types/medical.types"
import { apiClient } from "@/lib/api"

interface ReportCommentsProps {
    selectedStudy?: StudySummaryDto | null
}

export const ReportComments: React.FC<ReportCommentsProps> = ({ selectedStudy }) => {
    const [isEditing, setIsEditing] = useState(false)
    const [findings, setFindings] = useState("")
    const [impression, setImpression] = useState("")
    const [meta, setMeta] = useState<{ author?: string; updatedAt?: string } | null>(null)
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const studyKey = selectedStudy?.studyKey

    // 리포트 로드
    useEffect(() => {
        const load = async () => {
            if (!studyKey) {
                setFindings("")
                setImpression("")
                setMeta(null)
                setIsEditing(false)
                return
            }
            setLoading(true)
            try {
                const data = await apiClient.getReport(studyKey)
                if (data) {
                    setFindings(data.findings ?? "")
                    setImpression(data.impression ?? "")
                    setMeta({ author: data.author, updatedAt: data.updatedAt })
                    setIsEditing(false) // 읽기 모드
                } else {
                    // 리포트 없음 → 빈값, 편집 전환은 사용자가 누를 때
                    setFindings("")
                    setImpression("")
                    setMeta(null)
                    setIsEditing(false)
                }
            } finally {
                setLoading(false)
            }
        }
        load()
    }, [studyKey])

    const handleSave = async () => {
        if (!studyKey) return
        setSaving(true)
        try {
            const saved = await apiClient.upsertReport(studyKey, { findings, impression })
            setFindings(saved.findings ?? "")
            setImpression(saved.impression ?? "")
            setMeta({ author: saved.author, updatedAt: saved.updatedAt })
            setIsEditing(false)
        } finally {
            setSaving(false)
        }
    }

    const handleEdit = () => setIsEditing(true)

    const headerRight = meta ? (
        <div className="text-xs text-gray-400">
            {meta.author && <span className="mr-2">작성자: {meta.author}</span>}
            {meta.updatedAt && <span>수정: {new Date(meta.updatedAt).toLocaleString("ko-KR")}</span>}
        </div>
    ) : null

    return (
        <Card className="h-full flex flex-col">
            <CardHeader className="pb-3 flex-shrink-0">
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                        <FileText className="h-4 w-4" />
                        리포트
                    </CardTitle>
                    {headerRight}
                </div>

                {selectedStudy && (
                    <div className="text-sm text-gray-400">
                        {selectedStudy.studyDesc} - {selectedStudy.pname} ({selectedStudy.pid})
                    </div>
                )}
            </CardHeader>

            <CardContent className="flex-1 flex flex-col p-0">
                {!selectedStudy ? (
                    <div className="flex-1 flex items-center justify-center text-gray-500">
                        검사를 선택하면 리포트가 표시됩니다.
                    </div>
                ) : (
                    <div className="flex-1 flex flex-col">
                        {/* 헤더 라인 */}
                        <div className="px-4 py-2 bg-gray-700 border-b border-gray-600 text-sm text-gray-300">
                            {loading ? "불러오는 중..." : (meta?.updatedAt ? `최종수정: ${new Date(meta.updatedAt).toLocaleString("ko-KR")}` : "작성된 리포트가 없습니다.")}
                        </div>

                        {/* 본문 */}
                        <div className="flex-1 flex flex-col p-4 space-y-4 overflow-y-auto">
                            {/* Findings */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-medium text-gray-300">소견 (Findings)</label>
                                    {!isEditing && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={handleEdit}
                                            className="text-gray-400 hover:text-white"
                                            disabled={loading}
                                        >
                                            <Edit3 className="h-3 w-3 mr-1" />
                                            편집
                                        </Button>
                                    )}
                                </div>
                                {isEditing ? (
                                    <textarea
                                        value={findings}
                                        onChange={(e) => setFindings(e.target.value)}
                                        className="w-full h-24 p-3 bg-gray-800 border border-gray-600 rounded-md text-sm text-gray-200 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="소견을 입력하세요..."
                                    />
                                ) : (
                                    <div className="p-3 bg-gray-800 border border-gray-600 rounded-md text-sm text-gray-200 whitespace-pre-wrap min-h-24">
                                        {findings || "소견이 입력되지 않았습니다."}
                                    </div>
                                )}
                            </div>

                            {/* Impression */}
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-300">판독 (Impression)</label>
                                {isEditing ? (
                                    <textarea
                                        value={impression}
                                        onChange={(e) => setImpression(e.target.value)}
                                        className="w-full h-16 p-3 bg-gray-800 border border-gray-600 rounded-md text-sm text-gray-200 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="판독을 입력하세요..."
                                    />
                                ) : (
                                    <div className="p-3 bg-gray-800 border border-gray-600 rounded-md text-sm text-gray-200 min-h-16">
                                        {impression || "판독이 입력되지 않았습니다."}
                                    </div>
                                )}
                            </div>

                            {/* 액션 */}
                            {isEditing && (
                                <div className="flex justify-end gap-2 pt-2">
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setIsEditing(false)}
                                        className="text-gray-400 hover:text-white"
                                        disabled={saving}
                                    >
                                        취소
                                    </Button>
                                    <Button
                                        size="sm"
                                        onClick={handleSave}
                                        className="bg-blue-600 hover:bg-blue-700"
                                        disabled={saving}
                                    >
                                        <Save className="h-3 w-3 mr-1" />
                                        {saving ? "저장 중..." : "저장"}
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}

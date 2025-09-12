/**
 * 관리자 페이지 - 유저 로그 관리 (페이지네이션)
 */
"use client"

import React, { useEffect, useState } from "react"
import { Header } from "@/components/layout/Header"
import { apiClient } from "@/lib/api"
import { FileText, RefreshCw, ShieldAlert } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PagedResponse } from "@/types/medical.types"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/AppContext"

interface AuditLog {
    id: number
    username: string
    action: string
    resourceType: string
    resourceId: string
    success: boolean
    clientIp?: string
    userAgent?: string
    timestamp: string
}

export const AdminPage: React.FC = () => {
    const { currentUser } = useAuth()
    const isAdmin = currentUser?.username?.toLowerCase() === "admin"

    const [data, setData] = useState<PagedResponse<AuditLog> | null>(null)
    const [loading, setLoading] = useState(false)

    // 항상 서버 응답 기준으로 현재/전체 계산
    const current = data?.page?.number ?? 0            // 0-based (Spring Page)
    const size = data?.page?.size ?? 20
    const totalPages = data?.page?.totalPages ?? 0
    const totalElements = data?.page?.totalElements ?? 0
    const logs = data?.content ?? []

    const load = async (p: number) => {
        setLoading(true)
        try {
            const res = await apiClient.getAuditLogs(p, size)
            setData(res) // res.number, res.size, res.totalPages 등 신뢰
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (isAdmin) load(0)
    }, [isAdmin])

    if (!isAdmin) {
        // ... (관리자 가드 그대로)
    }

    return (
        <div className="min-h-screen bg-gray-800 flex flex-col">
            <Header currentView="admin" />
            <div className="flex-1 p-6">
                <div className="max-w-7xl mx-auto space-y-6">
                    <div className="flex items-center justify-between">
                        <h1 className="text-3xl font-bold text-white">유저 로그 관리</h1>
                        <button
                            onClick={() => load(0)}
                            disabled={loading}
                            className="flex items-center gap-2 text-sm px-3 py-2 bg-gray-700 text-white rounded"
                        >
                            <RefreshCw className="w-4 h-4" />
                            {loading ? "로딩중..." : "새로고침"}
                        </button>
                    </div>

                    <div className="space-y-3">
                        {logs.map((log) => (
                            <Card key={log.id} className="bg-white">
                                <CardHeader>
                                    <CardTitle className="text-black flex items-center gap-2">
                                        <FileText className="w-4 h-4" />
                                        {log.username} – {log.action}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="text-sm text-black space-y-1">
                                    <p><strong>자원:</strong> {log.resourceType} ({log.resourceId})</p>
                                    <p><strong>성공 여부:</strong> {log.success ? "✅ 성공" : "❌ 실패"}</p>
                                    <p><strong>IP:</strong> {log.clientIp || "-"}</p>
                                    <p><strong>User-Agent:</strong> {log.userAgent || "-"}</p>
                                    <p><strong>시간:</strong> {new Date(log.timestamp).toLocaleString("ko-KR")}</p>
                                </CardContent>
                            </Card>
                        ))}
                        {!loading && logs.length === 0 && (
                            <p className="text-gray-300">표시할 로그가 없습니다.</p>
                        )}
                    </div>

                    {/* 페이지네이션: 서버 응답 값 기준으로 계산 */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between mt-4 text-gray-200">
                            <div>총 {totalElements}건 / {totalPages}페이지 (현재 {current + 1}페이지)</div>
                            <div className="space-x-2">
                                <Button
                                    variant="outline"
                                    disabled={current <= 0 || loading}
                                    onClick={() => load(current - 1)}
                                >
                                    이전
                                </Button>
                                <Button
                                    variant="outline"
                                    disabled={current >= totalPages - 1 || loading}
                                    onClick={() => load(current + 1)}
                                >
                                    다음
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default AdminPage

/**
 * 회원관리 페이지 - 어드민 전용 (API 연동)
 */

"use client"

import React, { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Header } from "@/components/layout/Header"
import { useAuth } from "@/contexts/AppContext"
import { apiClient } from "@/lib/api"
import {
    Check,
    X,
    Clock,
    User,
    Calendar,
    RefreshCw,
    ShieldAlert
} from "lucide-react"

// 백엔드 응답 타입(간략)
type PendingItem = {
    id: number
    username: string
    displayName?: string
    requestedAt: string // ISO
}

type PendingPage = {
    content: PendingItem[]
    totalElements: number
    totalPages: number
    number: number // current page
    size: number
}

export default function UserManagementPage() {
    const { currentUser } = useAuth()
    const isAdmin = (currentUser?.username || "").toLowerCase() === "admin"

    const [pageData, setPageData] = useState<PendingPage | null>(null)
    const [page, setPage] = useState(0)
    const [size, setSize] = useState(20)

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [showRejectionModal, setShowRejectionModal] = useState(false)
    const [selectedId, setSelectedId] = useState<number | null>(null)
    const [rejectionReason, setRejectionReason] = useState("")

    const load = async (p = page, s = size) => {
        setLoading(true)
        setError(null)
        try {
            const data = await apiClient.listPendingSignups(p, s)
            setPageData(data)
        } catch (e: any) {
            const msg =
                e?.response?.status === 403
                    ? "접근 권한이 없습니다. (관리자 전용)"
                    : e?.message || "목록을 불러오는 중 오류가 발생했습니다."
            setError(msg)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (isAdmin) load(0, size)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAdmin, size])

    const formatDate = (iso: string) =>
        new Date(iso).toLocaleString("ko-KR", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
        })

    const onApprove = async (id: number) => {
        setLoading(true)
        try {
            await apiClient.approvePending(id)
            await load()
        } catch (e: any) {
            alert(e?.response?.data?.error || "승인 중 오류가 발생했습니다.")
        } finally {
            setLoading(false)
        }
    }

    const onRejectStart = (id: number) => {
        setSelectedId(id)
        setRejectionReason("")
        setShowRejectionModal(true)
    }

    const onRejectConfirm = async () => {
        if (selectedId == null) return
        setLoading(true)
        try {
            // 백엔드가 거절 사유를 받지 않으므로, 이유는 프런트에서만 보관/표시(선택)
            await apiClient.rejectPending(selectedId)
            await load()
        } catch (e: any) {
            alert(e?.response?.data?.error || "거절 중 오류가 발생했습니다.")
        } finally {
            setLoading(false)
            setShowRejectionModal(false)
            setSelectedId(null)
            setRejectionReason("")
        }
    }

    if (!isAdmin) {
        return (
            <div className="min-h-screen bg-gray-800 flex flex-col">
                <Header currentView="admin" />
                <div className="flex-1 p-6 flex items-center justify-center">
                    <Card className="bg-gray-900 border-gray-700">
                        <CardContent className="p-8 text-center">
                            <ShieldAlert className="w-10 h-10 text-red-400 mx-auto mb-3" />
                            <p className="text-gray-200 font-semibold">관리자 전용 페이지입니다.</p>
                        </CardContent>
                    </Card>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gray-800 flex flex-col">
            <Header currentView="admin" />

            <div className="flex-1 p-6">
                <div className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 space-y-6">
                    {/* 헤더 */}
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-3xl font-bold text-white">회원관리</h1>
                            <p className="text-gray-300 mt-1">가입 대기 사용자를 승인/거절합니다.</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                onClick={() => load()}
                                variant="outline"
                                className="flex items-center gap-2"
                                disabled={loading}
                            >
                                <RefreshCw className="w-4 h-4" />
                                새로고침
                            </Button>
                        </div>
                    </div>

                    {/* 오류 */}
                    {error && (
                        <Card className="bg-red-900/30 border-red-800">
                            <CardContent className="p-4">
                                <p className="text-red-200">{error}</p>
                            </CardContent>
                        </Card>
                    )}

                    {/* 목록 */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                        {pageData?.content?.length ? (
                            pageData.content.map((req) => (
                                <Card key={req.id} className="hover:shadow-lg transition-shadow bg-white">
                                    <CardHeader className="pb-3">
                                        <div className="flex items-center justify-between">
                                            <CardTitle className="text-lg font-semibold text-black">
                                                {req.displayName || req.username}
                                            </CardTitle>
                                            <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                                                <Clock className="w-3 h-3 mr-1" />
                                                대기중
                                            </Badge>
                                        </div>
                                    </CardHeader>

                                    <CardContent className="space-y-3 text-black">
                                        <div className="space-y-2 text-sm">
                                            <div className="flex items-center gap-2">
                                                <User className="w-4 h-4 text-gray-500" />
                                                <span className="text-gray-600">아이디:</span>
                                                <span className="font-medium">{req.username}</span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-gray-500" />
                                                <span className="text-gray-600">신청일시:</span>
                                                <span className="font-medium text-xs">{formatDate(req.requestedAt)}</span>
                                            </div>
                                        </div>

                                        <div className="flex gap-2 pt-2">
                                            <Button
                                                onClick={() => onApprove(req.id)}
                                                disabled={loading}
                                                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                                size="sm"
                                            >
                                                <Check className="w-4 h-4 mr-1" />
                                                승인
                                            </Button>
                                            <Button
                                                onClick={() => onRejectStart(req.id)}
                                                disabled={loading}
                                                variant="destructive"
                                                className="flex-1"
                                                size="sm"
                                            >
                                                <X className="w-4 h-4 mr-1" />
                                                거절
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))
                        ) : (
                            !loading && (
                                <Card>
                                    <CardContent className="p-8 text-center">
                                        <User className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                                        <p className="text-gray-300">대기 중인 요청이 없습니다.</p>
                                    </CardContent>
                                </Card>
                            )
                        )}
                    </div>

                    {/* 페이지네이션 */}
                    {pageData && pageData.totalPages > 1 && (
                        <div className="flex items-center justify-between mt-4 text-gray-200">
                            <div>
                                총 {pageData.totalElements}건 / {pageData.totalPages}페이지
                            </div>
                            <div className="space-x-2">
                                <Button
                                    disabled={page <= 0 || loading}
                                    onClick={() => { const p = Math.max(0, page - 1); setPage(p); load(p, size) }}
                                    variant="outline"
                                >
                                    이전
                                </Button>
                                <Button
                                    disabled={page >= (pageData.totalPages - 1) || loading}
                                    onClick={() => { const p = page + 1; setPage(p); load(p, size) }}
                                    variant="outline"
                                >
                                    다음
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* 거절 사유 모달 (백엔드가 사유를 받지 않더라도 UX용으로 유지) */}
            {showRejectionModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md">
                        <h3 className="text-lg font-semibold mb-4 text-black">거절 사유 입력</h3>
                        <textarea
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="거절 사유를 입력해주세요..."
                            className="w-full p-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 resize-none text-black"
                            rows={4}
                        />
                        <div className="flex gap-2 mt-4">
                            <Button onClick={() => setShowRejectionModal(false)} variant="outline" className="flex-1">
                                취소
                            </Button>
                            <Button onClick={onRejectConfirm} variant="destructive" className="flex-1" disabled={loading || !rejectionReason.trim()}>
                                거절
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

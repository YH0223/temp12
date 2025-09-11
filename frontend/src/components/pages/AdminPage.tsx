/**
 * 관리자 페이지
 */

"use client"

import React from "react"
import { Header } from "@/components/layout/Header"


export const AdminPage: React.FC = () => {
    return (
        <div className="min-h-screen bg-gray-800 flex flex-col">
            {/* 헤더 */}
            <Header currentView="admin" />

            {/* 메인 컨텐츠 */}
            <main className="flex-1 p-6">
                <div className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 space-y-6">
                    {/* 페이지 헤더 */}
                    <div className="mb-8">
                        <h1 className="text-3xl font-bold text-white mb-2">관리자 페이지</h1>
                    </div>
                </div>
            </main>
        </div>
    )
}

export default AdminPage
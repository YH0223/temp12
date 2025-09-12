/**
 * 의료 영상 뷰어 헤더 컴포넌트 (+ 토큰 남은시간/수동 리프레시)
 */
"use client"

import React from 'react';
import { Button } from '@/components/ui/button';
import { useApp, useAuth } from '@/contexts/AppContext';
import { APP_CONFIG } from '@/config/app.config';
import { ViewMode } from '@/types/medical.types';
import { useRouter } from 'next/navigation';
import SettingsDialog from "@/components/settings/SettingsDialog";
import { apiClient } from "@/lib/api";

interface HeaderProps {
    currentView?: ViewMode;
}

function parseJwt<T = any>(token?: string | null): T | null {
    if (!token) return null;
    try {
        const base64 = token.split(".")[1];
        const json = decodeURIComponent(
            atob(base64)
                .split("")
                .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                .join("")
        );
        return JSON.parse(json) as T;
    } catch {
        return null;
    }
}

function formatRemain(sec: number) {
    if (sec <= 0) return "만료됨";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
}

export const Header: React.FC<HeaderProps> = ({ currentView = 'main' }) => {
    const { navigateTo } = useApp();
    const { logout, currentUser } = useAuth();
    const router = useRouter();
    const [settingsOpen, setSettingsOpen] = React.useState(false);

    // ⏳ 토큰 남은 시간
    const [remainSec, setRemainSec] = React.useState<number>(() => {
        const t = typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
        const exp = parseJwt<{ exp?: number }>(t)?.exp ?? 0;
        return Math.max(0, exp * 1000 - Date.now()) / 1000;
    });
    const [refreshing, setRefreshing] = React.useState(false);

    // 1초마다 남은 시간 재계산 (리프레시로 토큰 교체된 경우에도 최신 토큰 기준)
    React.useEffect(() => {
        const tick = () => {
            const t = localStorage.getItem("accessToken");
            const exp = parseJwt<{ exp?: number }>(t)?.exp ?? 0;
            const left = Math.floor(Math.max(0, exp * 1000 - Date.now()) / 1000);
            setRemainSec(left);
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, []);

    const handleNavigate = (viewMode: ViewMode) => navigateTo(viewMode);

    const getNavigationItemStyle = (path: ViewMode) => {
        const isActive = currentView === path;
        return isActive
            ? "text-white border-b-2 border-red-500"
            : "text-gray-300 hover:text-white transition-colors";
    };

    const handleManualRefresh = async () => {
        try {
            setRefreshing(true);
            const ok = await apiClient.refreshToken();
            if (!ok) {
                // 리프레시 실패 시 로그아웃 처리(선택)
                // await apiClient.logout();
                // navigateTo("login");
            }
            // 성공하면 setInterval에서 자동으로 새 토큰 기준으로 남은시간 반영됨
        } finally {
            setRefreshing(false);
        }
    };

    const danger = remainSec <= 60;          // 1분 이내 경고
    const expired = remainSec <= 0;

    return (
        <header className="h-20 bg-gray-900 border-b border-gray-700 flex items-center justify-between px-6">
            {/* 로고 및 브랜드 */}
            <div className="flex items-center gap-4">
                <Button
                    variant="ghost"
                    onClick={() => handleNavigate('main')}
                    className="flex items-center gap-3 p-2 hover:bg-gray-800"
                >
                    <div className="w-8 h-8 bg-red-600 rounded-full flex items-center justify-center">
            <span className="text-white font-bold text-sm">
              {APP_CONFIG.shortName}
            </span>
                    </div>
                    <span className="text-white font-bold text-lg">{APP_CONFIG.name}</span>
                </Button>
            </div>

            {/* 네비게이션 메뉴 */}
            <nav className="flex items-center gap-6 text-sm">
                {APP_CONFIG.navigation.map((item) => {
                    if (item.key === "settings") {
                        return (
                            <button
                                key={item.key}
                                onClick={() => setSettingsOpen(true)}
                                className={getNavigationItemStyle(currentView)}
                            >
                                {item.label}
                            </button>
                        )
                    }
                    return (
                        <button
                            key={item.key}
                            onClick={() => handleNavigate(item.path.replace('/', '') as ViewMode)}
                            className={getNavigationItemStyle(item.path.replace('/', '') as ViewMode)}
                        >
                            {item.label}
                        </button>
                    )
                })}

                {/* 관리자 메뉴 */}
                {currentUser?.username?.toLowerCase() === 'admin' && (
                    <>
                        <button
                            onClick={() => navigateTo('user-management')}
                            className={getNavigationItemStyle('user-management')}
                        >
                            회원관리
                        </button>
                        <button
                            onClick={() => navigateTo('admin')}
                            className={getNavigationItemStyle('admin')}
                        >
                            유저 로그
                        </button>
                    </>
                )}

                {/* ⏳ 토큰 남은 시간 & 수동 갱신 */}
                <div className="flex items-center gap-2 ml-2">
          <span
              className={`px-2 py-1 text-xs rounded ${
                  expired
                      ? "bg-red-900 text-red-200"
                      : danger
                          ? "bg-yellow-900 text-yellow-200"
                          : "bg-gray-800 text-gray-300"
              }`}
              title="액세스 토큰 남은 시간"
          >
            남은 시간 {formatRemain(remainSec)}
          </span>
                    {/* ✅ 항상 표시 */}
                    <Button
                        size="sm"
                        variant="outline"
                        onClick={handleManualRefresh}
                        disabled={refreshing}
                        className="border-gray-600 text-gray-200 hover:bg-gray-800/60"
                        title="리프레시 토큰으로 액세스 토큰 갱신"
                    >
                        {refreshing ? "연장 중..." : "연장"}
                    </Button>
                </div>

                <Button
                    variant="ghost"
                    onClick={logout}
                    className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                >
                    로그아웃
                </Button>
            </nav>

            {/* 설정 모달 */}
            <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
        </header>
    );
};

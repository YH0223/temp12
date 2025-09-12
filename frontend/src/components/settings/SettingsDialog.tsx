"use client"

import * as React from "react"
import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useAuth } from "@/contexts/AppContext"
import { apiClient } from "@/lib/api"

type Props = {
    open: boolean
    onOpenChange: (v: boolean) => void
}

export default function SettingsDialog({ open, onOpenChange }: Props) {
    const { currentUser, logout } = useAuth()

    // 공통
    const [activeTab, setActiveTab] = useState<"profile" | "password" | "danger">("profile")
    const [busy, setBusy] = useState(false)
    const [msg, setMsg] = useState<string | null>(null)
    const [err, setErr] = useState<string | null>(null)

    // 프로필 변경
    const [displayName, setDisplayName] = useState<string>(currentUser?.name ?? "")
    const [profilePassword, setProfilePassword] = useState("")

    // 비밀번호 변경(선택: 원하면 탭 숨겨도 됨)
    const [oldPw, setOldPw] = useState("")
    const [newPw, setNewPw] = useState("")
    const [newPw2, setNewPw2] = useState("")

    // 탈퇴
    const [confirmText, setConfirmText] = useState("")
    const [deletePassword, setDeletePassword] = useState("")

    const resetFeedback = () => { setMsg(null); setErr(null); }

    const handleUpdateProfile = async () => {
        resetFeedback()
        if (!profilePassword) { setErr("현재 비밀번호를 입력하세요."); return }
        setBusy(true)
        try {
            await apiClient.updateProfile({
                displayName: displayName?.trim(),
                currentPassword: profilePassword,
            })
            setMsg("프로필이 업데이트되었습니다.")
            setProfilePassword("")
        } catch (e: any) {
            setErr(e?.message || "프로필 업데이트에 실패했습니다.")
        } finally { setBusy(false) }
    }

    const handleChangePassword = async () => {
        resetFeedback()
        if (!oldPw || !newPw) { setErr("현재/새 비밀번호를 입력하세요."); return }
        if (newPw !== newPw2) { setErr("새 비밀번호가 일치하지 않습니다."); return }
        setBusy(true)
        try {
            await apiClient.changePassword({ currentPassword: oldPw, newPassword: newPw })
            setMsg("비밀번호가 변경되었습니다. 다시 로그인이 필요할 수 있습니다.")
            setOldPw(""); setNewPw(""); setNewPw2("")
        } catch (e: any) {
            setErr(e?.message || "비밀번호 변경에 실패했습니다.")
        } finally { setBusy(false) }
    }

    const handleDeleteAccount = async () => {
        resetFeedback()
        if (confirmText !== "회원탈퇴") { setErr("확인 텍스트가 일치하지 않습니다. '회원탈퇴'를 입력하세요."); return }
        if (!deletePassword) { setErr("현재 비밀번호를 입력하세요."); return }
        setBusy(true)
        try {
            await apiClient.deleteAccount({ currentPassword: deletePassword })
            setMsg("계정이 삭제되었습니다.")
            // 안전상 즉시 로그아웃
            await apiClient.logout()
            logout()
            onOpenChange(false)
        } catch (e: any) {
            setErr(e?.message || "계정 삭제에 실패했습니다.")
        } finally { setBusy(false) }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>설정</DialogTitle>
                </DialogHeader>

                {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
                {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}

                <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="mt-2">
                    <TabsList className="grid grid-cols-3">
                        <TabsTrigger value="profile">회원정보</TabsTrigger>
                        <TabsTrigger value="password">비밀번호 변경</TabsTrigger>
                        <TabsTrigger value="danger">회원 탈퇴</TabsTrigger>
                    </TabsList>

                    {/* 프로필 */}
                    <TabsContent value="profile" className="space-y-4 pt-4">
                        <div className="space-y-2">
                            <Label>아이디(읽기전용)</Label>
                            <Input value={currentUser?.username ?? ""} disabled />
                        </div>
                        <div className="space-y-2">
                            <Label>표시 이름</Label>
                            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>현재 비밀번호 확인</Label>
                            <Input type="password" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} />
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => onOpenChange(false)}>닫기</Button>
                            <Button onClick={handleUpdateProfile} disabled={busy}>저장</Button>
                        </DialogFooter>
                    </TabsContent>

                    {/* 비밀번호 변경 */}
                    <TabsContent value="password" className="space-y-4 pt-4">
                        <div className="space-y-2">
                            <Label>현재 비밀번호</Label>
                            <Input type="password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>새 비밀번호</Label>
                            <Input type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>새 비밀번호 확인</Label>
                            <Input type="password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} />
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => onOpenChange(false)}>닫기</Button>
                            <Button onClick={handleChangePassword} disabled={busy}>변경</Button>
                        </DialogFooter>
                    </TabsContent>

                    {/* 회원 탈퇴 */}
                    <TabsContent value="danger" className="space-y-4 pt-4">
                        <p className="text-sm text-red-500">
                            계정 삭제는 되돌릴 수 없습니다. 모든 개인 데이터가 삭제됩니다.
                        </p>
                        <div className="space-y-2">
                            <Label>확인 텍스트</Label>
                            <Input
                                placeholder="회원탈퇴 를 정확히 입력하세요"
                                value={confirmText}
                                onChange={(e) => setConfirmText(e.target.value)}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>현재 비밀번호</Label>
                            <Input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
                        </div>
                        <DialogFooter>
                            <Button variant="outline" onClick={() => onOpenChange(false)}>닫기</Button>
                            <Button variant="destructive" onClick={handleDeleteAccount} disabled={busy}>
                                영구 삭제
                            </Button>
                        </DialogFooter>
                    </TabsContent>
                </Tabs>

                {/* 하단: 로그아웃 버튼(빠른 동작) */}
                <div className="mt-4 flex justify-between">
                    <div />
                    <Button variant="ghost" onClick={logout} className="text-red-400 hover:text-red-300">로그아웃</Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}

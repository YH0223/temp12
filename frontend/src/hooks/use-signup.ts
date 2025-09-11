"use client"

import type React from "react"
import { useState } from "react"
import { apiClient } from "@/lib/api"

interface SignupFormData {
    username: string
    password: string
    confirmPassword: string
    displayName: string
}

// 서버가 반환하는 승인형 응답 타입: { message, username }
interface PendingSignupResponse {
    message: string
    username: string
}

export function useSignup() {
    const [formData, setFormData] = useState<SignupFormData>({
        username: "",
        password: "",
        confirmPassword: "",
        displayName: "",
    })
    const [showPassword, setShowPassword] = useState(false)
    const [showConfirmPassword, setShowConfirmPassword] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState("")
    const [success, setSuccess] = useState("")

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target
        setFormData((prev) => ({ ...prev, [name]: value }))
    }

    const validateForm = () => {
        if (!formData.username || !formData.password || !formData.confirmPassword || !formData.displayName) {
            setError("모든 필수 항목을 입력해주세요.")
            return false
        }
        if (formData.password !== formData.confirmPassword) {
            setError("비밀번호가 일치하지 않습니다.")
            return false
        }
        if (formData.password.length < 6) {
            setError("비밀번호는 최소 6자 이상이어야 합니다.")
            return false
        }
        if (formData.username.toLowerCase() === "admin") {
            setError("admin 아이디는 사용할 수 없습니다.")
            return false
        }
        return true
    }

    const handleSignup = async (onSuccess?: () => void) => {
        setError("")
        setSuccess("")
        if (!validateForm()) return

        const payload = {
            username: formData.username,
            password: formData.password,
            displayName: formData.displayName,
        }
        console.log("📦 Signup payload:", payload)

        setIsLoading(true)
        try {
            // ✅ 승인형 플로우: pending 저장만 하고 202 + { message, username }를 받음
            const res = await apiClient.requestSignup(payload) as PendingSignupResponse
            console.log("✅ Signup pending response:", res)

            setSuccess(`${res.username} 신청 완료. 관리자 승인 후 로그인 가능합니다.`)
            onSuccess?.()
        } catch (e: any) {
            // apiClient.requestSignup은 fetch 기반이므로 Error를 던짐.
            // axios 에러 형태도 고려하여 안전하게 메시지 추출
            const serverMsg =
                e?.response?.data?.error ??
                e?.response?.data?.message ??
                e?.message ??
                "신청 중 오류가 발생했습니다."
            console.error("❌ Signup error:", e)
            setError(serverMsg)
        } finally {
            setIsLoading(false)
        }
    }

    const resetForm = () => {
        setFormData({ username: "", password: "", confirmPassword: "", displayName: "" })
        setError("")
        setSuccess("")
        setShowPassword(false)
        setShowConfirmPassword(false)
    }

    return {
        formData,
        handleInputChange,
        showPassword, setShowPassword,
        showConfirmPassword, setShowConfirmPassword,
        isLoading, error, success,
        handleSignup,
        resetForm,
    }
}

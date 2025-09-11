'use client';

import React from 'react';
import { useNavigation, useApp } from '@/contexts/AppContext';
import ModernLoginPage from './auth/ModernLoginPage';
import SignupPage from './signup-page';
import { MainDashboard } from './pages/MainDashboard';
import { ViewerPage } from './pages/ViewerPage';
import UserManagementPage from './pages/UserManagementPage';
import { AdminPage } from './pages/AdminPage';

export default function MedicalViewerApp() {
    const { viewMode, navigateTo } = useNavigation();
    const { state: { selectedPatient } } = useApp();

    switch (viewMode) {
        case 'login':
            return <ModernLoginPage />;

        case 'signup':
            return (
                <SignupPage
                    onSignupSuccess={() => {
                        // 회원가입 성공 시 로그인 화면으로 보내기
                        navigateTo('login');
                    }}
                    onBackToLogin={() => {
                        // "로그인으로 돌아가기" 클릭 시 로그인 화면으로 이동
                        navigateTo('login');
                    }}
                />
            );

        case 'main':
            return <MainDashboard />;

        case 'viewer':
            // 선택된 환자의 식별자에서 우선순위대로 전달: studyInstanceUID > patientId > id
            const studyKey1 = selectedPatient?.studyKey || 0;
            return <ViewerPage studyKey={studyKey1} />;

        case 'user-management':
            return <UserManagementPage />;

        case 'admin':
            return <AdminPage />;

        default:
            return <MainDashboard />;
    }
}
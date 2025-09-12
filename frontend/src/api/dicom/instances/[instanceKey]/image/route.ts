/**
 * DICOM 이미지 API 엔드포인트
 * GET /api/dicom/instances/{instanceKey}/image
 */

import { NextRequest, NextResponse } from 'next/server';

/**
 * Mock DICOM 이미지 생성 함수
 * 실제 환경에서는 DICOM 파일의 픽셀 데이터를 파싱하여 이미지로 변환
 */
function drawChestCT(ctx: CanvasRenderingContext2D, sliceNumber: number) {
  const centerX = 256;
  const centerY = 256;
  
  // 흉곽 외곽
  ctx.strokeStyle = '#808080';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 180, 160, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 폐 영역 (좌측)
  ctx.fillStyle = '#202020';
  ctx.beginPath();
  ctx.ellipse(centerX - 80, centerY, 60, 80, 0, 0, Math.PI * 2);
  ctx.fill();

  // 폐 영역 (우측)
  ctx.beginPath();
  ctx.ellipse(centerX + 80, centerY, 60, 80, 0, 0, Math.PI * 2);
  ctx.fill();

  // 척추
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(centerX, centerY + 120, 15, 0, Math.PI * 2);
  ctx.fill();

  // 심장 (특정 슬라이스에서만)
  if (sliceNumber > 20 && sliceNumber < 40) {
    ctx.fillStyle = '#606060';
    ctx.beginPath();
    ctx.ellipse(centerX - 30, centerY, 30, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCoronalCT(ctx: CanvasRenderingContext2D, sliceNumber: number) {
  const centerX = 256;
  const centerY = 256;
  
  // 신체 외곽
  ctx.strokeStyle = '#808080';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 150, 200, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 폐 영역
  ctx.fillStyle = '#202020';
  ctx.fillRect(centerX - 100, centerY - 100, 200, 120);

  // 횡격막
  ctx.strokeStyle = '#606060';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(centerX, centerY + 20, 120, Math.PI, 0);
  ctx.stroke();
}

function drawMRI_T1(ctx: CanvasRenderingContext2D, sliceNumber: number) {
  const centerX = 256;
  const centerY = 256;
  
  // 뇌 외곽
  ctx.fillStyle = '#505050';
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 140, 160, 0, 0, Math.PI * 2);
  ctx.fill();

  // 뇌실
  ctx.fillStyle = '#202020';
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 20, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // 회질
  ctx.strokeStyle = '#707070';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 130, 150, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawMRI_T2(ctx: CanvasRenderingContext2D, sliceNumber: number) {
  const centerX = 256;
  const centerY = 256;
  
  // 뇌 외곽 (T2에서는 더 밝음)
  ctx.fillStyle = '#707070';
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 140, 160, 0, 0, Math.PI * 2);
  ctx.fill();

  // 뇌실 (T2에서는 매우 밝음)
  ctx.fillStyle = '#C0C0C0';
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 20, 30, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMRI_FLAIR(ctx: CanvasRenderingContext2D, sliceNumber: number) {
  const centerX = 256;
  const centerY = 256;
  
  // 뇌 외곽
  ctx.fillStyle = '#606060';
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 140, 160, 0, 0, Math.PI * 2);
  ctx.fill();

  // 뇌실 (FLAIR에서는 어둡게)
  ctx.fillStyle = '#101010';
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, 20, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // 백질 병변 시뮬레이션
  if (sliceNumber > 30 && sliceNumber < 50) {
    ctx.fillStyle = '#A0A0A0';
    ctx.beginPath();
    ctx.arc(centerX + 50, centerY - 30, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDefaultPattern(ctx: CanvasRenderingContext2D, sliceNumber: number) {
  // 기본 패턴
  ctx.strokeStyle = '#606060';
  ctx.lineWidth = 2;
  
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(256, 256, 50 + i * 30, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function addMedicalNoise(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    // 노이즈 추가 (의료 이미지의 특성)
    const noise = (Math.random() - 0.5) * 10;
    data[i] = Math.max(0, Math.min(255, data[i] + noise));     // R
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise)); // G
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise)); // B
  }

  ctx.putImageData(imageData, 0, 0);
}

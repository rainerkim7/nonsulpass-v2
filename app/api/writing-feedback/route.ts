/**
 * @file app/api/writing-feedback/route.ts
 * @description 논술 연습장 5단계 기초 글쓰기 훈련용 경량 AI 즉석 미니 피드백 API
 *              (초고속·저비용 gemini-3.8-flash 모델로 3초 내 핵심 피드백 및 추천 개선 문장 제공)
 */

import { NextResponse } from 'next/server'
import { callUnifiedAi } from '@/lib/ai-gateway'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const {
      categoryLabel = '기초 글쓰기 훈련',
      drillTitle = '',
      prompt = '',
      referenceText = '',
      modelAnswer = '',
      targetChars = 200,
      studentAnswer = '',
    } = body

    const trimmed = typeof studentAnswer === 'string' ? studentAnswer.trim() : ''
    if (trimmed.length < 15) {
      return NextResponse.json(
        { success: false, error: '피드백을 받으려면 최소 15자 이상 작성해 주세요.' },
        { status: 400 }
      )
    }

    const systemPrompt = `당신은 대한민국 대입 논술 기초 글쓰기 전문 튜터입니다.
학생이 작성한 기초 훈련 답안을 평가하여, 격려하면서도 날카롭고 실전적인 미니 피드백을 순수 JSON으로만 반환하십시오.

【출력 JSON 형식】(마크다운 코드블록 없이 순수 JSON만 출력):
{
  "score": 85,
  "oneLiner": "핵심 강점과 개선 방향을 담은 한 줄 총평 (50자 이내)",
  "strengths": ["잘한 점 1 (구체적으로)", "잘한 점 2"],
  "improvements": ["보완할 점 1 (구체적 수정 방향 포함)", "보완할 점 2"],
  "suggestedRewrite": "학생 답안을 바탕으로 논술체로 다듬은 추천 개선 문장 또는 문단"
}`

    const userPrompt = `[훈련 유형]: ${categoryLabel} (${drillTitle})
[과제 지시문]: ${prompt}
[권장 분량]: 약 ${targetChars}자 (현재 학생 작성: ${trimmed.length}자)
${referenceText ? `\n[제시문 / 원문 자료]:\n${referenceText}\n` : ''}
[모범 답안 참고]:
${modelAnswer}

[학생 작성 답안]:
${trimmed}

위 학생 답안을 과제 목표(베껴쓰기 여부, 논지 정확성, 문장 간결성, 논술체 호응, 분량 적합성)에 맞춰 정밀 피드백해 주세요.`

    const { text: rawText } = await callUnifiedAi({
      model: 'gemini-3.8-flash',
      systemPrompt,
      userPrompt,
      temperature: 0.2,
      maxOutputTokens: 2048,
      jsonMode: true,
      signal: req.signal,
    })

    let clean = rawText.trim()
    if (clean.startsWith('```json')) {
      clean = clean.replace(/^```json\n?/, '').replace(/\n?```$/, '')
    } else if (clean.startsWith('```')) {
      clean = clean.replace(/^```\n?/, '').replace(/\n?```$/, '')
    }

    const parsed = JSON.parse(clean)
    return NextResponse.json({ success: true, feedback: parsed })
  } catch (error: any) {
    console.error('[writing-feedback API Error]:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'AI 즉석 피드백 생성 중 오류가 발생했습니다.' },
      { status: 500 }
    )
  }
}

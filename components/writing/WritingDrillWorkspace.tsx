'use client'

/**
 * @file components/writing/WritingDrillWorkspace.tsx
 * @description 논술 연습장 5단계 기초 글쓰기 훈련 공용 워크스페이스 컴포넌트
 *              - 단계 간 상단 이동 바, 연습 세트 선택, 실시간 글자수·키워드·베껴쓰기율 체크
 *              - 모범 답안 비교, localStorage 자동 임시저장, 경량 AI 즉석 미니 피드백 지원
 */

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import {
  PenTool,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  ArrowRight,
  BookOpen,
  Table2,
  HelpCircle,
} from 'lucide-react'
import SiteHeader from '@/components/common/SiteHeader'
import DrillChartVisual from './DrillChartVisual'
import PassPurchaseModal from '@/components/payment/PassPurchaseModal'
import { useAuth } from '@/components/AuthGate'
import { useUserPass, POINT_COST_WRITING } from '@/lib/use-user-pass'
import {
  WRITING_DRILL_CATEGORIES,
  getDrillCategory,
  type DrillCategoryId,
} from '@/data/writing-drills'

interface WritingDrillWorkspaceProps {
  categoryId: DrillCategoryId
}

interface MiniFeedbackResult {
  score: number
  oneLiner: string
  strengths: string[]
  improvements: string[]
  suggestedRewrite: string
}

/**
 * 요약 훈련용 원문 베껴쓰기율(%) 간이 계산기
 * - 학생 답안의 연속 3어절(3-gram)이 원문 제시문에 그대로 등장하는 비율을 계산
 */
function calculateCopyRatio(answer: string, sourceText: string): number {
  const cleanTokens = (str: string) =>
    str
      .replace(/[^\w\s가-힣]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2)

  const ansTokens = cleanTokens(answer)
  if (ansTokens.length < 4 || !sourceText.trim()) return 0

  const normalizedSource = cleanTokens(sourceText).join(' ')
  let matchedGrams = 0
  const totalGrams = ansTokens.length - 2
  for (let i = 0; i < totalGrams; i++) {
    const trigram = `${ansTokens[i]} ${ansTokens[i + 1]} ${ansTokens[i + 2]}`
    if (normalizedSource.includes(trigram)) {
      matchedGrams++
    }
  }
  return Math.min(100, Math.round((matchedGrams / Math.max(1, totalGrams)) * 100))
}

export default function WritingDrillWorkspace({ categoryId }: WritingDrillWorkspaceProps) {
  const category = getDrillCategory(categoryId)
  const { user, isAdmin, openAuthModal } = useAuth()
  const {
    remainingCredits,
    consumeWritingCredit,
    grantPass,
    isPurchaseModalOpen,
    openPurchaseModal,
    closePurchaseModal,
  } = useUserPass('ALL')

  const useDifficultyFilter = category.drills.length > 6
  const [selectedDifficulty, setSelectedDifficulty] = useState<'기초' | '표준' | '실전'>('기초')
  const [selectedIdx, setSelectedIdx] = useState<number>(0)
  const [summaryMode, setSummaryMode] = useState<'oneSentence' | 'threeSentences'>('threeSentences')
  const [answer, setAnswer] = useState<string>('')
  const [showModelAnswer, setShowModelAnswer] = useState<boolean>(false)
  const [showFlawHints, setShowFlawHints] = useState<boolean>(false)
  const [isFeedbackLoading, setIsFeedbackLoading] = useState<boolean>(false)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<MiniFeedbackResult | null>(null)
  // 트래픽·포인트 보호용 2중 안전장치: 직전 피드백 답안 및 마지막 호출 시각(15초 쿨다운)
  const [lastFeedbackAnswer, setLastFeedbackAnswer] = useState<string>('')
  const [lastFeedbackAt, setLastFeedbackAt] = useState<number>(0)

  // 문항이 6개를 초과하는 훈련(예: 핵심 요약 18세트)은 난이도별(기초·표준·실전)로 6개씩 필터링
  const visibleDrills = useMemo(() => {
    if (!useDifficultyFilter) return category.drills
    return category.drills.filter((d) => d.difficulty === selectedDifficulty)
  }, [category.drills, useDifficultyFilter, selectedDifficulty])

  const drill = visibleDrills[selectedIdx] || visibleDrills[0] || category.drills[0]

  // 요약 훈련일 때는 1문장(65자) / 3문장(200자) 모드에 따라 목표 분량·모범답안·저장키 동적 전환
  const isSummary = category.id === 'summary' && Boolean(drill.summaryModes)
  const activeTargetChars = isSummary
    ? drill.summaryModes![summaryMode].targetChars
    : drill.targetChars
  const activeMinChars = isSummary
    ? summaryMode === 'oneSentence'
      ? 45
      : 150
    : drill.minChars
  const activeMaxChars = isSummary
    ? summaryMode === 'oneSentence'
      ? 90
      : 245
    : drill.maxChars
  const activeModelAnswer = isSummary
    ? drill.summaryModes![summaryMode].modelAnswer
    : drill.modelAnswer

  const storageKey = `nonsulpass_drill_${drill.id}${isSummary ? `_${summaryMode}` : ''}`

  // 세트 또는 모드 변경 시 localStorage 임시 답안 복원 및 피드백/모범답안 초기화
  useEffect(() => {
    setShowModelAnswer(false)
    setShowFlawHints(false)
    setFeedback(null)
    setFeedbackError(null)
    if (typeof window === 'undefined') return
    try {
      const saved = localStorage.getItem(storageKey)
      setAnswer(saved || '')
    } catch {
      setAnswer('')
    }
  }, [storageKey])

  // 답안 입력 시 자동 임시 저장
  const handleAnswerChange = (val: string) => {
    setAnswer(val)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, val)
      } catch {}
    }
  }

  // 글자 수 및 목표 분량 상태 계산
  const charCountWithSpace = answer.length
  const charCountNoSpace = answer.replace(/\s+/g, '').length
  const progressPct = Math.min(100, Math.round((charCountWithSpace / Math.max(1, activeTargetChars)) * 100))
  const isLengthGood = charCountWithSpace >= activeMinChars && charCountWithSpace <= activeMaxChars

  // 원문 텍스트 합치기 (베껴쓰기율 및 AI 피드백 컨텍스트용)
  const referenceText = useMemo(() => {
    const parts: string[] = []
    if (drill.passages) {
      drill.passages.forEach((p) => parts.push(`[${p.label}]\n${p.text}`))
    }
    if (drill.flawedDraft) {
      parts.push(`[수험생 초안 원문]\n${drill.flawedDraft}`)
    }
    if (drill.tableData) {
      const rowsStr = drill.tableData.rows.map((r) => r.join(' | ')).join('\n')
      parts.push(`[${drill.tableData.caption}]\n${drill.tableData.headers.join(' | ')}\n${rowsStr}`)
    }
    if (drill.chartData) {
      const seriesLines = drill.chartData.series
        .map((s) => `${s.name}: ${drill.chartData!.labels.map((l, i) => `${l}=${s.values[i]}`).join(', ')}`)
        .join('\n')
      parts.push(`[${drill.chartData.caption}${drill.chartData.unit ? ` (${drill.chartData.unit})` : ''}]\n${seriesLines}`)
    }
    return parts.join('\n\n')
  }, [drill])

  // 요약 훈련 전용 원문 베껴쓰기율(%) 계산
  const copyRatio = useMemo(() => {
    if (category.id !== 'summary') return 0
    return calculateCopyRatio(answer, referenceText)
  }, [category.id, answer, referenceText])

  // 핵심 키워드 포함 여부 실시간 판정
  const keywordStatus = useMemo(
    () =>
      drill.keywords.map((kw) => ({
        keyword: kw,
        matched: answer.includes(kw),
      })),
    [drill.keywords, answer]
  )

  // 경량 AI 즉석 미니 피드백 호출 (1P 차감 + 동일 답안 방지 + 15초 쿨다운)
  const handleRequestAiFeedback = async () => {
    const trimmed = answer.trim()
    if (trimmed.length < 15) {
      setFeedbackError('AI 피드백을 받으려면 최소 15자 이상 작성해 주세요.')
      return
    }
    if (!user) {
      setFeedbackError('AI 즉석 미니 피드백은 로그인 후 이용하실 수 있습니다.')
      openAuthModal('login')
      return
    }
    if (feedback && trimmed === lastFeedbackAnswer) {
      setFeedbackError('이미 피드백을 받은 동일한 답안입니다. 내용을 수정한 뒤 다시 요청해 주세요.')
      return
    }
    const elapsedSec = Math.floor((Date.now() - lastFeedbackAt) / 1000)
    if (!isAdmin && lastFeedbackAt > 0 && elapsedSec < 15) {
      setFeedbackError(`연속 요청 방지를 위해 ${15 - elapsedSec}초 후 다시 요청해 주세요.`)
      return
    }
    if (!isAdmin && remainingCredits < POINT_COST_WRITING) {
      setFeedbackError(`AI 즉석 피드백에는 ${POINT_COST_WRITING}P가 필요합니다 (현재 잔여: ${remainingCredits}P). 포인트를 충전해 주세요.`)
      openPurchaseModal()
      return
    }

    setIsFeedbackLoading(true)
    setFeedbackError(null)
    try {
      const res = await fetch('/api/writing-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryLabel: `${category.menuLabel}${
            isSummary ? (summaryMode === 'oneSentence' ? ' (1문장 압축)' : ' (3문장 구조화)') : ''
          }`,
          drillTitle: drill.title,
          prompt: drill.prompt,
          referenceText,
          modelAnswer: activeModelAnswer,
          targetChars: activeTargetChars,
          studentAnswer: trimmed,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success || !data.feedback) {
        throw new Error(data.error || 'AI 피드백 생성에 실패했습니다.')
      }

      // 응답 성공 시에만 1P 차감 (관리자는 무제한 면제)
      if (!isAdmin) {
        await consumeWritingCredit()
      }

      setFeedback(data.feedback)
      setLastFeedbackAnswer(trimmed)
      setLastFeedbackAt(Date.now())
    } catch (err: any) {
      setFeedbackError(err?.message || 'AI 피드백 요청 중 오류가 발생했습니다.')
    } finally {
      setIsFeedbackLoading(false)
    }
  }

  // 다음 단계 메타 계산
  const nextCategory = WRITING_DRILL_CATEGORIES.find((c) => c.step === category.step + 1)

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader />

      {/* 상단 훈련 헤더 배너 */}
      <section className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white py-8 px-6 border-b border-slate-800">
        <div className="max-w-6xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold mb-2.5">
            <PenTool className="w-3.5 h-3.5" />
            {category.badge}
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            {category.headline}
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-2 max-w-3xl leading-relaxed">
            {category.description}
          </p>

          {/* 5단계 기초 훈련 빠른 전환 네비게이션 바 */}
          <div className="flex flex-wrap items-center gap-2 mt-5">
            {WRITING_DRILL_CATEGORIES.map((cat) => {
              const isCurrent = cat.id === category.id
              return (
                <Link
                  key={cat.id}
                  href={cat.href}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    isCurrent
                      ? 'bg-blue-600 text-white shadow-sm border border-blue-400'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  {cat.shortLabel}
                </Link>
              )
            })}
            <Link
              href="/writing"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800/40 text-slate-400 hover:text-slate-200 border border-slate-700/60 transition"
            >
              자유 연습장
            </Link>
          </div>
        </div>
      </section>

      {/* 본문 2단 워크스페이스 */}
      <section className="flex-1 max-w-6xl w-full mx-auto py-7 px-4 md:px-6 flex flex-col gap-5">
        {/* 문항이 6개 초과일 때: [기초/표준/실전 범주] + [드롭다운 리스트 + 이전/다음] + [요약 모드] 1줄 컴팩트 배치 */}
        {useDifficultyFilter ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white border border-slate-200 rounded-xl px-3 py-2 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
              {/* 난이도 범주 선택 */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 gap-0.5 shrink-0">
                {(['기초', '표준', '실전'] as const).map((diff) => {
                  const count = category.drills.filter((d) => d.difficulty === diff).length
                  const isActiveDiff = selectedDifficulty === diff
                  return (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => {
                        setSelectedDifficulty(diff)
                        setSelectedIdx(0)
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                        isActiveDiff
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {diff} ({count})
                    </button>
                  )
                })}
              </div>

              {/* 선택한 난이도의 6개 제시문 드롭다운 리스트 */}
              <select
                aria-label="연습 제시문 선택"
                value={selectedIdx}
                onChange={(e) => setSelectedIdx(Number(e.target.value))}
                className="flex-1 min-w-[220px] max-w-[420px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs md:text-[13px] font-bold text-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none cursor-pointer"
              >
                {visibleDrills.map((item, idx) => (
                  <option key={item.id} value={idx}>
                    {item.title} ({item.topicTag})
                  </option>
                ))}
              </select>

              {/* 이전 / 다음 문항 빠른 이동 */}
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={selectedIdx <= 0}
                  onClick={() => setSelectedIdx((prev) => Math.max(0, prev - 1))}
                  title="이전 연습 제시문"
                  className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-extrabold disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  ‹
                </button>
                <span className="text-[11px] font-bold text-slate-500 px-1 tabular-nums">
                  {selectedIdx + 1}/{visibleDrills.length}
                </span>
                <button
                  type="button"
                  disabled={selectedIdx >= visibleDrills.length - 1}
                  onClick={() => setSelectedIdx((prev) => Math.min(visibleDrills.length - 1, prev + 1))}
                  title="다음 연습 제시문"
                  className="px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-extrabold disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  ›
                </button>
              </div>
            </div>

            {/* 요약 훈련 전용: 1문장(65자) / 3문장(200자) 모드 전환 */}
            {isSummary && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setSummaryMode('oneSentence')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                    summaryMode === 'oneSentence'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  1문장 (65자)
                </button>
                <button
                  type="button"
                  onClick={() => setSummaryMode('threeSentences')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                    summaryMode === 'threeSentences'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  3문장 (200자)
                </button>
              </div>
            )}
          </div>
        ) : (
          /* 6개 이하 훈련: 기존 심플 버튼 행 유지 */
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {visibleDrills.map((item, idx) => {
                const active = idx === selectedIdx
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    <span>{item.title}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                        active ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.difficulty}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* 좌측 자료 + 우측 에디터 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 좌측 패널: 과제 지시문 + 제시문/결함초안/통계표 + 작성 공식 */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* 과제 지시문 카드 */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                  {drill.topicTag}
                </span>
                <span className="text-xs font-bold text-slate-500">
                  권장 분량: {activeMinChars}~{activeMaxChars}자
                </span>
              </div>
              <p className="text-sm md:text-[15px] font-bold text-slate-900 leading-relaxed m-0">
                {drill.prompt}
              </p>
              {isSummary && (
                <p className="mt-2.5 text-xs font-semibold text-blue-700 bg-blue-50/70 border border-blue-100 rounded-lg px-3 py-2 m-0">
                  💡 {drill.summaryModes![summaryMode].guide}
                </p>
              )}
            </div>

            {/* 제시문 카드 (요약 / 비교·대조 / 논증) */}
            {drill.passages &&
              drill.passages.map((p, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs"
                >
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md mb-3">
                    <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                    {p.label}
                  </div>
                  <p className="text-[14.5px] text-slate-800 leading-[1.85] whitespace-pre-line m-0">
                    {p.text}
                  </p>
                </div>
              ))}

            {/* 문장 다듬기 전용: 결함이 있는 수험생 초안 카드 */}
            {drill.flawedDraft && (
              <div className="bg-rose-50/60 border border-rose-200 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-700 bg-rose-100 px-2.5 py-1 rounded-md">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    교정 대상 수험생 초안 (비문·구어체 포함)
                  </span>
                  {drill.flawHints && (
                    <button
                      type="button"
                      onClick={() => setShowFlawHints((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-900 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      {showFlawHints ? '결함 힌트 숨기기' : '결함 힌트 보기'}
                    </button>
                  )}
                </div>
                <p className="text-[14.5px] text-slate-900 leading-[1.85] bg-white border border-rose-100 rounded-xl p-4 m-0">
                  {drill.flawedDraft}
                </p>
                {showFlawHints && drill.flawHints && (
                  <ul className="mt-3 space-y-1.5 text-xs text-rose-900 bg-white/80 border border-rose-200 rounded-xl p-3.5 list-disc pl-6 m-0">
                    {drill.flawHints.map((hint, hIdx) => (
                      <li key={hIdx} className="leading-relaxed">
                        {hint}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* 도표·통계 해석 전용: SVG 그래프 카드 (막대·꺾은선·누적비중) */}
            {drill.chartData && <DrillChartVisual chartData={drill.chartData} />}

            {/* 도표·통계 해석 전용: 통계 표 카드 */}
            {drill.tableData && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                    <Table2 className="w-3.5 h-3.5 text-emerald-600" />
                    {drill.tableData.caption}
                  </span>
                  {drill.tableData.unit && (
                    <span className="text-[11px] font-semibold text-slate-500">
                      {drill.tableData.unit}
                    </span>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs md:text-[13px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-y border-slate-300">
                        {drill.tableData.headers.map((h, hIdx) => (
                          <th key={hIdx} className="py-2.5 px-3 text-center font-extrabold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {drill.tableData.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="border-b border-slate-200 hover:bg-slate-50/70"
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-2.5 px-3 text-center ${
                                cIdx === 0 ? 'font-bold text-slate-900 bg-slate-50/50' : 'text-slate-700 font-medium'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 작성 공식 팁 */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900 mb-2">
                <Lightbulb className="w-4 h-4 text-amber-600" />
                고득점 작성 공식 체크포인트
              </div>
              <ul className="space-y-1.5 text-xs text-amber-950/90 list-disc pl-5 m-0">
                {drill.formulaTips.map((tip, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 우측 패널: 답안 작성 에디터 + 실시간 진단 + AI 피드백 + 모범 답안 */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col gap-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-base font-extrabold text-slate-900 m-0">
                  나의 연습 답안 작성
                </h2>
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-extrabold px-2 py-0.5 rounded-md ${
                      isLengthGood
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    공백 포함 {charCountWithSpace}자
                  </span>
                  <span className="text-slate-500 font-semibold">
                    (공백 제외 {charCountNoSpace}자 / 목표 {activeTargetChars}자)
                  </span>
                </div>
              </div>

              {/* 분량 진행률 바 */}
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    charCountWithSpace > activeMaxChars
                      ? 'bg-rose-500'
                      : isLengthGood
                      ? 'bg-emerald-500'
                      : 'bg-blue-500'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* 텍스트 에디터 */}
              <textarea
                rows={isSummary && summaryMode === 'oneSentence' ? 4 : 8}
                value={answer}
                onChange={(e) => handleAnswerChange(e.target.value)}
                placeholder="여기에 연습 답안을 작성하세요. 작성 내용은 브라우저에 자동 임시 저장됩니다."
                className="w-full p-4 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-[14.5px] leading-[1.85] text-slate-900 resize-y"
              />

              {/* 실시간 진단 1: 핵심 키워드 포함 체크 */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] font-bold text-slate-500 mr-1">
                  핵심 개념어 체크:
                </span>
                {keywordStatus.map((item) => (
                  <span
                    key={item.keyword}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition ${
                      item.matched
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-slate-50 text-slate-400 border-slate-200'
                    }`}
                  >
                    {item.matched && <CheckCircle2 className="w-3 h-3" />}
                    {item.keyword}
                  </span>
                ))}
              </div>

              {/* 실시간 진단 2: 요약 훈련 전용 원문 베껴쓰기율(%) 체크 */}
              {category.id === 'summary' && answer.trim().length >= 20 && (
                <div
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold border ${
                    copyRatio >= 35
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <span>
                    원문 연속 표현(베껴쓰기) 비율: <strong>{copyRatio}%</strong>
                  </span>
                  <span>
                    {copyRatio >= 35
                      ? '⚠️ 원문 표현이 많습니다. 자신의 어휘로 바꿔 써 보세요!'
                      : '✓ 원문을 잘 재구성하고 있습니다.'}
                  </span>
                </div>
              )}

              {/* 하단 액션 버튼 행 */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModelAnswer((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer transition"
                  >
                    {showModelAnswer ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showModelAnswer ? '모범 답안 숨기기' : '모범 답안 비교'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!answer) return
                      if (window.confirm('작성 중인 연습 답안을 초기화할까요?')) {
                        handleAnswerChange('')
                        setFeedback(null)
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    지우기
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRequestAiFeedback}
                  disabled={isFeedbackLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-extrabold shadow-xs cursor-pointer transition disabled:opacity-60"
                >
                  {isFeedbackLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {isFeedbackLoading
                    ? 'AI 피드백 분석 중...'
                    : isAdmin
                    ? 'AI 즉석 미니 피드백'
                    : `AI 즉석 미니 피드백 (${POINT_COST_WRITING}P · 잔여 ${remainingCredits}P)`}
                </button>
              </div>

              {feedbackError && (
                <div className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {feedbackError}
                </div>
              )}
            </div>

            {/* AI 즉석 미니 피드백 결과 카드 */}
            {feedback && (
              <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 flex flex-col gap-3 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-indigo-900">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    AI 튜터 즉석 피드백
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-xs font-extrabold">
                    완성도 {feedback.score}점
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900 bg-white border border-indigo-100 rounded-xl px-3.5 py-2.5 m-0">
                  “{feedback.oneLiner}”
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-white border border-emerald-200 rounded-xl p-3">
                    <strong className="text-emerald-700 block mb-1.5">✓ 잘한 점</strong>
                    <ul className="space-y-1 text-slate-700 list-disc pl-4 m-0">
                      {(feedback.strengths || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="bg-white border border-amber-200 rounded-xl p-3">
                    <strong className="text-amber-700 block mb-1.5">△ 보완할 점</strong>
                    <ul className="space-y-1 text-slate-700 list-disc pl-4 m-0">
                      {(feedback.improvements || []).map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                {feedback.suggestedRewrite && (
                  <div className="bg-white border border-indigo-200 rounded-xl p-3.5">
                    <strong className="text-xs text-indigo-800 block mb-1">
                      ✍️ 추천 개선 문장 / 문단
                    </strong>
                    <p className="text-[13.5px] text-slate-800 leading-relaxed m-0">
                      {feedback.suggestedRewrite}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 모범 답안 비교 카드 */}
            {showModelAnswer && (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 flex flex-col gap-2.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <strong className="text-sm font-extrabold text-emerald-900">
                    📘 모범 답안 예시 ({activeModelAnswer.length}자)
                  </strong>
                </div>
                <p className="text-[14px] text-slate-900 leading-[1.85] bg-white border border-emerald-100 rounded-xl p-4 m-0">
                  {activeModelAnswer}
                </p>
                <p className="text-xs text-emerald-900/90 leading-relaxed m-0">
                  <strong>해설:</strong> {drill.modelExplanation}
                </p>
              </div>
            )}

            {/* 다음 단계 이동 카드 */}
            <div className="flex items-center justify-between bg-white border border-slate-200 rounded-2xl px-5 py-3.5">
              {nextCategory ? (
                <>
                  <span className="text-xs text-slate-600 font-semibold">
                    이 단계가 익숙해졌다면 다음 기초 훈련으로 넘어가 보세요!
                  </span>
                  <Link
                    href={nextCategory.href}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition whitespace-nowrap"
                  >
                    {nextCategory.menuLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </>
              ) : (
                <>
                  <span className="text-xs text-slate-600 font-semibold">
                    5단계 기초 훈련을 마쳤습니다! 이제 실전 기출문제에 도전해 보세요.
                  </span>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition whitespace-nowrap"
                  >
                    실전 대학 기출 풀러 가기
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
      {/* 포인트 충전 모달 */}
      <PassPurchaseModal
        isOpen={isPurchaseModalOpen}
        onClose={closePurchaseModal}
        university="전 대학 공용"
        onGrantPass={grantPass}
      />
    </main>
  )
}

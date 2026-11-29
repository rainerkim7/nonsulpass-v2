'use client'

/**
 * @file app/writing/page.tsx
 * @description 논술 글쓰기 기본 연습 페이지
 *              (자유 주제 또는 논제 기반 글쓰기, 실시간 글자 수 카운트, 임시 저장 기능 제공)
 */

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  PenTool,
  ArrowLeft,
  RotateCcw,
  Save,
  CheckCircle2,
  BookOpen,
  FileText,
  Sparkles,
  Loader2,
} from 'lucide-react'
import Brand from '@/components/common/Brand'
import SiteHeader from '@/components/common/SiteHeader'
import PassPurchaseModal from '@/components/payment/PassPurchaseModal'
import { useAuth } from '@/components/AuthGate'
import { useUserPass, POINT_COST_WRITING } from '@/lib/use-user-pass'
import { WRITING_DRILL_CATEGORIES } from '@/data/writing-drills'

// 로컬 스토리지 임시 저장 키
const DRAFT_STORAGE_KEY = 'nonsulpass_writing_basic_draft'

interface FreeWritingTopic {
  id: string
  category: string
  title: string
  targetLength: number
  guide: string
}

interface MiniFeedbackResult {
  score: number
  oneLiner: string
  strengths: string[]
  improvements: string[]
  suggestedRewrite: string
}

// 자유 연습장 추천 대입 논술 연습 논제 10선
const FREE_WRITING_TOPICS: FreeWritingTopic[] = [
  {
    id: 'free-1',
    category: 'AI · 윤리',
    title: '생성형 AI 시대에 인간 고유의 창의성과 저작권은 어떻게 재정의되어야 하는가?',
    targetLength: 800,
    guide: 'AI의 확률적 조합과 인간의 의도적 창작의 차이를 구분하고, 저작권 제도의 본래 목적을 중심으로 논증해 보세요.',
  },
  {
    id: 'free-2',
    category: '사회 · 공정',
    title: '능력주의는 공정한 보상 원리인가, 불평등을 정당화하는 기제인가?',
    targetLength: 1000,
    guide: '기회 균등이라는 이상과 출발선 격차·승자의 오만이라는 현실을 대비하며 보완 원리를 제시해 보세요.',
  },
  {
    id: 'free-3',
    category: '미디어 · 민주주의',
    title: '알고리즘 추천과 필터 버블이 민주적 공론장에 미치는 영향과 해법',
    targetLength: 800,
    guide: '플랫폼의 수익 구조가 확증 편향을 강화하는 메커니즘을 밝히고, 개인·기업·제도 차원의 해법을 구성해 보세요.',
  },
  {
    id: 'free-4',
    category: '환경 · 정의',
    title: '기후 위기 대응에서 현세대와 미래세대 간의 책임은 어떻게 분배되어야 하는가?',
    targetLength: 1000,
    guide: '편익과 피해의 세대 간 비대칭성과 대의민주주의의 단기주의 한계를 짚고 제도적 대안을 논증해 보세요.',
  },
  {
    id: 'free-5',
    category: '경제 · 노동',
    title: '자동화와 플랫폼 노동 확산 시대에 사회안전망은 어떤 방향으로 재편되어야 하는가?',
    targetLength: 1000,
    guide: '전통적 정규직 중심 사회보험의 사각지대를 분석하고, 보편적 보호 또는 맞춤형 재교육 방안을 비교해 보세요.',
  },
  {
    id: 'free-6',
    category: '정치 · 자유',
    title: '표현의 자유는 혐오 표현과 허위 정보 앞에서도 어디까지 보장되어야 하는가?',
    targetLength: 800,
    guide: '사상의 자유시장 원칙과 관용의 역설(타인의 기본권 침해) 사이의 합리적 경계 기준을 세워 보세요.',
  },
  {
    id: 'free-7',
    category: '교육 · 평등',
    title: '교육은 계층 이동의 사다리인가, 사회 불평등의 재생산 도구인가?',
    targetLength: 1000,
    guide: '사교육 격차와 학력 대물림 현상을 진단하고, 공교육의 실질적 기회 균등 회복 방안을 제시해 보세요.',
  },
  {
    id: 'free-8',
    category: '도시 · 인구',
    title: '청년층의 수도권 집중과 지방 소멸 위기를 극복하기 위한 근본적 대안',
    targetLength: 800,
    guide: '단순 물리적 분산을 넘어 지역 특화 산업·대학·정주 인프라가 결합된 자생적 생태계 구축을 논증해 보세요.',
  },
  {
    id: 'free-9',
    category: '문화 · 세계화',
    title: '세계화 시대에 지역 문화의 정체성은 보존되어야 하는가, 혼종을 통해 진화해야 하는가?',
    targetLength: 800,
    guide: '문화 획일화 우려와 문화적 혼종성(글로컬라이제이션)의 역동성을 대비하며 자신의 입장을 세워 보세요.',
  },
  {
    id: 'free-10',
    category: '생명 · 과학',
    title: '유전자 편집과 생명공학 기술의 발전에서 과학의 자유와 윤리적 한계',
    targetLength: 1000,
    guide: '난치병 치료의 가능성과 인간 존엄성·생물학적 불평등 우려를 저울질해 허용 범위의 원칙을 제시해 보세요.',
  },
]

export default function WritingBasicPage() {
  const router = useRouter()
  const { user, isAdmin, openAuthModal } = useAuth()
  const {
    remainingCredits,
    consumeWritingCredit,
    grantPass,
    isPurchaseModalOpen,
    openPurchaseModal,
    closePurchaseModal,
  } = useUserPass('ALL')

  // 논제(제목) 및 본문 상태 관리
  const [selectedPresetId, setSelectedPresetId] = useState<string>('')
  const [topic, setTopic] = useState('')
  const [content, setContent] = useState('')
  const [targetLength, setTargetLength] = useState<number>(800)
  const [savedToast, setSavedToast] = useState(false)
  // AI 즉석 미니 피드백 상태 및 2중 안전장치(동일 답안 차단 + 15초 쿨다운)
  const [isFeedbackLoading, setIsFeedbackLoading] = useState(false)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<MiniFeedbackResult | null>(null)
  const [lastFeedbackContent, setLastFeedbackContent] = useState<string>('')
  const [lastFeedbackAt, setLastFeedbackAt] = useState<number>(0)

  const selectedPreset = FREE_WRITING_TOPICS.find((t) => t.id === selectedPresetId) || null

  // 추천 논제 드롭다운 선택 핸들러 (사용자가 아래에서 선택한 목표 글자 수는 그대로 유지)
  const handleSelectPresetTopic = (presetId: string) => {
    setSelectedPresetId(presetId)
    setFeedback(null)
    setFeedbackError(null)
    const found = FREE_WRITING_TOPICS.find((t) => t.id === presetId)
    if (found) {
      setTopic(`[${found.category}] ${found.title}`)
    }
  }

  // 경량 AI 즉석 미니 피드백 호출 (1P 차감 + 동일 답안 방지 + 15초 쿨다운)
  const handleRequestAiFeedback = async () => {
    const trimmed = content.trim()
    if (trimmed.length < 20) {
      setFeedbackError('AI 피드백을 받으려면 최소 20자 이상 답안을 작성해 주세요.')
      return
    }
    if (!user) {
      setFeedbackError('AI 즉석 미니 피드백은 로그인 후 이용하실 수 있습니다.')
      openAuthModal('login')
      return
    }
    if (feedback && trimmed === lastFeedbackContent) {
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

    // 목표 글자 수(500 / 800 / 1000 / 1200자)별 맞춤형 채점 기준 안내
    const lengthCriterion =
      targetLength <= 500
        ? '500자 압축 논증 기준: 서론을 최소화하고 핵심 주장·핵심 근거 1~2개·간결한 결론을 밀도 있게 압축했는지 평가 (허용 범위 약 450~550자)'
        : targetLength <= 800
        ? '800자 표준 논술 기준: 서론(쟁점 제시)-본론(주장·근거·반론 고려)-결론(종합)의 균형 잡힌 3단 구성과 논증 깊이를 평가 (허용 범위 약 720~880자)'
        : `${targetLength}자 심층 논술 기준: 다각적 논거, 구체적 사례·반론 및 재반박, 현실적 정책/실천 대안까지 완결성 있게 전개했는지 평가 (허용 범위 약 ${Math.round(
            targetLength * 0.9
          )}~${Math.round(targetLength * 1.1)}자)`

    try {
      const res = await fetch('/api/writing-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryLabel: `자유 논술 연습장 (${targetLength}자 목표)`,
          drillTitle: topic.trim() || '자유 주제 논술 답안',
          prompt: topic.trim()
            ? `다음 논제에 대해 목표 분량(${targetLength}자)에 맞춰 논술하시오: ${topic.trim()}\n[분량별 채점 기준]: ${lengthCriterion}`
            : `자유 주제로 목표 분량(${targetLength}자)에 맞춰 완성된 논술 답안을 작성하시오.\n[분량별 채점 기준]: ${lengthCriterion}`,
          referenceText: selectedPreset?.guide || '',
          modelAnswer: '',
          targetChars: targetLength,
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
      setLastFeedbackContent(trimmed)
      setLastFeedbackAt(Date.now())
    } catch (err: any) {
      setFeedbackError(err?.message || 'AI 피드백 요청 중 오류가 발생했습니다.')
    } finally {
      setIsFeedbackLoading(false)
    }
  }

  // 초기 마운트 시 로컬 스토리지에 저장된 임시 글 불러오기
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed.topic) setTopic(parsed.topic)
        if (parsed.content) setContent(parsed.content)
        if (parsed.targetLength) setTargetLength(Number(parsed.targetLength))
      }
    } catch (err) {
      console.warn('[WritingBasicPage] 임시 저장 데이터 로드 실패:', err)
    }
  }, [])

  // 글자 수 계산 (공백 포함 / 공백 제외)
  const charCountWithSpaces = content.length
  const charCountWithoutSpaces = content.replace(/\s+/g, '').length
  const progressPercent = Math.min(100, Math.round((charCountWithSpaces / (targetLength || 800)) * 100))

  // 임시 저장 핸들러
  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          topic,
          content,
          targetLength,
          updatedAt: new Date().toISOString(),
        })
      )
      setSavedToast(true)
      setTimeout(() => setSavedToast(false), 2500)
    } catch (err) {
      console.warn('[WritingBasicPage] 임시 저장 실패:', err)
    }
  }

  // 작성 내용 초기화 핸들러
  const handleReset = () => {
    if (!content && !topic) return
    if (window.confirm('작성 중인 논제와 본문을 모두 초기화하시겠습니까?')) {
      setTopic('')
      setContent('')
      localStorage.removeItem(DRAFT_STORAGE_KEY)
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 상단 글로벌 헤더 */}
      <SiteHeader />

      {/* 상단 타이틀 배너 섹션 */}
      <section className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white py-10 px-6 border-b border-slate-800">
        <div className="max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold mb-3">
            <PenTool className="w-3.5 h-3.5" />
            BASIC ESSAY WRITING WORKSPACE
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            논술 글쓰기 연습장
          </h1>
          <p className="text-slate-300 text-sm md:text-base mt-2 max-w-2xl leading-relaxed">
            제시문 요약, 비교 분석, 견해 논증 등 대입 논술의 기초 체력을 기르는 기본 글쓰기 공간입니다.
            아래 5단계 기초 훈련 코스를 선택하거나 자유 연습장에서 분량 감각을 연습해 보세요.
          </p>

          {/* 5단계 기초 훈련 + 자유 연습장 통일 네비게이션 바 (WritingDrillWorkspace와 동일 규격) */}
          <div className="flex flex-wrap items-center gap-2 mt-5">
            {WRITING_DRILL_CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                href={cat.href}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700 transition"
              >
                {cat.shortLabel}
              </Link>
            ))}
            <Link
              href="/writing"
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white shadow-sm border border-blue-400 transition"
            >
              자유 연습장
            </Link>
          </div>
        </div>
      </section>

      {/* 본문 워크스페이스 섹션 */}
      <section className="flex-1 max-w-5xl w-full mx-auto py-8 px-4 md:px-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 좌측(또는 상단): 글쓰기 에디터 영역 */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs flex flex-col gap-5">
            {/* 추천 연습 논제 10선 드롭다운 + 직접 입력란 */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label
                  htmlFor="essay-topic"
                  className="block text-xs font-bold text-slate-600 uppercase tracking-wider"
                >
                  연습 논제 / 제목
                </label>
                <select
                  aria-label="추천 연습 논제 선택"
                  value={selectedPresetId}
                  onChange={(e) => handleSelectPresetTopic(e.target.value)}
                  className="max-w-full md:max-w-[420px] px-3 py-1.5 text-xs font-bold text-slate-800 bg-blue-50/70 border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30 cursor-pointer"
                >
                  <option value="">🎯 추천 논제 10선에서 선택 (또는 아래 직접 입력)</option>
                  {FREE_WRITING_TOPICS.map((item, idx) => (
                    <option key={item.id} value={item.id}>
                      {idx + 1}. [{item.category}] {item.title}
                    </option>
                  ))}
                </select>
              </div>
              <input
                id="essay-topic"
                type="text"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value)
                  if (selectedPresetId) setSelectedPresetId('')
                }}
                placeholder="추천 논제를 선택하거나 원하는 논제/제목을 직접 입력하세요"
                className="w-full px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition"
              />
              {selectedPreset && (
                <p className="text-xs font-semibold text-blue-800 bg-blue-50/70 border border-blue-100 rounded-lg px-3 py-2 m-0">
                  💡 <strong>접근 가이드:</strong> {selectedPreset.guide}
                </p>
              )}
            </div>

            {/* 목표 분량 선택 및 실시간 글자 수 표시 바 */}
            <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-4 bg-slate-50 rounded-xl border border-slate-200/80">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-700">목표 글자 수</span>
                <div className="flex items-center gap-1 ml-1">
                  {[500, 800, 1000, 1200].map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => setTargetLength(len)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                        targetLength === len
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {len}자
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-600 font-medium">
                  공백 포함{' '}
                  <strong className="text-blue-700 font-extrabold text-sm">
                    {charCountWithSpaces.toLocaleString()}
                  </strong>
                  /{targetLength}자
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-slate-500 font-medium">
                  공백 제외 <strong className="text-slate-700">{charCountWithoutSpaces.toLocaleString()}</strong>자
                </span>
              </div>
            </div>

            {/* 분량 진행률 게이지 */}
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 rounded-full ${
                  progressPercent >= 90 && progressPercent <= 110
                    ? 'bg-emerald-500'
                    : progressPercent > 110
                    ? 'bg-amber-500'
                    : 'bg-blue-600'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* 답안 본문 작성 텍스트 영역 */}
            <div>
              <label
                htmlFor="essay-content"
                className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2"
              >
                논술 답안 작성
              </label>
              <textarea
                id="essay-content"
                rows={16}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="서론(도입) - 본론(비교·분석·논증) - 결론(종합)의 흐름을 의식하며 답안을 작성해 보세요."
                className="w-full p-4 text-[15px] leading-relaxed text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition resize-y font-sans"
              />
            </div>

            {/* 하단 액션 버튼 영역 */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                초기화
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {savedToast && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4" />
                    임시 저장됨
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  임시 저장
                </button>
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
        </div>

        {/* 우측(또는 하단): 논술 글쓰기 핵심 가이드 사이드바 */}
        <aside className="flex flex-col gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <BookOpen className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-extrabold text-slate-900">논술 글쓰기 기본 원칙</h2>
            </div>
            <ul className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <li className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <strong className="block text-slate-900 font-bold mb-0.5">1. 두괄식 핵심 문장 배치</strong>
                각 문단의 첫 문장에 논제의 요구사항에 답하는 핵심 주장을 명확하게 제시하세요.
              </li>
              <li className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <strong className="block text-slate-900 font-bold mb-0.5">2. 제시문 문장 그대로 옮겨 쓰기 지양</strong>
                제시문의 핵심 어휘는 활용하되, 문장 구조는 자신의 언어로 일반화·추상화하여 재구성하세요.
              </li>
              <li className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <strong className="block text-slate-900 font-bold mb-0.5">3. 적정 분량(90%~100%) 준수</strong>
                목표 글자 수의 ±10% 이내를 유지하며 문단 간 균형 잡힌 비중을 배분하세요.
              </li>
            </ul>
          </div>

          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-2xl p-5 shadow-xs">
            <div className="flex items-center gap-1.5 text-blue-200 text-xs font-bold mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              실전 기출 & AI 채점 안내
            </div>
            <h3 className="text-sm font-extrabold mb-2">
              대학별 실전 원고지 환경에서 연습하고 싶으신가요?
            </h3>
            <p className="text-xs text-blue-100 leading-relaxed mb-4">
              메인 화면에서 목표 대학을 선택하면 실제 고사장 원고지 UI와 대학별 루브릭 기반 AI 정밀 첨삭을 이용할 수 있습니다.
            </p>
            <button
              type="button"
              onClick={() => router.push('/')}
              className="w-full py-2 px-3 bg-white text-blue-700 hover:bg-blue-50 text-xs font-extrabold rounded-lg transition cursor-pointer"
            >
              대학별 실전 논술 보러 가기
            </button>
          </div>
        </aside>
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


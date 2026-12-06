'use client'

/**
 * @file components/univ/UniversityDetailPage.tsx
 * @description 대학별 논술 전용 상세 페이지 컴포넌트 (홍익대, 경희대, 동국대 등 동적 DB 연동 및 3대 탭)
 */

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import {
  GraduationCap,
  Sliders,
  ArrowLeft,
  FileText,
  TrendingUp,
  ClipboardList,
  Sparkles,
  ChevronRight,
  BookOpen
} from 'lucide-react'
import Brand from '@/components/common/Brand'
import { useAuth } from '@/components/AuthGate'
import { UNIVERSITY_EXAM_TRACKS, getUniversityName } from '@/lib/constants/universities'
import {
  getUniversity,
  getUniversityExams,
  getUniversityTrends,
  getUniversityRubrics,
  type ScoringRuleItem,
  type RubricItem,
  type TrendItem
} from '@/lib/api/university'

interface UniversityDetailPageProps {
  univId?: string
  onBack: () => void
  onStartExam: (univName?: string, examId?: string, questionId?: string) => void
}

export default function UniversityDetailPage({
  univId = 'hongik',
  onBack,
  onStartExam,
}: UniversityDetailPageProps) {
  // 관리자 권한 확인 (admin 계정으로 로그인 시 true)
  const { isAdmin } = useAuth()

  const [activeTab, setActiveTab] = useState<'exams' | 'trends' | 'rubric'>('exams')
  const [filter, setFilter] = useState<'past' | 'mock' | 'expected'>('past')

  const defaultOverview = {
    university: getUniversityName(univId),
    faculty: UNIVERSITY_EXAM_TRACKS[univId]?.join(' · ') || '인문·사회계열',
    examDuration: '100~120분',
    totalQuestions: '2~3문항',
    charPerQuestion: '문항당 800~1,000자',
    examFormat: '원고지 완결형 서술',
    scoringRules: [] as ScoringRuleItem[],
  }

  // Supabase DB 비동기 데이터 상태 (100% DB 데이터와 1:1 동기화하여 하드코딩 잔재 방지)
  const [overview, setOverview] = useState(defaultOverview)
  const [exams, setExams] = useState<any[]>([])
  const [trends, setTrends] = useState<TrendItem[]>([])
  const [scoringRules, setScoringRules] = useState<ScoringRuleItem[]>([])
  const [rubrics, setRubrics] = useState<RubricItem[]>([])

  // 동적 계열 목록 추출: 실제 DB에 등록된 시험이 있으면 해당 시험들의 target_faculty만 탭으로 구성 (잘못된 기본 프리셋 빈 탭 방지)
  const availableFaculties = useMemo(() => {
    const presetList = UNIVERSITY_EXAM_TRACKS[univId] ? [...UNIVERSITY_EXAM_TRACKS[univId]] : []
    const examFaculties: string[] = []
    exams.forEach((e: any) => {
      const fac = String(e.targetFaculty || e.target_faculty || '').trim()
      if (fac && !examFaculties.includes(fac)) {
        examFaculties.push(fac)
      }
    })

    // 1) 실제 DB에 등록된 시험 계열이 1개 이상이면, 프리셋 순서만 참고해 정렬한 실제 등록 계열만 노출
    if (examFaculties.length > 0) {
      return [...examFaculties].sort((a, b) => {
        const ia = presetList.indexOf(a)
        const ib = presetList.indexOf(b)
        if (ia !== -1 && ib !== -1) return ia - ib
        if (ia !== -1) return -1
        if (ib !== -1) return 1
        return 0
      })
    }

    // 2) 등록된 시험이 아직 0건일 때만 출제경향 또는 기본 프리셋을 fallback으로 사용
    const trendFaculties: string[] = []
    trends.forEach((t: any) => {
      const fac = String(t.passageStructure?.faculty || t.faculty || '').trim()
      if (fac && !trendFaculties.includes(fac)) {
        trendFaculties.push(fac)
      }
    })
    if (trendFaculties.length > 0) return trendFaculties
    if (presetList.length > 0) return presetList
    return ['인문계열 (공통)']
  }, [univId, exams, trends])

  // 대학별 마지막 선택 모집 계열을 localStorage에 기억하여 답안 작성 페이지 왕복 시에도 선택 상태 유지
  const facultyStorageKey = `nonsulpass_univ_faculty_${univId}`
  const [selectedFacultyTab, setSelectedFacultyTab] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(`nonsulpass_univ_faculty_${univId}`)
        if (saved) return saved
      } catch {}
    }
    return UNIVERSITY_EXAM_TRACKS[univId]?.[0] || ''
  })

  // 사용자가 명시적으로 모집 계열 버튼을 클릭했을 때만 localStorage에 저장 (초기 로딩 중 덮어쓰기 방지)
  const handleSelectFacultyTab = (fac: string) => {
    setSelectedFacultyTab(fac)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(facultyStorageKey, fac)
      } catch {}
    }
  }

  useEffect(() => {
    if (availableFaculties.length === 0) return

    // 저장된 계열이 현재 대학의 유효 목록에 있으면 최우선 복원
    let savedFaculty: string | null = null
    if (typeof window !== 'undefined') {
      try {
        savedFaculty = localStorage.getItem(facultyStorageKey)
      } catch {}
    }

    if (savedFaculty && availableFaculties.includes(savedFaculty)) {
      if (selectedFacultyTab !== savedFaculty) {
        setSelectedFacultyTab(savedFaculty)
      }
      return
    }

    if (!selectedFacultyTab || !availableFaculties.includes(selectedFacultyTab)) {
      setSelectedFacultyTab(availableFaculties[0])
    }
  }, [availableFaculties, selectedFacultyTab, facultyStorageKey])

  // Supabase DB에서 최신 데이터 비동기 동기화
  useEffect(() => {
    let isMounted = true
    async function fetchDbData() {
      try {
        const [univData, examsData, trendsData, rubricsData] = await Promise.all([
          getUniversity(univId),
          getUniversityExams(univId),
          getUniversityTrends(univId),
          getUniversityRubrics(univId),
        ])
        if (isMounted) {
          if (univData) {
            setOverview((prev) => ({
              ...prev,
              university: univData.name,
              faculty: univData.faculty,
              examDuration: univData.examDuration,
              totalQuestions: univData.totalQuestions,
              charPerQuestion: univData.charPerQuestion,
              examFormat: univData.examFormat,
            }))
          }
          const safeExams = examsData || []
          setExams(safeExams as any)
          if (safeExams.length > 0) {
            // 기출문제가 0건이고 모의논술이나 예상문제만 등록된 경우 해당 서브탭으로 자동 전환
            const hasPast = safeExams.some((e: any) => e.type === '기출문제')
            const hasMock = safeExams.some((e: any) => e.type === '모의논술')
            if (!hasPast && hasMock) {
              setFilter('mock')
            } else if (!hasPast && !hasMock) {
              setFilter('expected')
            }
          }
          setTrends((trendsData || []) as any)
          setScoringRules(rubricsData?.scoringRules || [])
          setRubrics(rubricsData?.rubrics || [])
        }
      } catch (err) {
        console.warn(`[UniversityDetailPage] DB 데이터 조회 중 오류 (${univId}):`, err)
      }
    }
    fetchDbData()
    return () => {
      isMounted = false
    }
  }, [univId])

  // 계열 문자열 정밀 매칭 헬퍼 ("인문계열 I"이 "인문계열 II"에 오매칭되는 부분 문자열 버그 방지)
  const matchesFaculty = (rawValue: string | undefined | null, selectedTab: string): boolean => {
    const target = String(selectedTab || '').trim().replace(/\s+/g, ' ')
    const raw = String(rawValue || '').trim().replace(/\s+/g, ' ')
    if (!target || !raw) return true
    if (raw === target) return true

    // "[계열명] ..." 형식 접두어가 있는 경우 대괄호 내부 계열명과 정확 일치 비교
    const bracketMatch = raw.match(/^\[([^\]]+)\]/)
    if (bracketMatch) {
      return bracketMatch[1].trim().replace(/\s+/g, ' ') === target
    }

    // "인문계열 II 문제 1"처럼 뒤에 문항명이 붙는 경우, 매칭 끝 바로 뒤에 I/V/X/숫자/영문이 이어지지 않는 경계만 허용
    const idx = raw.indexOf(target)
    if (idx !== -1) {
      const nextChar = raw.charAt(idx + target.length)
      if (!nextChar || !/[A-Za-z0-9ⅠⅡⅢⅣⅤ]/.test(nextChar)) {
        return true
      }
    }
    return false
  }

  // 선택된 계열에 해당하는 시험 목록 필터링 (정확 일치 기준 — 인문계열 I / II 혼선 원천 차단)
  const facultyExams = useMemo(() => {
    if (availableFaculties.length <= 1 || !selectedFacultyTab) return exams
    const selectedNorm = selectedFacultyTab.trim().replace(/\s+/g, ' ')
    return exams.filter((item: any) => {
      const fac = String(item.targetFaculty || item.target_faculty || '').trim().replace(/\s+/g, ' ')
      if (!fac) return true
      return fac === selectedNorm
    })
  }, [exams, selectedFacultyTab, availableFaculties.length])

  const expectedCount = facultyExams.filter((e: any) => e.type === '예상문제').length

  const filteredExams = facultyExams.filter((item: any) => {
    if (filter === 'past') return item.type === '기출문제'
    if (filter === 'mock') return item.type === '모의논술'
    return item.type === '예상문제'
  })

  // 출제 경향 계열 필터링
  const displayedTrends = useMemo(() => {
    if (!selectedFacultyTab || availableFaculties.length <= 1) return trends
    const matched = trends.filter((t: any) => {
      const fac = t.passageStructure?.faculty || t.faculty
      if (!fac) return true
      return matchesFaculty(fac, selectedFacultyTab)
    })
    return matched.length > 0 ? matched : trends
  }, [trends, selectedFacultyTab, availableFaculties.length])

  // 채점 기준 배점 체계 계열 필터링
  const displayedRules = useMemo(() => {
    if (!selectedFacultyTab || availableFaculties.length <= 1) return scoringRules
    const matched = scoringRules.filter((r: any) => {
      return !r.faculty || matchesFaculty(r.faculty, selectedFacultyTab)
    })
    return matched.length > 0 ? matched : scoringRules
  }, [scoringRules, selectedFacultyTab, availableFaculties.length])

  // 루브릭 기준 계열 필터링
  const displayedRubrics = useMemo(() => {
    if (!selectedFacultyTab || availableFaculties.length <= 1) return rubrics
    const matched = rubrics.filter((rub: any) => {
      if (!rub.category) return true
      if (rub.category.includes('[') && rub.category.includes(']')) {
        return matchesFaculty(rub.category, selectedFacultyTab)
      }
      return true
    })
    return matched.length > 0 ? matched : rubrics
  }, [rubrics, selectedFacultyTab, availableFaculties.length])

  return (
    <main className="univ-detail-shell">
      {/* 상단 내비게이션 바 */}
      <header className="univ-detail-nav">
        <Brand onHome={onBack} />
        <div className="flex items-center gap-3">
          {/* 관리자(admin) 계정으로 로그인한 경우에만 관리자 센터 이동 버튼 노출 */}
          {isAdmin && (
            <Link
              href={`/admin?univ=${univId}`}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 rounded-lg transition"
              title={`${overview.university} 관리자 센터로 이동`}
            >
              <Sliders className="w-3.5 h-3.5" />
              관리자 센터
            </Link>
          )}
          <button type="button" className="univ-back-btn" onClick={onBack}>
            <ArrowLeft /> 메인 화면으로 돌아가기
          </button>
        </div>
      </header>

      {/* 대학 논술 히어로 배너 */}
      <section className="univ-hero-banner">
        <div className="univ-hero-inner">
          <div className="univ-hero-title-area">
            <span className="univ-hero-pill">
              <GraduationCap className="w-3.5 h-3.5" /> 2027학년도 대입 수시 논술 대비
            </span>
            <h1>
              <span>{overview.university}</span> {selectedFacultyTab ? `${selectedFacultyTab} ` : (overview.faculty.includes('인문') ? '인문계열 ' : '')}논술 완벽 분석
            </h1>
            <p>
              {overview.university} 출제위원회의 공식 평가 가이드라인에 기반한 문항별 출제 패턴,
              핵심 감점 방지 팁 및 최근 기출·실전 모의논술을 한눈에 확인하세요.
            </p>
          </div>
        </div>
      </section>

      {/* 대학별 세부 모집 계열 전환 바 (2개 이상 계열 보유 시 노출) */}
      {availableFaculties.length > 1 && (
        <div className="bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 py-3 sticky top-[57px] z-30 shadow-md">
          <div className="max-w-5xl mx-auto flex items-center justify-between flex-wrap gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
                모집 계열:
              </span>
              <div className="inline-flex p-1 bg-slate-800/90 rounded-xl border border-slate-700/70 shadow-inner gap-1">
                {availableFaculties.map((fac) => {
                  const isSelected = selectedFacultyTab === fac
                  return (
                    <button
                      key={fac}
                      type="button"
                      onClick={() => handleSelectFacultyTab(fac)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30 ring-1 ring-blue-400'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700/50'
                      }`}
                    >
                      {fac}
                    </button>
                  )
                })}
              </div>
            </div>
            <span className="text-[11.5px] text-slate-400">
              💡 <strong className="text-blue-400">{selectedFacultyTab}</strong> 전용 문항 구조 · 채점 기준이 적용 중입니다.
            </span>
          </div>
        </div>
      )}

      {/* 대학 상세 페이지 서브 탭 네비게이션 */}
      <div className="univ-subnav-bar">
        <div className="univ-subnav-inner">
          <button
            type="button"
            className={`univ-subnav-item ${activeTab === 'exams' ? 'active' : ''}`}
            onClick={() => setActiveTab('exams')}
          >
            <FileText className="w-4 h-4" />
            <span>기출·모의고사 응시</span>
            <span className="univ-subnav-badge">{facultyExams.length}</span>
          </button>
          <button
            type="button"
            className={`univ-subnav-item ${activeTab === 'trends' ? 'active' : ''}`}
            onClick={() => setActiveTab('trends')}
          >
            <TrendingUp className="w-4 h-4" />
            <span>출제 경향 및 유형 분석</span>
          </button>
          <button
            type="button"
            className={`univ-subnav-item ${activeTab === 'rubric' ? 'active' : ''}`}
            onClick={() => setActiveTab('rubric')}
          >
            <ClipboardList className="w-4 h-4" />
            <span>채점 기준 및 배점 체계</span>
          </button>
        </div>
      </div>

      {/* 탭 1: 기출·모의고사 응시 (기본 화면) */}
      {activeTab === 'exams' && (
        <>
          {/* 논술 기본 규격 요약 스트립 */}
          <div className="univ-overview-strip">
            <div className="univ-overview-grid">
              <div className="overview-cell">
                <span className="overview-label">시험 시간</span>
                <span className="overview-val">{overview.examDuration}</span>
                <span className="overview-sub">{selectedFacultyTab || overview.faculty}</span>
              </div>
              <div className="overview-cell">
                <span className="overview-label">답안 분량</span>
                <span className="overview-val">{overview.charPerQuestion}</span>
                <span className="overview-sub">
                  글자 수 규정 엄수 <span className="overview-sub-warn">(감점 주의)</span>
                </span>
              </div>
              <div className="overview-cell">
                <span className="overview-label">제시문 구성</span>
                <span className="overview-val">{overview.totalQuestions}</span>
                <span className="overview-sub">문항별 독립 제시문 및 자료 구성</span>
              </div>
              <div className="overview-cell">
                <span className="overview-label">답안 형식</span>
                <span className="overview-val">{overview.examFormat}</span>
                <span className="overview-sub">서론-본론-결론의 유기적 구성</span>
              </div>
            </div>
          </div>

          <div className="univ-content-shell">
            {/* 논술 기출 문제 및 모의 논술 문제 리스트 */}
            <section className="univ-section-block">
              <div className="univ-block-head">
                <div>
                  <h2><FileText className="w-5 h-5 text-blue-600" /> 논술 기출 문제 및 모의 논술 문제</h2>
                </div>
              </div>

              <div className="exam-filter-row">
                <div className="filter-tabs-group">
                  <div className="filter-tabs">
                    <button
                      type="button"
                      className={filter === 'past' ? 'active' : ''}
                      onClick={() => setFilter('past')}
                    >
                      기출문제 ({facultyExams.filter((e: any) => e.type === '기출문제').length})
                    </button>
                    <button
                      type="button"
                      className={filter === 'mock' ? 'active' : ''}
                      onClick={() => setFilter('mock')}
                    >
                      모의논술 ({facultyExams.filter((e: any) => e.type === '모의논술').length})
                    </button>
                  </div>

                  {/* 우측에 독립적으로 배치된 예상문제 버튼 */}
                  <button
                    type="button"
                    className={`filter-btn-expected ${filter === 'expected' ? 'active' : ''}`}
                    onClick={() => setFilter('expected')}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    예상문제 ({expectedCount})
                  </button>
                </div>
              </div>

              <div className="problem-list-container">
                {filteredExams.length === 0 ? (
                  <div className="problem-empty-state">
                    <Sparkles className="w-8 h-8 text-indigo-400 mb-2" />
                    <h4>등록된 {filter === 'expected' ? '실전 예상문제' : '문제'}가 아직 없습니다</h4>
                    <p>출제위원 AI 및 교수진의 최근 출제 경향을 반영한 실전 예상문제가 곧 리스트에 추가됩니다.</p>
                  </div>
                ) : (
                  filteredExams.map((exam: any) => (
                    <button
                      key={exam.id}
                      type="button"
                      className="problem-row"
                      onClick={() => onStartExam(overview.university, exam.id)}
                    >
                      <span className="problem-main">
                        <strong>{exam.title}</strong>
                        <span className="summary-snippet">📌 {exam.summary}</span>
                      </span>
                      <div className="problem-side-meta">
                        <ChevronRight className="w-4 h-4 problem-arrow" />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* 탭 2: 출제 경향 및 유형 분석 */}
      {activeTab === 'trends' && (
        <div className="univ-content-shell">
          <section className="univ-section-block">
            <div className="univ-block-head" style={{ paddingBottom: '20px', marginBottom: '28px' }}>
              <div>
                <h2 style={{ marginBottom: '22px' }}>
                  <BookOpen className="w-5 h-5 text-blue-600" /> {overview.university} {selectedFacultyTab ? `[${selectedFacultyTab}] ` : ''}논술 출제 형식 및 유형별 경향 총괄 분석
                </h2>
                <p style={{ fontSize: '15.5px', marginTop: '0px', lineHeight: '1.6', color: '#475569', fontWeight: 500 }}>
                  {overview.university} 공식 출제 자료 및 선행학습 영향평가서를 정밀 분석하여 체계화한 핵심 출제 유형입니다.
                </p>
              </div>
            </div>
            <div className="trend-card-grid">
              {displayedTrends.length === 0 ? (
                <div
                  className="problem-empty-state"
                  style={{
                    gridColumn: '1 / -1',
                    background: '#f8fafc',
                    borderRadius: '14px',
                    border: '1px dashed #cbd5e1',
                  }}
                >
                  <BookOpen className="w-8 h-8 text-slate-400 mb-2" />
                  <h4>등록된 출제 경향 및 유형 분석 데이터가 없습니다</h4>
                  <p>
                    관리자 페이지에서 {overview.university} 출제 자료 및 선행학습 영향평가서를 등록하면 문항 분석과 고득점 작성 공식이 자동으로 제공됩니다.
                  </p>
                </div>
              ) : (
                displayedTrends.map((trend: any, idx: number) => (
                  <div key={idx} className="trend-card">
                    <div className="trend-card-header">
                      <span className="trend-q-tag">{trend.questionNumber}</span>
                      <span className="trend-weight">{trend.examTime}</span>
                    </div>
                    <h3 className="text-[17.5px] font-extrabold text-slate-900 mb-1">{trend.questionType}</h3>
                    <div className="text-[14px] text-blue-700 font-bold mb-3.5">
                      ⚖️ 배점 가중: {trend.scoreWeight}
                    </div>

                    {/* 1. 전형적 발문 출제 공식 (문제 형식) */}
                    <div className="mb-3.5 p-3.5 bg-blue-50/70 border border-blue-200/70 rounded-lg">
                      <span className="text-[14px] font-bold text-blue-900 block mb-2">
                        📋 전형적 문제 출제 공식 (발문 형식):
                      </span>
                      <p className="text-[14.5px] text-blue-950 font-medium leading-[1.7] bg-white p-3 rounded-lg border border-blue-100/80">
                        {trend.questionTemplate}
                      </p>
                    </div>

                    {/* 2. 제시문 구성 체계 */}
                    <div className="mb-3.5 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                      <span className="text-[14px] font-bold text-slate-900 block">
                        🧩 제시문 구성 체계:
                      </span>
                      <p className="text-[14px] text-slate-800 font-medium leading-relaxed pl-3 border-l-2 border-blue-500">
                        {trend.passageStructure?.base || ''}
                      </p>
                      <p className="text-[14px] text-slate-800 font-medium leading-relaxed pl-3 border-l-2 border-amber-500">
                        {trend.passageStructure?.targets || ''}
                      </p>
                    </div>

                    {/* 3. 일반적 출제 경향 설명 */}
                    <p className="trend-desc">{trend.description}</p>

                    {/* 4. 고득점 3단계 작성 공식 */}
                    <div className="my-3.5">
                      <span className="text-[14px] font-bold text-slate-900 block mb-2.5">
                        ✍️ 고득점 3단계 작성 공식 & 분량 가이드:
                      </span>
                      <div className="space-y-2">
                        {(trend.writingFormula || []).map((f: any, fIdx: number) => (
                          <div key={fIdx} className="p-3 bg-white border border-slate-200 rounded-md shadow-xs">
                            <div className="flex items-center justify-between text-[14px] mb-1.5">
                              <strong className="text-blue-700 font-bold">{f.step}: {f.title}</strong>
                              <span className="text-[12.5px] text-slate-700 font-bold bg-slate-100 px-2.5 py-0.5 rounded">{f.charGuide}</span>
                            </div>
                            <p className="text-[14px] text-slate-700 font-medium leading-relaxed">{f.desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 빈출 주제 키워드 */}
                    <div className="mt-3.5 pt-3.5 border-t border-slate-100">
                      <span className="text-[13.5px] font-bold text-slate-700 block mb-2">
                        💡 대표 빈출 핵심 개념:
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {(trend.frequentThemes || []).map((theme: any, tIdx: number) => (
                          <span key={tIdx} className="text-[13px] bg-slate-100 text-slate-800 px-3 py-1 rounded-full font-semibold">
                            #{theme}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* 탭 3: 채점 기준 및 배점 체계 */}
      {activeTab === 'rubric' && (
        <>
          {/* 대학별 수시 모집단위별 문항 배점 가중치 카드 섹션 */}
          <section className="scoring-rules-wrap" style={{ margin: '0 auto 36px' }}>
            <div className="scoring-rules-header">
              <h2 className="scoring-rules-title">
                <GraduationCap className="w-5 h-5 text-blue-600" />
                <span>{overview.university} {selectedFacultyTab ? `[${selectedFacultyTab}] ` : ''}수시 모집단위별 문항 배점 체계</span>
              </h2>
              <span className="scoring-rules-badge">공식 입시요강 기준</span>
            </div>
            <div className="scoring-rules-grid">
              {displayedRules.map((rule, rIdx) => (
                <div key={rIdx} className="scoring-rule-card">
                  <div className="scoring-card-head">
                    <span className="scoring-card-faculty">{rule.faculty}</span>
                    {rule.chip && <span className="scoring-card-chip">{rule.chip}</span>}
                  </div>
                  <div className="scoring-card-score">{rule.score}</div>
                  <p className="scoring-card-sub">{rule.subDesc}</p>
                </div>
              ))}
            </div>
          </section>

          <div className="univ-content-shell">
            {/* 공식 채점 기준 및 감점 방지 원칙 */}
            <section className="univ-section-block">
              <div className="univ-block-head" style={{ paddingBottom: '20px', marginBottom: '28px' }}>
                <div>
                  <h2 style={{ marginBottom: '22px' }}>
                    <Sparkles className="w-5 h-5 text-blue-600" /> 출제위원회 공식 채점 기준 및 감점 방지 원칙
                  </h2>
                  <p style={{ fontSize: '15.5px', marginTop: '0px', lineHeight: '1.6', color: '#475569', fontWeight: 500 }}>
                    {overview.university} 실제 문항카드에 명시된 공통 평가 요소와 실전 감점 방지 핵심 가이드입니다.
                  </p>
                </div>
              </div>
              <div className="rubric-board">
                {displayedRubrics.length === 0 ? (
                  <div
                    className="problem-empty-state"
                    style={{
                      width: '100%',
                      background: '#f8fafc',
                      borderRadius: '14px',
                      border: '1px dashed #cbd5e1',
                    }}
                  >
                    <Sparkles className="w-8 h-8 text-slate-400 mb-2" />
                    <h4>등록된 공식 채점 기준 및 감점 방지 원칙이 없습니다</h4>
                    <p>
                      관리자 페이지에서 {overview.university} 채점 기준표 및 감점 원칙 자료를 등록하면 공식 루브릭 보드가 표시됩니다.
                    </p>
                  </div>
                ) : (
                  displayedRubrics.map((item, idx) => (
                    <div key={idx} className="rubric-column-card">
                      <div className="rubric-col-top">
                        <span className="rubric-ratio">{item.ratio}</span>
                      </div>
                      <h3 className="rubric-col-name">{item.category}</h3>
                      <p className="rubric-col-desc">{item.desc}</p>
                      <ul className="rubric-bullet-points">
                        {item.details.map((detail, dIdx) => (
                          <li key={dIdx}>{detail}</li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      )}

      <footer className="home-footer">
        <Brand onHome={onBack} />
        <span>© 2027 Nonsul Pass Lab. {overview.university} 최근 공식 입시 데이터 탑재</span>
      </footer>
    </main>
  )
}

/**
 * @file data/writing-drills.ts
 * @description 논술 연습장 5단계 기초 글쓰기 훈련 데이터셋
 *              (1. 제시문 핵심 요약 / 2. 제시문 비교·대조 / 3. 문장 다듬기 / 4. 도표·통계 3문장 해석 / 5. 논증 1문단 완성)
 */

import { SUMMARY_DRILLS } from './writing-summary-drills'
import { COMPARE_DRILLS } from './writing-compare-drills'
import { POLISH_DRILLS } from './writing-polish-drills'
import { CHART_DRILLS } from './writing-chart-drills'
import { ARGUMENT_DRILLS } from './writing-argument-drills'

export type DrillCategoryId = 'summary' | 'compare' | 'polish' | 'chart' | 'argument'

export interface DrillPassageBlock {
  label: string
  text: string
}

export interface DrillTableData {
  caption: string
  unit?: string
  headers: string[]
  rows: string[][]
}

export interface DrillChartSeries {
  name: string
  values: number[]
  color?: string
}

export interface DrillChartData {
  type: 'bar' | 'line' | 'stacked'
  caption: string
  unit?: string
  labels: string[]
  series: DrillChartSeries[]
}

export interface WritingDrillItem {
  id: string
  title: string
  topicTag: string
  difficulty: '기초' | '표준' | '실전'
  prompt: string
  /** 요약 훈련 전용: 1문장(60자) / 3문장(200자) 모드별 목표 글자수 및 모범답안 */
  summaryModes?: {
    oneSentence: { targetChars: number; guide: string; modelAnswer: string }
    threeSentences: { targetChars: number; guide: string; modelAnswer: string }
  }
  targetChars: number
  minChars: number
  maxChars: number
  passages?: DrillPassageBlock[]
  /** 문장 다듬기 훈련 전용: 결함이 있는 원본 답안과 결함 힌트 */
  flawedDraft?: string
  flawHints?: string[]
  /** 도표·통계 해석 훈련 전용: 통계 표 데이터 */
  tableData?: DrillTableData
  /** 도표·통계 해석 훈련 전용: SVG 그래프(막대·꺾은선·누적비중) 데이터 */
  chartData?: DrillChartData
  /** 핵심 포함 키워드 (실시간 자동 체크용) */
  keywords: string[]
  /** 작성 공식 팁 */
  formulaTips: string[]
  /** 공식 모범 답안 */
  modelAnswer: string
  /** 모범 답안 해설 */
  modelExplanation: string
}

export interface DrillCategoryMeta {
  id: DrillCategoryId
  step: number
  href: string
  menuLabel: string
  shortLabel: string
  badge: string
  headline: string
  description: string
  accentColor: string
  drills: WritingDrillItem[]
}

export const WRITING_DRILL_CATEGORIES: DrillCategoryMeta[] = [
  // =========================================================================
  // 1단계: 제시문 핵심 요약 연습 (1문장 60자 / 3문장 200자)
  // =========================================================================
  {
    id: 'summary',
    step: 1,
    href: '/writing/summary',
    menuLabel: '제시문 핵심 요약 연습',
    shortLabel: '1. 핵심 요약',
    badge: 'STEP 1 · SUMMARY DRILL',
    headline: '제시문 핵심 요약 연습',
    description:
      '제시문 문장을 그대로 베껴 쓰지 않고, 핵심 논지만 자신의 언어로 압축하는 훈련입니다. 1문장(60자) 압축과 3문장(200자) 구조화 모드를 전환하며 연습해 보세요.',
    accentColor: '#2563eb',
    drills: SUMMARY_DRILLS,
  },

  // =========================================================================
  // 2단계: 제시문 비교·대조 연습 (200~300자)
  // =========================================================================
  {
    id: 'compare',
    step: 2,
    href: '/writing/compare',
    menuLabel: '제시문 비교·대조 연습',
    shortLabel: '2. 비교·대조',
    badge: 'STEP 2 · COMPARE & CONTRAST',
    headline: '제시문 비교·대조 연습',
    description:
      '두 제시문의 공통 논점(비교 기준)을 먼저 세우고, 핵심 관점의 차이를 대칭 구조로 서술하는 훈련입니다. 대입 논술 1번 문항의 가장 핵심적인 기초 체력입니다.',
    accentColor: '#0284c7',
    drills: COMPARE_DRILLS,
  },

  // =========================================================================
  // 3단계: 문장 다듬기(퇴고) 연습
  // =========================================================================
  {
    id: 'polish',
    step: 3,
    href: '/writing/polish',
    menuLabel: '문장 다듬기 연습',
    shortLabel: '3. 문장 다듬기',
    badge: 'STEP 3 · SENTENCE POLISHING',
    headline: '문장 다듬기 (퇴고) 연습',
    description:
      '실제 수험생 답안에서 가장 자주 감점되는 비문, 만연체(너무 긴 문장), 구어체·추측형 어미(“~인 것 같다”)를 간결하고 명료한 논술체로 고쳐 쓰는 훈련입니다.',
    accentColor: '#7c3aed',
    drills: POLISH_DRILLS,
  },

  // =========================================================================
  // 4단계: 도표·통계 3문장 해석 연습 (150~220자)
  // =========================================================================
  {
    id: 'chart',
    step: 4,
    href: '/writing/chart',
    menuLabel: '도표·통계 3문장 해석 연습',
    shortLabel: '4. 도표·통계 해석',
    badge: 'STEP 4 · DATA INTERPRETATION',
    headline: '도표·통계 3문장 해석 연습',
    description:
      '수치를 단순 나열하는 실수를 버리고, ① 전체 추세(증가·감소·역전) → ② 핵심 대비 수치 → ③ 사회적 함의의 3문장 공식으로 도표를 날카롭게 해석하는 훈련입니다.',
    accentColor: '#059669',
    drills: CHART_DRILLS,
  },

  // =========================================================================
  // 5단계: 논증 1문단 완성 연습 (300~380자)
  // =========================================================================
  {
    id: 'argument',
    step: 5,
    href: '/writing/argument',
    menuLabel: '논증 1문단 완성 연습',
    shortLabel: '5. 논증 1문단',
    badge: 'STEP 5 · ARGUMENT PARAGRAPH',
    headline: '논증 1문단 완성 연습',
    description:
      '실전 800~1,000자 논술의 핵심 뼈대인 [주장(T) → 근거(E) → 구체화(A) → 예상 반론 및 재반박(C)] 구조로 설득력 있는 1개 완성 문단(300~380자)을 작성하는 최종 기초 훈련입니다.',
    accentColor: '#d97706',
    drills: ARGUMENT_DRILLS,
  },
]

export function getDrillCategory(id: DrillCategoryId): DrillCategoryMeta {
  return (
    WRITING_DRILL_CATEGORIES.find((c) => c.id === id) || WRITING_DRILL_CATEGORIES[0]
  )
}

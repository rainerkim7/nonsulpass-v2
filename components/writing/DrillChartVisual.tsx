'use client'

/**
 * @file components/writing/DrillChartVisual.tsx
 * @description 4단계 도표·통계 해석 훈련용 경량 SVG 차트 렌더러
 *              (막대 그래프 'bar' · 시계열 꺾은선 'line' · 구성비 누적 막대 'stacked' 지원)
 */

import React from 'react'
import { BarChart3 } from 'lucide-react'
import type { DrillChartData } from '@/data/writing-drills'

const SERIES_COLORS = ['#2563eb', '#f59e0b', '#10b981', '#e11d48', '#7c3aed']

interface DrillChartVisualProps {
  chartData: DrillChartData
}

export default function DrillChartVisual({ chartData }: DrillChartVisualProps) {
  const { type, caption, unit, labels, series } = chartData

  // 전체 최대값 계산 (bar, line용)
  const allValues = series.flatMap((s) => s.values)
  const rawMax = Math.max(...allValues, 1)
  const rawMin = Math.min(...allValues, 0)
  const yMin = rawMin < 0 ? Math.floor(rawMin / 10) * 10 : 0
  const yMax = Math.ceil((rawMax * 1.15) / 10) * 10 || 100
  const yRange = Math.max(1, yMax - yMin)

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
      {/* 차트 제목 & 단위 */}
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md">
          <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
          {caption}
        </span>
        {unit && <span className="text-[11px] font-semibold text-slate-500">{unit}</span>}
      </div>

      {/* 범례 */}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        {series.map((s, idx) => (
          <span key={s.name} className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-slate-700">
            <span
              className="w-2.5 h-2.5 rounded-xs inline-block"
              style={{ backgroundColor: s.color || SERIES_COLORS[idx % SERIES_COLORS.length] }}
            />
            {s.name}
          </span>
        ))}
      </div>

      {/* 1) 그룹 막대 그래프 (bar) */}
      {type === 'bar' && (
        <div className="overflow-x-auto">
          <svg viewBox="0 0 520 225" className="w-full h-auto min-w-[360px]">
            {/* 수평 보조선 4개 */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const y = 185 - ratio * 155
              const tickVal = Math.round(yMin + ratio * yRange)
              return (
                <g key={idx}>
                  <line x1={42} y1={y} x2={505} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <text x={36} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {tickVal}
                  </text>
                </g>
              )
            })}

            {/* 그룹별 막대 */}
            {labels.map((label, lIdx) => {
              const groupW = (505 - 52) / labels.length
              const groupX = 52 + lIdx * groupW
              const barCount = series.length
              const barW = Math.min(28, (groupW - 18) / Math.max(1, barCount))
              const totalBarsW = barW * barCount + (barCount - 1) * 4
              const startX = groupX + (groupW - totalBarsW) / 2

              return (
                <g key={label}>
                  {series.map((s, sIdx) => {
                    const val = s.values[lIdx] ?? 0
                    const zeroY = 185 - ((0 - yMin) / yRange) * 155
                    const valY = 185 - ((val - yMin) / yRange) * 155
                    const topY = Math.min(zeroY, valY)
                    const barH = Math.max(2, Math.abs(zeroY - valY))
                    const x = startX + sIdx * (barW + 4)
                    const color = s.color || SERIES_COLORS[sIdx % SERIES_COLORS.length]
                    return (
                      <g key={s.name}>
                        <rect x={x} y={topY} width={barW} height={barH} rx={3} fill={color} opacity={0.92} />
                        <text
                          x={x + barW / 2}
                          y={val >= 0 ? topY - 4 : topY + barH + 11}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fill="#334155"
                        >
                          {val}
                        </text>
                      </g>
                    )
                  })}
                  <text
                    x={groupX + groupW / 2}
                    y={208}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    fill="#334155"
                  >
                    {label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      )}

      {/* 2) 시계열 꺾은선 그래프 (line) */}
      {type === 'line' && (
        <div className="overflow-x-auto">
          <svg viewBox="0 0 520 225" className="w-full h-auto min-w-[360px]">
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const y = 185 - ratio * 155
              const tickVal = Math.round(yMin + ratio * yRange)
              return (
                <g key={idx}>
                  <line x1={42} y1={y} x2={500} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
                  <text x={36} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                    {tickVal}
                  </text>
                </g>
              )
            })}

            {/* X축 라벨 */}
            {labels.map((label, lIdx) => {
              const x =
                labels.length === 1
                  ? 270
                  : 62 + (lIdx * (485 - 62)) / (labels.length - 1)
              return (
                <text
                  key={label}
                  x={x}
                  y={208}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="#334155"
                >
                  {label}
                </text>
              )
            })}

            {/* 시리즈별 꺾은선 & 포인트 */}
            {series.map((s, sIdx) => {
              const color = s.color || SERIES_COLORS[sIdx % SERIES_COLORS.length]
              const points = labels.map((_, lIdx) => {
                const x =
                  labels.length === 1
                    ? 270
                    : 62 + (lIdx * (485 - 62)) / (labels.length - 1)
                const val = s.values[lIdx] ?? 0
                const y = 185 - ((val - yMin) / yRange) * 155
                return { x, y, val }
              })
              const polylinePts = points.map((p) => `${p.x},${p.y}`).join(' ')

              return (
                <g key={s.name}>
                  <polyline
                    fill="none"
                    stroke={color}
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={polylinePts}
                  />
                  {points.map((p, pIdx) => (
                    <g key={pIdx}>
                      <circle cx={p.x} cy={p.y} r={4} fill="#ffffff" stroke={color} strokeWidth="2.2" />
                      <text
                        x={p.x}
                        y={p.y - (sIdx % 2 === 0 ? 8 : -14)}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="700"
                        fill={color}
                      >
                        {p.val}
                      </text>
                    </g>
                  ))}
                </g>
              )
            })}
          </svg>
        </div>
      )}

      {/* 3) 100% 구성비 누적 막대 그래프 (stacked) */}
      {type === 'stacked' && (
        <div className="flex flex-col gap-3.5 py-1">
          {labels.map((label, lIdx) => {
            const rowTotal = series.reduce((acc, s) => acc + Math.max(0, s.values[lIdx] ?? 0), 0) || 100
            return (
              <div key={label} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                  <span>{label}</span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {series.map((s) => `${s.name} ${s.values[lIdx]}%`).join(' · ')}
                  </span>
                </div>
                <div className="w-full h-7 rounded-lg overflow-hidden flex border border-slate-200 bg-slate-100">
                  {series.map((s, sIdx) => {
                    const val = Math.max(0, s.values[lIdx] ?? 0)
                    const pct = (val / rowTotal) * 100
                    const color = s.color || SERIES_COLORS[sIdx % SERIES_COLORS.length]
                    return (
                      <div
                        key={s.name}
                        style={{ width: `${pct}%`, backgroundColor: color }}
                        className="h-full flex items-center justify-center text-[11px] font-extrabold text-white"
                        title={`${s.name}: ${val}%`}
                      >
                        {pct >= 12 ? `${val}%` : ''}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

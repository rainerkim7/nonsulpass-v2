'use client'

/**
 * @file components/common/SiteHeader.tsx
 * @description 메인 페이지 및 주요 메뉴 페이지(/guide, /writing, /admissions, /qna)가 공유하는
 *              통일된 상단 글로벌 네비게이션 헤더
 */

import React, { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Sliders, UserCog, LogOut, ChevronDown, PenTool } from 'lucide-react'
import Brand from '@/components/common/Brand'
import { useAuth } from '@/components/AuthGate'
import { WRITING_DRILL_CATEGORIES } from '@/data/writing-drills'

const NAV_ITEMS = [
  { href: '/guide', label: '논술 글쓰기' },
  { href: '/writing', label: '논술 연습장', hasDropdown: true },
  { href: '/admissions', label: '논술 입시요강' },
  { href: '/qna', label: 'QnA' },
] as const

export default function SiteHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { isAuthenticated, isAdmin, userDisplayName, logout, openAuthModal, openProfileModal } = useAuth()
  const [isWritingMenuOpen, setIsWritingMenuOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement | null>(null)

  // 경로 이동 시 드롭다운 자동 닫기
  useEffect(() => {
    setIsWritingMenuOpen(false)
  }, [pathname])

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsWritingMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  return (
    <header className="home-topbar">
      <Brand hideSubtitle onHome={() => router.push('/')} />

      <nav className="home-nav" aria-label="주요 메뉴">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`)

          // '논술 연습장' 하위 5단계 기초 글쓰기 훈련 드롭다운 메뉴
          if ('hasDropdown' in item && item.hasDropdown) {
            return (
              <div
                key={item.href}
                ref={dropdownRef}
                className="relative"
                onMouseEnter={() => setIsWritingMenuOpen(true)}
                onMouseLeave={() => setIsWritingMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setIsWritingMenuOpen((prev) => !prev)}
                  className={`home-nav-trigger ${isActive ? 'active' : ''} inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0`}
                  aria-expanded={isWritingMenuOpen}
                  aria-haspopup="menu"
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isWritingMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isWritingMenuOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 top-full pt-2 z-50 min-w-[245px]"
                  >
                    <div className="bg-white border border-slate-200 rounded-xl shadow-xl py-2 overflow-hidden">
                      <div className="px-3.5 py-1.5 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                        단계별 기초 글쓰기 훈련
                      </div>
                      {WRITING_DRILL_CATEGORIES.map((cat) => {
                        const isSubActive = pathname === cat.href
                        return (
                          <Link
                            key={cat.id}
                            href={cat.href}
                            role="menuitem"
                            onClick={() => setIsWritingMenuOpen(false)}
                            className={`flex items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-semibold transition ${
                              isSubActive
                                ? 'bg-blue-50 text-blue-700 font-extrabold'
                                : 'text-slate-700 hover:bg-slate-50 hover:text-blue-700'
                            }`}
                            style={{ display: 'flex', textDecoration: 'none' }}
                          >
                            <span
                              className={`w-5 h-5 rounded-md text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                                isSubActive
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {cat.step}
                            </span>
                            <span>{cat.menuLabel}</span>
                          </Link>
                        )
                      })}
                      <div className="my-1.5 border-t border-slate-100" />
                      <Link
                        href="/writing"
                        role="menuitem"
                        onClick={() => setIsWritingMenuOpen(false)}
                        className={`flex items-center gap-2.5 px-3.5 py-2 text-[12.5px] font-semibold transition ${
                          pathname === '/writing'
                            ? 'bg-blue-50 text-blue-700 font-bold'
                            : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                        style={{ display: 'flex', textDecoration: 'none' }}
                      >
                        <PenTool className="w-3.5 h-3.5 text-slate-400" />
                        <span>자유 글쓰기 연습장</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={isActive ? 'active' : undefined}
            >
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="home-top-actions">
        {isAuthenticated ? (
          <>
            {/* 관리자 센터 바로가기 (admin 전용) */}
            {isAdmin && (
              <Link
                href="/admin"
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 rounded-lg transition"
              >
                <Sliders className="w-3.5 h-3.5" />
                관리자 센터
              </Link>
            )}

            {/* 사용자 이름(클릭 시 내 정보 수정) 및 로그아웃 버튼 */}
            <button
              type="button"
              onClick={openProfileModal}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-lg transition cursor-pointer"
              title="내 정보 수정"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isAdmin ? 'bg-amber-400' : 'bg-emerald-400'}`} />
              <span className="font-semibold text-slate-200">
                {isAdmin ? `관리자 (${userDisplayName})` : `${userDisplayName} 학생`}
              </span>
              <UserCog className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 bg-slate-800/60 hover:bg-slate-700/70 border border-slate-700/60 rounded-lg transition cursor-pointer"
              title="로그아웃"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>로그아웃</span>
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800/70 hover:bg-slate-700/70 border border-slate-700/60 rounded-lg transition cursor-pointer"
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-lg shadow-sm transition cursor-pointer"
            >
              무료 회원가입
            </button>
          </div>
        )}
      </div>
    </header>
  )
}

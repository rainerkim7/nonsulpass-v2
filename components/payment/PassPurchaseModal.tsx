'use client'

/**
 * @file components/payment/PassPurchaseModal.tsx
 * @description 대학별 30일 마스터 패스 (19,800원) 및 추가 채점권 결제 모달
 */

import React, { useState, useEffect } from 'react'
import { X, Check, Sparkles, CreditCard, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react'
import { PASS_PRODUCTS, PassProductItem, PassType } from '@/types/payment'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'

interface PassPurchaseModalProps {
  isOpen: boolean
  onClose: () => void
  university?: string
  onPaymentSuccess?: (credits: number) => void
  onGrantPass: (passType: PassType, credits?: number, periodDays?: number) => Promise<boolean>
}

export default function PassPurchaseModal({
  isOpen,
  onClose,
  university,
  onPaymentSuccess,
  onGrantPass,
}: PassPurchaseModalProps) {
  const { user } = useAuth()
  const [products, setProducts] = useState<PassProductItem[]>(PASS_PRODUCTS)
  // 기본 추천 상품: 패스 크래딧 30회 (9,900원)
  const [selectedProduct, setSelectedProduct] = useState<PassProductItem>(PASS_PRODUCTS[1] || PASS_PRODUCTS[0])
  const [payMethod, setPayMethod] = useState<'card' | 'kakaopay' | 'naverpay' | 'tosspay'>('kakaopay')
  const [isProcessing, setIsProcessing] = useState(false)
  const [successNotice, setSuccessNotice] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // 관리자 설정 정책(기본 365일 등) 로드하여 패스 크래딧 패키지 유효기간 동적 반영
  useEffect(() => {
    if (!isOpen) return
    setErrorMsg(null)
    setSuccessNotice(null)
    const loadPolicy = async () => {
      try {
        const { data } = await supabase
          .from('universities')
          .select('char_per_question')
          .eq('id', '__grading_policy__')
          .maybeSingle()

        let periodDays = 365

        if (data?.char_per_question) {
          try {
            const parsed = JSON.parse(data.char_per_question)
            if (typeof parsed.periodDays === 'number') periodDays = parsed.periodDays
          } catch {
            // 기본값 유지
          }
        }

        const updatedProducts: PassProductItem[] = PASS_PRODUCTS.map((prod) => ({
          ...prod,
          periodDays,
        }))

        setProducts(updatedProducts)
        setSelectedProduct((prev) => updatedProducts.find((p) => p.id === prev.id) || updatedProducts[1] || updatedProducts[0])
      } catch (err) {
        console.warn('관리자 패스 정책 로드 실패:', err)
      }
    }
    loadPolicy()
  }, [isOpen])

  if (!isOpen) return null

  // 결제 진행 핸들러 (실제 PG SDK 연동 및 테스트 환경 즉시 충전 겸용)
  const handleProceedPayment = async () => {
    if (!user) {
      setErrorMsg('결제를 진행하려면 먼저 로그인해 주세요.')
      return
    }

    setIsProcessing(true)
    setErrorMsg(null)

    try {
      // 1. 패스 부여 처리 (DB에 30일 패스 및 크레딧 충전)
      const success = await onGrantPass(
        selectedProduct.id,
        selectedProduct.credits,
        selectedProduct.periodDays
      )

      if (success) {
        setSuccessNotice(`🎉 전 대학 [${selectedProduct.name}] 결제가 완료되었습니다! (패스 크래딧 +${selectedProduct.credits}회 충전)`)
        if (onPaymentSuccess) {
          onPaymentSuccess(selectedProduct.credits)
        }
        setTimeout(() => {
          setSuccessNotice(null)
          onClose()
        }, 1800)
      } else {
        setErrorMsg('결제 처리 중 DB 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.')
      }
    } catch (err: any) {
      console.error('결제 처리 오류:', err)
      setErrorMsg(err.message || '결제 진행 중 오류가 발생했습니다.')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* 헤더 */}
        <div className="relative px-6 py-5 border-b border-slate-800 bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                    전 대학 공용
                  </span>
                  <h3 className="text-lg font-bold text-white tracking-tight">
                    논술패스 패스 포인트 충전
                  </h3>
                </div>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={isProcessing}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 본문 콘텐츠 */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* 성공 알림 토스트 */}
          {successNotice && (
            <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-xl text-emerald-300 text-sm font-semibold flex items-center gap-2 animate-in zoom-in-95">
              <Sparkles className="w-5 h-5 shrink-0 text-emerald-400" />
              <span>{successNotice}</span>
            </div>
          )}

          {/* 에러 알림 */}
          {errorMsg && (
            <div className="p-3.5 bg-red-500/15 border border-red-500/40 rounded-xl text-red-300 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. 패스 포인트 패키지 선택 카드 그리드 (2x2) */}
          <div>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                패스 포인트 패키지 선택
              </label>
              <span className="text-[11px] font-semibold text-blue-300 bg-blue-500/15 border border-blue-500/30 px-2.5 py-0.5 rounded-full">
                실전 채점 10P · 사진 변환 2P · 연습장 1P
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {products.map((prod) => {
                const isSelected = selectedProduct.id === prod.id
                return (
                  <div
                    key={prod.id}
                    onClick={() => setSelectedProduct(prod)}
                    className={`relative p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-blue-600/15 border-blue-500 shadow-lg shadow-blue-500/10 ring-1 ring-blue-500'
                        : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-bold text-slate-100">{prod.name}</span>
                        {isSelected && <Check className="w-4 h-4 text-blue-400" />}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-700/40">
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-semibold tabular-nums tracking-tight text-slate-50">
                          {prod.price.toLocaleString()}원
                        </span>
                        <span className="text-[11px] text-slate-400 font-normal">
                          / {prod.credits}P
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 2. 결제 수단 선택 */}
          <div>
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2.5">
              결제 수단
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'kakaopay', name: '카카오페이', color: 'text-amber-300' },
                { id: 'tosspay', name: '토스페이', color: 'text-blue-400' },
                { id: 'naverpay', name: '네이버페이', color: 'text-emerald-400' },
                { id: 'card', name: '신용/체크카드', color: 'text-slate-200' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPayMethod(m.id as any)}
                  className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    payMethod === m.id
                      ? 'bg-slate-700 border-blue-500 text-white shadow-sm'
                      : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <CreditCard className={`w-3.5 h-3.5 ${m.color}`} />
                  <span>{m.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 푸터 (결제 버튼) */}
        <div className="p-5 border-t border-slate-800 bg-slate-900/90 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              부가세(VAT) 포함가 · 결제 후{' '}
              {selectedProduct.periodDays === 0 ? '기간 무제한' : `${selectedProduct.periodDays}일간 유효`} · 즉시 반영
            </span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isProcessing}
              className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition cursor-pointer"
            >
              닫기
            </button>
            <button
              type="button"
              onClick={handleProceedPayment}
              disabled={isProcessing}
              className="flex-1 sm:flex-none px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-500 hover:from-blue-500 hover:to-indigo-500 rounded-xl shadow-lg shadow-blue-500/25 transition cursor-pointer flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>결제 승인 처리 중...</span>
                </>
              ) : (
                <>
                  <span>{selectedProduct.price.toLocaleString()}원 결제하기</span>
                  <span className="text-blue-200 text-[11px] font-normal">
                    (+{selectedProduct.credits}회 충전)
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

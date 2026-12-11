import { useEffect, useRef } from 'react'
import { hrefOf } from '@/shared/hooks'
import { native } from '@/shared/lib'

/**
 * 휴대폰 앱의 뒤로 단추 — 열린 창을 닫고, 위젯 편집을 마치고, 다른 탭이면 홈으로, 홈이면 앱을 닫는다(Android 탭 앱과 같다).
 * 홈에서 지난 탭 기록을 거슬러 가지 않는다 — 그 앞에는 로그인 · 오류 화면 같은 허브 밖 기록이 있을 수 있다.
 * 창(Modal)은 열 때 기록을 쌓아 history.back() 으로 닫힌다(shared/ui/modalBehavior.ts). 웹 브라우저에서는 아무것도 하지 않는다
 */
export function useBackButton({ home, editing, stopEditing }: { home: boolean; editing: boolean; stopEditing: () => void }) {
  const onBack = useRef<() => void>(null)
  useEffect(() => {
    onBack.current = () => {
      if ((history.state as { portalModals?: string[] } | null)?.portalModals?.length) history.back()
      else if (editing) stopEditing()
      else if (!home) location.hash = hrefOf('home')
      else void native.exitApp()
    }
  })
  useEffect(() => native.onBackButton(() => onBack.current?.()), [])
}

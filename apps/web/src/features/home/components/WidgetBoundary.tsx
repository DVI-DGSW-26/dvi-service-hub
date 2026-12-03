import { Component, type ReactNode } from 'react'
import { useI18n } from '@/shared/i18n'
import { DV_BUTTON, DV_SIZE } from '@/shared/ui'

interface Props {
  /** 안내에 넣을 위젯 이름 */
  name: string
  children: ReactNode
}

/**
 * 위젯 하나가 그리다 죽어도 홈 전체가 오류 화면(app/ErrorScreen)이 되지 않게 그 칸에서 막는다.
 * 다시 시도는 이 칸만 다시 그린다 — 서버가 깨진 값을 준 것이면 고쳐질 때까지 같은 안내가 남는다
 */
export class WidgetBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <WidgetCrash name={this.props.name} onRetry={() => this.setState({ failed: false })} /> : this.props.children
  }
}

function WidgetCrash({ name, onRetry }: { name: string; onRetry: () => void }) {
  const { t, f } = useI18n()
  return (
    <div role="status" className="glass flex h-full flex-col items-center justify-center gap-2.5 overflow-hidden rounded-3xl p-4 text-center text-sm text-muted break-keep dv:rounded-xl">
      <p className="min-w-0">{f(t.widgets.crashed, { name })}</p>
      <button
        type="button"
        onClick={onRetry}
        className={`inline-flex h-7 flex-none cursor-pointer items-center rounded-full bg-subtle px-2.5 text-xs font-semibold text-fg ring-1 ring-line transition-[background-color,scale] hover:bg-raised active:scale-95 ${DV_SIZE.sm} ${DV_BUTTON.secondary}`}
      >
        {t.common.retry}
      </button>
    </div>
  )
}

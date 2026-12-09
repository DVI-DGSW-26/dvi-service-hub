import { Zap } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { Panel, Segmented } from '@/shared/ui'
import { quickLinks } from '../lib/quickLinks'
import { appUrlOf, saveChoice, savedChoice, type OpenWith } from '../lib/openApp'

// 누를 때 앱 · 웹을 묻는 바로가기(ask) — 지금은 플로우 하나다. 묻지 않는 것은 저장된 답을 보지 않아(QuickLinksPanel) 설정할 것이 없다
const FLOW = quickLinks.find((q) => q.ask)

/**
 * 설정의 '플로우 여는 곳' — 바로가기 시트(OpenWithModal)에서 '다시 묻지 않기'로 고른 답을 여기서 바꾸거나 지운다(물어보기). 같은 저장 값(KEYS.openWith)을 쓴다.
 * 이 기기에 플로우 앱 주소가 없으면(iPhone 등) 늘 웹으로 열려 고를 것이 없어 숨긴다
 */
export function OpenWithSettings({ className = '' }: { className?: string }) {
  const { t } = useI18n()
  const c = t.account.openWith
  const [how, setHow] = useState<OpenWith | 'ask'>(() => (FLOW && savedChoice(FLOW.id)) ?? 'ask')
  if (!FLOW || !appUrlOf(FLOW)) return null
  const change = (v: OpenWith | 'ask') => {
    setHow(v)
    saveChoice(FLOW.id, v === 'ask' ? undefined : v)
  }
  return (
    <Panel title={c.title} icon={Zap} className={className}>
      <span className="block text-sm font-semibold">{c.flow}</span>
      <span className="mb-2 block text-xs text-muted">{c.hint}</span>
      <Segmented
        label={c.flow}
        value={how}
        onChange={change}
        options={[
          { value: 'ask', label: c.ask },
          { value: 'app', label: c.app },
          { value: 'web', label: c.web },
        ]}
        className="w-full"
      />
    </Panel>
  )
}

// EXPO_PUBLIC_MOCK=1 — 서버 없이 화면을 띄운다. 이 앱이 부르는 두 경로(공지 · 일정)만 받는다.
// 데이터 모양은 웹 목업(apps/web/src/mocks/data.ts 의 seedNotices · todayEvents)을 따른다 — 같은 화면을 나란히 찍어 비교하려고.
// 웹 목업을 직접 가져오지 않는다(@/ 별칭 · axios 에 묶여 있다).

import { addDays, toIso, type Http, type Notice, type ScheduleDay, type ScheduleItem } from '@dvi/core'

export const MOCK = process.env.EXPO_PUBLIC_MOCK === '1'

// 인사 문구를 늘 첫 줄로 — 웹 촬영 스크립트(Math.random = 0)와 같은 문구로 찍는다
if (MOCK) Math.random = () => 0

function notices(t: string): Notice[] {
  return [
    {
      id: '21',
      title: '2026년 연말 정산 관련 안내',
      summary: '연말 정산 일정 및 제출 서류, 유의사항을 안내드립니다.',
      body: '올해 연말 정산은 12월 1일(화)부터 12월 19일(금)까지 진행합니다.\n\n1. 홈택스 간소화 자료를 PDF로 내려받아 경영관리팀 메일로 보내 주세요.\n2. 부양가족이 바뀐 분은 가족관계증명서를 함께 내 주세요.\n3. 간소화 자료에 없는 의료비 · 교육비는 영수증 원본이 필요합니다.\n\n문의: 경영관리팀 내선 210',
      date: t,
      important: true,
      url: 'https://flow.team/',
    },
    {
      id: '20',
      title: '사내 보안 점검 협조 요청',
      summary: '이번 주 PC 보안 점검이 진행됩니다. 자리를 비울 때는 화면 잠금을 해 주세요.',
      body: '점검 담당자가 자리로 찾아갑니다.\n자리를 비울 때는 Windows + L 로 화면을 잠가 주세요.',
      date: addDays(t, -3),
      important: false,
    },
    {
      id: '19',
      title: '동절기 사무실 난방 운영 시간 변경',
      summary: '이번 달부터 난방은 평일 08:00 ~ 19:00 에 운영합니다.',
      body: '주말 · 공휴일 근무가 있으면 하루 전까지 경영관리팀에 알려 주세요.',
      date: addDays(t, -9),
      important: false,
      url: 'https://flow.team/',
    },
  ]
}

const COLORS = ['#4F8EF7', '#FF5733', '#2BB673', '#9B59B6', '#F5A623', '#14B8A6']

/** 오늘 — 진행 중 · 끝남 · 남음이 고루 보이게. 정렬은 서버처럼 종일 먼저, 그다음 시작 시각 순 */
function today(t: string): ScheduleItem[] {
  const timed: [string, string, string][] = [
    ['팀 아침 스탠드업', '08:30', '08:50'],
    ['협력사 납품 일정 확인', '09:00', '09:30'],
    ['연구개발 정례회의', '10:00', '11:00'],
    ['시제품 시험 결과 검토', '11:10', '11:50'],
    ['점심 · 신규 입사자 환영', '12:00', '13:00'],
    ['신규 과제 착수 논의', '14:00', '15:00'],
    ['월간 성과 공유', '16:30', '17:30'],
    ['해외 협력사 화상 미팅', '18:00', '18:40'],
    ['야간 설비 교체 입회', '22:00', '00:00'],
  ]
  const ymd = t.replaceAll('-', '')
  const items: ScheduleItem[] = [
    ...timed.map(([title, start, end], i) => ({ id: `flow-ev-${ymd}${i}`, title, allDay: false, start, end, color: COLORS[i % COLORS.length] })),
    { id: `flow-ev-${ymd}b`, title: '', allDay: false, start: '15:10', end: '15:40' },
  ]
  items.sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''))
  return [{ id: `flow-ev-${ymd}a`, title: '창립기념일 행사 준비', allDay: true, color: '#F5A623' }, ...items]
}

const ok = <T>(data: T) => new Promise<T>((resolve) => setTimeout(() => resolve(data), 300))

export const mockHttp: Http = {
  get: <T>(url: string, config?: { params?: Record<string, unknown> }) => {
    const t = toIso(new Date())
    if (url === '/notices') return ok(notices(t) as T)
    if (url === '/schedule') {
      const days: ScheduleDay[] = []
      for (let d = String(config?.params?.from); d <= String(config?.params?.to); d = addDays(d, 1)) days.push({ date: d, items: d === t ? today(t) : [] })
      return ok(days as T)
    }
    return Promise.reject(new Error(`목업에 없는 경로: ${url}`))
  },
  post: () => Promise.reject(new Error('목업은 읽기만')),
  put: () => Promise.reject(new Error('목업은 읽기만')),
  delete: () => Promise.reject(new Error('목업은 읽기만')),
}

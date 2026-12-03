// Node 테스트(todayRows.test.ts)도 읽어 다른 모듈을 가져오지 않는다 — 상태는 부르는 쪽이 넘긴다(statusOf)

/**
 * 오늘의 일정 패널에 보일 줄 — 진행 중 일정을 맨 위에, 다음은 끝나지 않은 일정(종일 · 다음 일정)을 시간 순으로.
 * 칸이 남으면 막 끝난 일정으로 채운다. 시간 순 그대로면 종일 일정이 앞에 서서 진행 중 일정이 밑으로 밀리고, 칸이 낮으면 아예 잘렸다.
 */
export function todayRows<T>(items: T[], status: (s: T) => string, visible: number): T[] {
  const live = items.filter((s) => status(s) === 'now')
  const open = items.filter((s) => status(s) !== 'now' && status(s) !== 'done')
  const done = items.filter((s) => status(s) === 'done')
  const room = Math.max(0, visible - live.length - open.length)
  return [...live, ...open, ...done.slice(Math.max(0, done.length - room))].slice(0, visible)
}

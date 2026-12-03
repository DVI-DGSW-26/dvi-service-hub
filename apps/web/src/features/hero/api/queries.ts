// 전사 공지 데이터 훅 — const create = useCreateNotice()  →  await create.mutateAsync(input)
// API 함수 · 열쇠(queryKey) · queryOptions 는 @dvi/core 에 있다. 여기서는 웹의 http(hubApi)를 넣고 쓰기 훅을 붙인다.

import { createNoticeQueries, createNoticesApi, noticeKeys } from '@dvi/core'
import type { NoticeInput } from '@/shared/types'
import { alreadyGone, hubApi, useWrite } from '@/shared/api'

const noticesApi = createNoticesApi(hubApi)

export const noticeQueries = createNoticeQueries(noticesApi)

export const useCreateNotice = () => useWrite((input: NoticeInput) => noticesApi.create(input), noticeKeys.list)
export const useDeleteNotice = () => useWrite((id: string) => noticesApi.remove(id).catch(alreadyGone), noticeKeys.list)

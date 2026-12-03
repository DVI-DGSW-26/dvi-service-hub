export type Lang = 'ko' | 'en'

/** 수에 따라 모양이 바뀌는 문구 */
export interface Plural {
  one: string
  other: string
}

export type Vars = Record<string, string | number>

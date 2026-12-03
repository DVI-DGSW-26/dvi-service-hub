// 서비스 목록. 새 서비스는 이 배열에 항목을 추가하면 된다.
// api/switcher(Vercel Edge)도 이 파일을 읽는다 — @dvi/core 에서는 타입만 가져온다(번들에서 지워진다, eslint 가 막는다).

import type { Service } from '@dvi/core'

export type { Access, AuthMode, Category, Service, ServiceLink } from '@dvi/core'

export const services: Service[] = [
  // 회사 홈페이지는 목록에 두지 않는다 — 대외 공개 사이트라 로그인이 필요한
  // 사내 서비스 허브의 대상이 아니다 (2026-09-28 결정).
  {
    id: 'kwak-flow',
    name: '콱플로우',
    description: 'TODO: 서비스 설명을 입력하세요.',
    category: '업무',
    links: [{ label: '열기', url: 'https://dvi-frontend-nine.vercel.app/' }],
    auth: 'separate', // SSO 전환 예정 — client(quality)는 등록돼 있다
    access: { type: 'any' },
    logo: '/logos/kwak-flow.png',
    emoji: '🌊',
  },
  {
    id: 'dding-dong',
    name: '띵동',
    description: '사내 디지털 명함 · 이메일 서명 서비스',
    category: '업무',
    links: [{ label: '열기', url: 'https://ddingdong.dvi-ind.com/' }],
    auth: 'sso',
    access: { type: 'employee' },
    logo: '/logos/dding-dong.png',
    emoji: '🔔',
    switcher: { offset: 76 }, // 모바일 하단 탭바(56px) 위로
  },
  {
    id: 'taltal',
    name: '탈탈',
    description: '정부·지자체 지원사업 공고를 지역·카테고리·신청기간으로 검색',
    category: '정보',
    links: [{ label: '열기', url: 'https://dvi-taltal.vercel.app/' }],
    auth: 'sso',
    access: { type: 'employee' },
    logo: '/logos/taltal.svg',
    emoji: '🔎',
  },
  {
    id: 'honey-go',
    name: '자기Go',
    description: '자산·기자재 관리',
    category: '업무',
    links: [{ label: '열기', url: 'https://honey-go.vercel.app/' }],
    auth: 'sso',
    access: { type: 'client', client: 'jagigo', role: 'user' },
    logo: '/logos/honey-go.svg',
    emoji: '📦',
  },
  {
    id: 'haiyo',
    name: '하이요',
    description: 'HR 서비스 (구성원용 / 관리자용)',
    category: '인사',
    links: [
      { label: '구성원', url: 'https://hr.dvi-ind.com/' },
      { label: '관리자', url: 'https://hr-admin.dvi-ind.com/' },
    ],
    auth: 'sso',
    access: { type: 'client', client: 'hi-yo', role: 'user' },
    logo: '/logos/haiyo.png',
    emoji: '👋',
  },
  {
    id: 'research-note',
    name: '연구노트',
    description: '연구노트 · 업무일지 작성',
    category: '업무',
    links: [{ label: '열기', url: 'https://research-note.dvi-ind.com/' }],
    auth: 'sso', 
    access: { type: 'any' },
    logo: '/logos/research-note.png',
    emoji: '📓',
    inDevelopment: false, // 2026-10-29 결정: 개발 완료.
  },
  {
    id: 'company-events',
    name: '행사 아카이브',
    description: '사내 행사 기록 보관소',
    category: '사내문화',
    links: [{ label: '열기', url: 'https://company-events-theta.vercel.app/' }],
    auth: 'sso',
    access: { type: 'employee' },
    emoji: '🎉',
  },
  {
    id: 'expenses',
    name: '사무실 경비',
    description: '경비 · 임차관리비 · 구독 결제 관리와 연간 집계',
    category: '업무',
    links: [{ label: '열기', url: 'https://expense-management-zefa.vercel.app/' }],
    auth: 'sso',
    // client(expenses)는 등록돼 있다. 권한 역할 이름이 정해지면 client 로 좁힌다
    access: { type: 'employee' },
    inDevelopment: true,
    logo: '/logos/expenses.png',
    emoji: '🧾',
  },
  {
    id: 'mes',
    name: 'MES',
    description: '제조 실행 시스템',
    category: '업무',
    links: [{ label: '열기', url: 'https://dvision.dvi-ind.com/' }],
    auth: 'sso',
    access: { type: 'employee' },
    logo: '/logos/homepage.png',
    emoji: '🏭',
  },
  {
    id: 'debrief',
    name: 'Debrief',
    // TODO: 서비스 설명 · 접근 권한이 정해지면 고친다
    description: '디브리프',
    category: '업무',
    links: [{ label: '열기', url: 'https://api.dvi-ind.com/debrief/' }],
    auth: 'sso',
    access: { type: 'employee' },
    logo: '/logos/debrief-symbol.png',
    emoji: '📝',
  },
]

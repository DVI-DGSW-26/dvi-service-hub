// 허브 홈의 두 카드(인사 · 오늘의 일정)를 그리는 화면 하나. 위 막대 · 탭 바는 없다.
// 다크는 기기 설정을 따르고, 강조색은 기본(파랑) 고정. 디자인은 웹 클래식.
import { accountKeys, ko } from '@dvi/core'
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, useColorScheme, useWindowDimensions, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { accountQueries, login, logout, setOnSignedOut } from './api'
import { HeroCard } from './HeroCard'
import { MOCK } from './mock'
import { THEMES } from './theme'
import { TodayPanel } from './TodayPanel'
import { ThemeContext, Txt, useTheme } from './ui'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } })

export function App() {
  const theme = THEMES[useColorScheme() === 'dark' ? 'dark' : 'light']
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeContext value={theme}>
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
          <View style={{ flex: 1, backgroundColor: theme.bg }}>
            <Gate />
          </View>
        </ThemeContext>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}

/** 로그인 정보를 받을 때까지 기다리고, 없으면 로그인 화면 */
function Gate() {
  const qc = useQueryClient()
  const me = useQuery(accountQueries.me())
  useEffect(() => setOnSignedOut(() => qc.setQueryData(accountKeys.me, null)), [qc])
  if (me.isPending) return <Center><ActivityIndicator /></Center>
  if (!me.data) return <SignIn />
  return <Home name={me.data.name} />
}

/**
 * 휴대폰 홈 — 4칸 정사각 격자(웹 styles/widgets/stack.css), 좌우 12 · 간격 16. 두 카드 모두 4×3 칸.
 * 칸 = (폭 − 24 − 48) / 4, 카드 높이 = 3칸 + 간격 2개
 */
function Home({ name }: { name: string }) {
  const th = useTheme()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const cell = (width - 24 - 48) / 4
  const height = cell * 3 + 32
  const qc = useQueryClient()
  return (
    <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 12, gap: 16 }}>
      <HeroCard name={name} height={height} />
      <TodayPanel height={height} />
      {!MOCK && (
        <Pressable
          accessibilityRole="button"
          onPress={() => void logout().then(() => qc.setQueryData(accountKeys.me, null))}
          style={{ alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 12 }}
        >
          <Txt size={14} weight={600} color={th.muted}>
            {ko.layout.user.logout}
          </Txt>
        </Pressable>
      )}
    </ScrollView>
  )
}

function SignIn() {
  const th = useTheme()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const go = async () => {
    setBusy(true)
    setFailed(false)
    const me = await login().catch(() => null)
    setBusy(false)
    if (me) qc.setQueryData(accountKeys.me, me)
    else setFailed(true)
  }
  return (
    <Center>
      <Txt size={22} weight={700}>DVI 허브</Txt>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void go()}
        style={{ marginTop: 24, minHeight: 48, minWidth: 200, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: th['accent-fill'], opacity: busy ? 0.6 : 1 }}
      >
        <Txt size={16} weight={600} color="#fff">
          회사 계정으로 로그인
        </Txt>
      </Pressable>
      {failed && (
        <Txt size={14} color={th.muted} style={{ marginTop: 16 }}>
          로그인하지 못했어요. 다시 시도해 주세요.
        </Txt>
      )}
    </Center>
  )
}

const Center = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>{children}</View>

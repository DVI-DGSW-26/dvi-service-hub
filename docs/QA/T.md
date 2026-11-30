# **멀티 플랫폼 애플리케이션 아키텍처 설계 가이드**

Cross-Platform Application Architecture & Shared Codebase Strategy

문서 목적

Web, Mobile, Desktop 통합 개발 및 유지보수 체계 수립

기술 범위

React, React Native, TypeScript, Monorepo, Design System

적용 대상

멀티 플랫폼 SaaS 및 엔터프라이즈 애플리케이션

참고 모델

Spotify, Discord, Notion, Q.A.C-FLOW

## **01. 개요 및 목적**

### **1.1. 멀티 플랫폼 개발의 배경**

현대의 소프트웨어 서비스는 단일 운영체제나 디바이스에 종속되지 않고 다양한 환경에서 동일한 서비스를 제공하는 방향으로 발전하고 있다.

사용자는 사무실에서는 PC Web 또는 Desktop App으로 업무를 진행하고, 외부나 현장에서는 Mobile App을 사용한다. 사용 환경이 달라지더라도 데이터, 기능, 사용자 경험 및 서비스의 일관성이 유지되어야 한다.

그러나 플랫폼별로 독립적인 프로젝트를 구성하고 개발할 경우 다음과 같은 문제가 발생한다.

| 문제      | 세부 내용                      |
| ------- | -------------------------- |
| 코드 중복   | 동일한 비즈니스 로직을 플랫폼별로 개발      |
| 유지보수 비용 | 하나의 기능 변경 시 여러 프로젝트 수정     |
| 디자인 불일치 | 플랫폼별 UI 및 UX의 일관성 저하       |
| 기능 불일치  | Web과 Mobile의 기능 및 정책 차이 발생 |
| 배포 관리   | 플랫폼별 버전 및 호환성 관리 복잡        |
| 개발 생산성  | 동일 기능 반복 개발로 인한 리소스 낭비     |
| 기술 종속성  | 특정 프레임워크 변경 시 대규모 재개발      |

이를 해결하기 위해 멀티 플랫폼 서비스에서는 공통 코드베이스, 공유 패키지, 디자인 시스템, 플랫폼 추상화 등의 아키텍처를 활용한다.

### **1.2. 핵심 설계 목표**

본 아키텍처의 목적은 단순히 여러 플랫폼에서 동일한 코드를 실행하는 것이 아니라, **여러 플랫폼을 하나의 소프트웨어 제품으로 개발하고 관리할 수 있는 체계를 구축하는 것**이다.

**코드 중복 최소화**

동일 기능의 반복 개발 방지

**플랫폼 독립성**

핵심 로직과 실행 환경의 분리

**디자인 일관성**

통합 디자인 시스템 구축

**유지보수 효율화**

공통 변경 사항의 일괄 관리

**서비스 확장성**

새로운 플랫폼 추가에 유연하게 대응

**품질 및 안정성**

공통 정책과 검증 체계 유지

## **02. 전체 시스템 아키텍처**

### **2.1. 멀티 플랫폼 통합 구조**

권장하는 기본 구조는 Monorepo 기반의 계층형 아키텍처이다. 각 플랫폼은 독립적인 애플리케이션으로 실행되지만, 동일한 핵심 패키지를 참조한다.

UNIFIED APPLICATION ARCHITECTURE

Layer 01 — Application Layer

**Web**

React / Next.js

**Mobile**

React Native

**Desktop**

Electron / Tauri

Layer 02 — Presentation Layer

Design System

UI Components

Design Tokens

Navigation / Layout

Layer 03 — Shared Application Core

Business Logic

Domain Models

State Management

Shared Hooks

Validation

API Client

Permission Policies

Utility Functions

Layer 04 — Infrastructure & Platform Adapters

Storage

Camera

File System

Notifications

Network

Authentication

Layer 05 — Backend Services

**API Gateway / Backend API**

REST API · GraphQL · WebSocket

Database

Storage

Auth Server

### **2.2. 계층별 역할 정의**

| 계층               | 주요 역할               | 공통화 전략          |
| ---------------- | ------------------- | --------------- |
| Application      | 앱 실행, 라우팅, 환경 설정    | 플랫폼별 구현         |
| Presentation     | UI, UX, 컴포넌트, 레이아웃  | 선택적 공유          |
| Application Core | 비즈니스 로직, 상태, 데이터 처리 | 최대한 공유          |
| Infrastructure   | 카메라, 저장소, OS 기능     | 인터페이스 공유, 구현 분리 |
| Backend          | 데이터 저장, 인증, 서버 정책   | 통합 서비스          |

여기서 가장 중요한 부분은 **Shared Application Core**이다.

React에서 React Native로 변경하거나 Electron에서 Tauri로 변경하더라도 핵심 비즈니스 로직은 영향을 최소한으로 받아야 한다. 이를 위해 핵심 패키지에서는 브라우저 DOM이나 특정 운영체제 기능에 직접 의존하지 않도록 설계한다.

## **03. Monorepo 기반 프로젝트 관리**

### **3.1. Monorepo의 개념**

Monorepo(Monolithic Repository)는 여러 애플리케이션과 라이브러리를 하나의 Git Repository에서 관리하는 개발 방식이다.

기존에는 프로젝트별로 Repository를 생성하고 각각의 의존성, 코드, 배포 환경을 관리했다면, Monorepo에서는 여러 프로젝트를 하나의 개발 환경으로 통합한다.

**Multi Repository**

기존 개별 프로젝트 방식

Web Repository

UI · API · Types · Logic

Mobile Repository

UI · API · Types · Logic

Desktop Repository

UI · API · Types · Logic

공통 코드가 프로젝트마다 중복될 수 있음

**Monorepo**

통합 프로젝트 방식

Main Repository

Web App

Mobile App

Desktop App

**Shared Packages**

UI · API · Types · Logic

공통 코드를 한 곳에서 관리

Monorepo는 하나의 Repository를 사용하지만, 하나의 애플리케이션으로 배포한다는 의미는 아니다. 각 애플리케이션은 개별적으로 빌드, 테스트, 배포 및 버전 관리가 가능하다.

Expo와 Turborepo 모두 이러한 Workspace 기반 구조를 공식적으로 지원한다.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://turborepo.dev\&sz=32)

Turborepo+1



### **3.2. 권장 디렉터리 구조**

```
project-root/
│
├── apps/
│   ├── web/                  # React Web
│   ├── mobile/               # Expo + React Native
│   ├── desktop/              # Electron 또는 Tauri
│   └── storybook/            # 디자인 시스템 문서
│
├── packages/
│   ├── core/                 # 핵심 비즈니스 로직
│   ├── features/             # 기능 단위 공통 로직
│   ├── api/                  # API Client
│   ├── auth/                 # 인증 및 권한
│   ├── types/                # TypeScript 데이터 모델
│   ├── schemas/              # 데이터 검증
│   ├── store/                # 전역 상태 관리
│   ├── hooks/                # 공통 React Hooks
│   │
│   ├── design-tokens/         # 색상, 폰트, 간격
│   ├── ui-web/               # Web 전용 컴포넌트
│   ├── ui-native/            # Mobile 전용 컴포넌트
│   ├── ui-shared/            # 공통 UI 컴포넌트
│   ├── icons/                # 공통 아이콘 체계
│   │
│   ├── platform/             # 플랫폼 추상화 인터페이스
│   ├── platform-web/         # Web Adapter
│   ├── platform-native/      # Mobile Adapter
│   ├── platform-desktop/     # Desktop Adapter
│   │
│   ├── i18n/                 # 다국어 번역
│   └── utils/                # 공통 유틸리티
│
├── tooling/
│   ├── eslint/
│   └── typescript/
│
├── .github/workflows/        # CI/CD
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── turbo.json
```

위 구조는 확장된 서비스의 목표 구조이다. 초기에는 모든 패키지를 생성할 필요 없이 `core`, `api`, `types`, `design-tokens` 정도부터 시작하여 규모에 따라 분리하는 것이 효율적이다.

### **3.3. Monorepo 관리 도구 비교**

| 구분          | pnpm Workspaces | Turborepo    | Nx           |
| ----------- | --------------- | ------------ | ------------ |
| 패키지 연결      | 지원              | Workspace 활용 | Workspace 활용 |
| 의존성 관리      | 지원              | 패키지 매니저 활용   | 패키지 매니저 활용   |
| 빌드 캐싱       | 별도 구성           | 지원           | 지원           |
| 작업 실행 순서 관리 | 기본 수준           | 지원           | 지원           |
| 의존성 그래프     | 기본 수준           | 지원           | 지원           |
| 프로젝트 생성 자동화 | 제한적             | 기본 수준        | 강력           |
| 초기 설정 난이도   | 낮음              | 비교적 낮음       | 보통\~높음       |
| 적합한 규모      | 소규모             | 소\~대규모       | 중\~대규모       |

React와 React Native 중심의 신규 프로젝트라면 **pnpm Workspaces + Turborepo**를 기본 조합으로 검토할 수 있다.

pnpm은 패키지를 설치하고 연결하는 역할이며, Turborepo는 빌드, 테스트, Lint 등의 작업과 캐싱을 관리하는 역할이다. 두 도구는 서로 대체 관계가 아니다.

### **3.4. 공통 패키지 연결 방식**

`pnpm-workspace.yaml`

```
packages:
  - "apps/*"
  - "packages/*"
  - "tooling/*"
```

`packages/core/package.json`

```
{
  "name": "@repo/core",
  "version": "1.0.0",
  "private": true,
  "exports": {
    ".": "./src/index.ts"
  }
}
```

`apps/mobile/package.json`

```
{
  "name": "@repo/mobile",
  "dependencies": {
    "@repo/core": "workspace:*",
    "@repo/api": "workspace:*",
    "@repo/types": "workspace:*"
  }
}
```

이후 Web, Mobile, Desktop에서 동일한 패키지를 참조할 수 있다.

```
import { validateMeasurement } from "@repo/core";
import { api } from "@repo/api";
```

내부 패키지는 별도로 npm에 공개하지 않아도 사용할 수 있다. 사용하는 번들러에 따라 TypeScript 소스 직접 참조 또는 사전 컴파일 방식으로 구성한다.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://turborepo.dev\&sz=32)

Turborepo+1



## **04. Shared Core — 핵심 코드 공통화**

### **4.1. 공통화의 우선순위**

모든 코드를 공유하는 것을 목표로 설정하기보다는, 변경 빈도가 높고 서비스 일관성에 영향을 미치는 영역을 우선적으로 공유해야 한다.

공통화 우선순위 — 설계 권장 수준이며 실측 공유율이 아님

TypeScript Types / Schema

최우선

Business Logic

최우선

API Client

최우선

Design Tokens / i18n

높음

State Management / Hooks

높음

UI Components

선택적

Screen / Navigation

부분 공유

Native / OS 기능

구현 분리

### **4.2. Business Logic 공통화**

예를 들어 Q.A.C-FLOW에서 측정값이 허용 공차 범위에 포함되는지 판정하는 로직이 있다고 가정한다.

플랫폼별로 동일한 함수를 작성하면 이후 판정 기준이 변경될 때 모든 플랫폼의 코드를 수정해야 한다.

이를 방지하기 위해 핵심 로직을 독립적인 패키지로 분리한다.

`packages/core/src/inspection/evaluate.ts`

```
export interface Measurement {
  value: number;
  lowerLimit: number;
  upperLimit: number;
}

export type InspectionResult = "OK" | "NG";

export function evaluateMeasurement(
  measurement: Measurement
): InspectionResult {
  const { value, lowerLimit, upperLimit } = measurement;

  if (
    !Number.isFinite(value) ||
    !Number.isFinite(lowerLimit) ||
    !Number.isFinite(upperLimit) ||
    lowerLimit > upperLimit
  ) {
    throw new Error("Invalid measurement");
  }

  return value >= lowerLimit && value <= upperLimit
    ? "OK"
    : "NG";
}
```

각 플랫폼에서는 동일한 함수를 호출한다.

```
import { evaluateMeasurement } from "@repo/core";

const result = evaluateMeasurement({
  value: 10.02,
  lowerLimit: 9.95,
  upperLimit: 10.05
});
```

### **공통 검사 판정 로직 시뮬레이션**

측정값을 변경하면 모든 플랫폼에서 동일한 판정이 적용되는 예시

현재 측정값

# **10.02 mm**

Web

# **OK**

Mobile

# **OK**

Desktop

# **OK**

Shared Core에서 동일한 함수 호출 → 플랫폼별 결과 일치

실제 품질관리 시스템에서는 부동소수점 오차, 측정 단위, 소수점 정밀도, 반올림 규정까지 고려해야 한다. 위 코드는 공통화 원리를 설명하기 위한 단순화된 예시이며, 최종 검사 판정은 서버에서 재검증해야 한다.

### **4.3. 데이터 모델 및 유효성 검증**

공통 데이터 모델을 사용하면 Web에서는 허용되는 데이터가 Mobile에서는 오류가 발생하는 문제를 줄일 수 있다.

`packages/schemas/src/inspection.ts`

```
import { z } from "zod";

export const InspectionSchema = z.object({
  id: z.string(),
  equipmentId: z.string(),
  measuredValue: z.number().finite(),
  inspectorId: z.string(),
  inspectedAt: z.string().datetime(),
  result: z.enum(["OK", "NG"])
});

export type Inspection = z.infer<
  typeof InspectionSchema
>;
```

Zod의 데이터 스키마에서 TypeScript 타입을 추출하면 정적 타입 정의와 런타임 검증 규칙을 일원화할 수 있다.

**Single Source of Truth**

Inspection Schema

TypeScript Type

Runtime Validation

Form Validation

### **4.4. API Client 공통화**

플랫폼마다 개별적으로 API 요청 코드를 작성하는 대신 하나의 API Client를 사용한다.

```
// packages/api/src/inspection.ts

export function createInspectionApi(client: ApiClient) {
  return {
    getAll: () =>
      client.get("/inspections"),

    getById: (id: string) =>
      client.get(`/inspections/${id}`),

    create: (data: CreateInspectionInput) =>
      client.post("/inspections", data),

    approve: (id: string) =>
      client.post(`/inspections/${id}/approve`)
  };
}
```

위 구조를 사용하면 API 주소, 요청 형식, 오류 처리 등을 공통으로 관리할 수 있다.

인증 방식은 플랫폼에 따라 다를 수 있으므로 API Client에 인증 처리 인터페이스를 주입하는 구조가 적합하다.

### **4.5. 상태 관리 공통화**

상태 관리는 크게 두 가지 유형으로 분리한다.

| 구분     | Client State   | Server State          |
| ------ | -------------- | --------------------- |
| 의미     | 앱 내부에서 발생하는 상태 | 서버로부터 전달받은 상태         |
| 예시     | 필터, 테마, 선택 항목  | 검사 결과, 사용자 정보         |
| 권장 도구  | Zustand        | TanStack Query        |
| 데이터 갱신 | 사용자 인터랙션       | API 요청, 재조회, 실시간 이벤트  |
| 공통화    | Store 정의 및 액션  | Query Key 및 데이터 요청 로직 |

중요한 점은 상태 관리 코드를 공유한다고 해서 서로 다른 기기의 상태가 자동으로 동기화되는 것은 아니라는 것이다.

Web과 Mobile이 동일한 데이터를 표시하려면 공통 Backend, WebSocket, 데이터 재조회 및 캐시 무효화 등의 추가적인 동기화 구조가 필요하다.

## **05. Design System — 디자인 및 UI 통합 관리**

### **5.1. 디자인 시스템의 개념**

Design System은 단순히 버튼이나 입력창을 모아놓은 UI 라이브러리가 아니다. 제품 전체의 시각적 요소, 컴포넌트 규격, 사용자 인터랙션, 접근성 및 디자인 정책을 정의하는 통합 체계이다.

멀티 플랫폼 환경에서는 디자인 시스템을 다음과 같이 계층화하는 것이 적합하다.

**Design Foundation**

브랜드 아이덴티티 · 디자인 원칙 · 접근성

**Design Tokens**

# **Aa**

Color · Typography · Spacing · Radius · Shadow

**Primitives**

Button · Text · Input · Stack · Icon

**Composite Components**

Modal · Dropdown · Dialog · Select · DatePicker

**Product Components**

InspectionCard · ApprovalPanel · MeasurementForm

Web

Mobile

Desktop

### **5.2. Design Token의 통합**

Design Token은 디자인 속성을 재사용할 수 있는 이름과 값으로 정의한 것이다.

```
// packages/design-tokens/src/index.ts

export const tokens = {
  color: {
    primary: "#2563EB",
    background: "#FFFFFF",
    foreground: "#111827",
    success: "#16A34A",
    warning: "#D97706",
    danger: "#DC2626"
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32
  },

  radius: {
    sm: 4,
    md: 8,
    lg: 12,
    full: 9999
  },

  typography: {
    caption: 12,
    body: 14,
    subtitle: 16,
    title: 24
  }
} as const;
```

이러한 토큰을 각 플랫폼에서 참조하거나, Style Dictionary 같은 도구를 통해 플랫폼별 스타일 형식으로 변환할 수 있다.

## **Design Token 통합 관리 예시**

공통 디자인 속성을 변경하여 각 플랫폼의 UI에 적용

Primary Color

\#2563EB

Border Radius

14px

Light ModeDark Mode

Web / Desktop

Dashboard

Inspection

Settings

#### **Inspection Management**

INS-001

Pending

INS-002

Approved

New Inspection

Mobile App

#### **Inspection**

INS-001

Pending

INS-002

Approved

New Inspection

디자인 토큰은 공유하되 화면 레이아웃과 인터랙션은 플랫폼별로 구성할 수 있다.

### **5.3. UI 공통화 방식 비교**

React와 React Native는 동일한 React 프로그래밍 모델을 기반으로 하지만, 렌더링 대상이 다르기 때문에 모든 컴포넌트를 그대로 공유할 수는 없다.

이를 해결하는 대표적인 기술은 다음과 같다.

| 기술               | 주요 역할                  | 특징                 |
| ---------------- | ---------------------- | ------------------ |
| React Native Web | RN 컴포넌트를 웹에서 렌더링       | RN 중심의 코드 공유       |
| Tamagui          | Universal UI 및 스타일 시스템 | Web·Native 공통 컴포넌트 |
| NativeWind       | Tailwind 스타일 문법 활용     | RN 스타일 작성 간소화      |
| Unistyles        | RN 스타일 및 테마 관리         | 반응형 디자인 및 테마       |
| Gluestack UI     | 멀티 플랫폼 UI 컴포넌트         | 재사용 가능한 UI 기반      |
| shadcn/ui        | Web 컴포넌트 소스 관리         | 복잡한 웹 UI에 적합       |
| Storybook        | UI 컴포넌트 개발 및 문서화       | 디자인 시스템 관리         |
| Style Dictionary | 디자인 토큰 변환              | 플랫폼별 출력 형식 생성      |

Tamagui는 Web과 React Native에서 사용할 수 있는 공통 스타일 및 컴포넌트 체계를 제공한다.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://tamagui.dev\&sz=32)

Tamagui



반면 shadcn/ui는 기본적으로 웹 중심이다. React Native용 유사 프로젝트를 사용하더라도 기존 웹 컴포넌트가 자동으로 Native 컴포넌트로 변환되는 것은 아니다.

### **5.4. Headless Component Architecture**

UI를 공통화할 때 특히 중요한 개념 중 하나가 **Headless Architecture**이다.

Headless 방식은 컴포넌트의 화면 표현과 기능 로직을 분리하는 방식이다.

예를 들어 Modal의 열기, 닫기, 데이터 검증, 저장 등의 동작은 공통화하고 실제 Modal의 외형은 플랫폼에 맞춰 개발한다.

**useInspectionDialog()**

Headless Logic

Open · Close · Validate · Submit

Web — Dialog

검사 승인

검사 결과를 승인하시겠습니까?

취소

승인

Mobile — Bottom Sheet

**검사 승인**

검사 결과를 승인하시겠습니까?

승인

취소

동일한 기능을 유지하면서 플랫폼별 사용자 경험을 최적화

이 방식의 장점은 모바일 화면을 수정하더라도 웹의 UI에 영향을 주지 않고, 기능 로직이 변경되면 두 플랫폼에 동일하게 반영할 수 있다는 것이다.

데이터 테이블, 차트, 모달, 검색 필터, 입력 폼이 많은 기업용 SaaS에서는 특히 효과적인 방식이다.

## **06. Platform Adapter — 플랫폼별 기능 추상화**

### **6.1. 플랫폼 추상화가 필요한 이유**

Web, Mobile, Desktop은 서로 다른 실행 환경을 가지고 있기 때문에 카메라, 파일 시스템, 저장소, 알림 등의 기능은 각각 다른 API를 사용해야 한다.

| 기능        | Web               | Mobile               | Desktop               |
| --------- | ----------------- | -------------------- | --------------------- |
| 일반 로컬 저장소 | IndexedDB         | AsyncStorage         | SQLite / File         |
| 인증 정보 저장  | HttpOnly Cookie 등 | SecureStore          | OS Credential Store   |
| 카메라       | MediaDevices API  | Expo Camera          | OS / MediaDevices API |
| 파일 관리     | Browser File API  | Expo FileSystem      | Native FileSystem     |
| 알림        | Web Push          | APNs / FCM           | OS Notification       |
| 네트워크 상태   | Browser API       | NetInfo              | OS / Browser API      |
| 화면 이동     | React Router      | Expo Router          | Web Router            |
| 생체 인증     | WebAuthn          | Local Authentication | OS Authentication     |

이러한 기능을 비즈니스 로직에서 직접 호출하면 코드의 플랫폼 종속성이 증가한다.

따라서 공통 인터페이스를 정의하고 실제 구현은 플랫폼별로 분리하는 Platform Adapter 패턴을 적용한다.

### **6.2. Platform Adapter 구현 예시**

먼저 공통 저장소 인터페이스를 정의한다.

```
// packages/platform/src/storage.ts

export interface StorageAdapter {
  get(key: string): Promise<string | null>;

  set(key: string, value: string): Promise<void>;

  remove(key: string): Promise<void>;
}
```

Web에서는 해당 인터페이스를 브라우저 기능으로 구현한다.

```
// packages/platform-web/src/storage.ts

export const webStorage: StorageAdapter = {
  get: async (key) =>
    localStorage.getItem(key),

  set: async (key, value) =>
    localStorage.setItem(key, value),

  remove: async (key) =>
    localStorage.removeItem(key)
};
```

Mobile에서는 AsyncStorage 등을 사용하여 구현한다.

```
// packages/platform-native/src/storage.ts

import AsyncStorage from
  "@react-native-async-storage/async-storage";

export const nativeStorage: StorageAdapter = {
  get: (key) =>
    AsyncStorage.getItem(key),

  set: (key, value) =>
    AsyncStorage.setItem(key, value),

  remove: (key) =>
    AsyncStorage.removeItem(key)
};
```

실제 공통 로직에서는 어떤 저장소를 사용하는지 알 필요가 없다.

```
export function createPreferences(
  storage: StorageAdapter
) {
  return {
    getTheme: () => storage.get("theme"),

    setTheme: (theme: string) =>
      storage.set("theme", theme)
  };
}
```

**Shared Business Logic**

createPreferences(storage)

**StorageAdapter**

get() · set() · remove()

**Web**

localStorage

**Mobile**

AsyncStorage

**Desktop**

SQLite

위 저장소 코드는 테마, 화면 설정 등의 일반 데이터에 대한 예시이다. 인증 토큰이나 민감한 개인정보는 일반 localStorage 또는 AsyncStorage에 그대로 저장하지 않고 별도의 보안 저장소 및 인증 정책을 적용해야 한다.

### **6.3. 플랫폼별 파일 분리**

React Native 및 Expo에서는 파일 확장자를 기준으로 플랫폼별 코드를 분리할 수 있다.

```
components/
├── Button.tsx
├── Camera.web.tsx
├── Camera.native.tsx
├── Navigation.web.tsx
├── Navigation.native.tsx
├── Notification.ios.ts
└── Notification.android.ts
```

Expo 및 Metro에서는 이러한 플랫폼별 모듈 해석을 지원한다. 일반 React Web 번들러에서 같은 구조를 사용하려면 별도의 모듈 해석 설정이나 패키지 진입점 설정이 필요할 수 있다.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.expo.dev\&sz=32)

Expo documentation



이 방식을 사용하면 공통 코드 내부에 플랫폼 분기 조건이 과도하게 증가하는 것을 방지할 수 있다.

## **07. Desktop Application 통합 전략**

### **7.1. Web과 Desktop의 코드 공유**

Spotify, Discord, Notion과 같은 유형의 서비스를 개발할 때 Web과 Desktop을 완전히 별개의 프론트엔드 프로젝트로 개발할 필요는 없다.

Electron이나 Tauri를 사용하면 기존 React Web 애플리케이션을 데스크톱 애플리케이션의 화면으로 활용할 수 있다.

**React Frontend**

공통 페이지 · 컴포넌트 · 비즈니스 로직

**Web Browser**

Chrome · Edge · Safari

URL 접속

브라우저 환경

서버 배포

**Desktop Shell**

Electron / Tauri

설치형 실행 파일

OS 기능 연동

자동 업데이트

따라서 실제로 관리해야 하는 주요 화면 코드베이스를 다음 두 가지로 줄이는 것이 가능하다.

- React 기반 Web / Desktop 프론트엔드
- React Native 기반 Mobile 프론트엔드

그리고 두 코드베이스 사이에서 Shared Core와 Design System을 공유한다.

### **7.2. Electron과 Tauri 비교**

| 구분           | Electron                | Tauri                   |
| ------------ | ----------------------- | ----------------------- |
| 렌더링 엔진       | 내장 Chromium             | 운영체제 WebView            |
| 주요 개발 언어     | JavaScript / TypeScript | Rust + JavaScript       |
| 설치 파일 크기     | 상대적으로 큼                 | 상대적으로 작음                |
| 메모리 사용량      | 상대적으로 높을 수 있음           | 상대적으로 낮을 수 있음           |
| 렌더링 일관성      | 비교적 높음                  | OS별 차이 가능               |
| Native 기능 연동 | Node.js 및 IPC           | Rust Commands / Plugins |
| 생태계          | 성숙한 생태계                 | 상대적으로 새로운 생태계           |
| 기존 React 활용  | 가능                      | 가능                      |
| 적합한 환경       | 웹 기반 복합 서비스             | 경량 데스크톱 앱               |

Tauri는 운영체제의 WebView와 Rust 기반 시스템 연동 구조를 사용한다. Electron은 Chromium을 포함하기 때문에 운영체제별 렌더링 차이를 줄이는 데 유리하다.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://v2.tauri.app\&sz=32)

Tauri+1



단, Electron을 사용할 때는 `contextIsolation`, Sandbox, IPC 권한 검증 등 보안 설정이 필수적으로 고려되어야 한다.

## **08. 멀티 플랫폼 개발 방식 비교**

실제 개발에서는 크게 네 가지 아키텍처를 검토할 수 있다.

**Type A. Independent Application**

모든 플랫폼을 개별 개발

React

Swift / Kotlin

Desktop Native

**Type B. Web First**

Web을 중심으로 각 플랫폼에 패키징

React Web

Browser

Capacitor

Electron / Tauri

**Type C. Shared Core Architecture**

플랫폼별 UI와 공통 핵심 코드 분리

React Web

React Native

Desktop Shell

Shared Core + Design System

**Type D. Universal Application**

공통 UI 및 앱 코드 중심 개발

Expo + React Native Web + Universal UI

Web

iOS / Android

Desktop Shell

### **8.1. 종합 비교**

| 평가 항목        | A. 개별 개발 | B. Web First | C. Shared Core | D. Universal |
| ------------ | -------- | ------------ | -------------- | ------------ |
| 초기 개발 속도     | 낮음       | 높음           | 보통             | 높음           |
| 코드 재사용       | 낮음       | 높음           | 높음             | 매우 높음        |
| 모바일 최적화      | 매우 높음    | 제한적          | 높음             | 높음           |
| 복잡한 PC UI    | 높음       | 높음           | 높음             | 추가 검토        |
| 유지보수 효율      | 낮음       | 높음           | 높음             | 높음           |
| OS 기능 활용     | 높음       | Plugin 의존    | 높음             | 높음           |
| 프레임워크 독립성    | 보통       | 낮음           | 높음             | 낮음           |
| 기업용 SaaS 적합성 | 보통       | 높음           | 매우 높음          | 높음           |

위 평가는 기술의 절대적인 성능 순위가 아니라, 데이터 중심의 기업용 SaaS를 개발한다는 가정하에 작성한 정성적 비교이다.

## **09. 멀티 플랫폼 데이터 동기화**

### **9.1. 공통 코드와 데이터 동기화의 차이**

Spotify에서 모바일로 음악을 재생한 후 PC에서 재생 상태를 확인하거나, Notion에서 모바일로 문서를 수정한 후 웹에서 확인할 수 있는 것은 단순히 프론트엔드 코드를 공유하기 때문이 아니다.

이를 구현하기 위해서는 별도의 서버 상태 관리 및 실시간 데이터 동기화 아키텍처가 필요하다.

**Web**

Local Cache

**Mobile**

Local Cache

**Desktop**

Local Cache

**Synchronization Layer**

REST API · WebSocket · SSE · Event Processing

**Central Database**

Single Source of Truth

### **9.2. 실시간 동기화 시나리오**

Q.A.C-FLOW의 모바일 검사 결과가 PC 현황판에 즉시 반영되는 상황을 예시로 정의한다.

모바일에서 발생한 이벤트가 서버를 거쳐 PC 현황판에 반영되는 구조

WebSocket을 통해 검사 완료 이벤트를 전달하고, PC에서는 TanStack Query의 캐시를 무효화하여 최신 검사 데이터를 조회하도록 구현할 수 있다.

### **9.3. 오프라인 대응**

제조 현장에서는 네트워크 연결이 불안정할 수 있기 때문에 모바일 앱에 Offline-first 개념을 적용하는 것도 중요하다.

| 네트워크 상황   | 처리 방식                  |
| --------- | ---------------------- |
| 정상 연결     | 서버에 즉시 저장              |
| 일시적 연결 끊김 | 로컬 DB에 임시 저장           |
| 연결 복구     | 미전송 데이터 자동 전송          |
| 중복 전송     | Idempotency Key로 중복 방지 |
| 데이터 충돌    | 버전 정보 기반 충돌 감지         |
| 저장 실패     | 재시도 및 사용자 안내           |

품질관리 데이터는 일반적인 메모나 채팅 데이터와 달리 변경 이력과 정확성이 중요하다. 따라서 단순히 마지막 저장값으로 덮어쓰는 방식보다는 승인 상태, 검사 이력, 데이터 버전을 서버에서 관리하는 것이 적합하다.

## **10. CI/CD 및 버전 관리**

### **10.1. 플랫폼별 독립 배포**

Monorepo를 사용하더라도 모든 플랫폼을 동시에 배포할 필요는 없다.

**Git Commit / Pull Request**

**CI Pipeline**

Lint → Type Check → Unit Test → Build

**Dependency & Change Detection**

변경된 패키지 및 영향받는 애플리케이션 확인

**Web**

Cloud / CDN

**Mobile**

EAS / App Store

**Desktop**

Installer / Updater

Turborepo는 패키지의 의존 관계를 활용하여 빌드 작업을 구성하고, 이전 작업 결과를 캐싱하여 반복적인 빌드 비용을 줄일 수 있다.

### **10.2. 플랫폼별 버전 관리**

멀티 플랫폼 서비스에서 발생하는 중요한 문제는 사용자마다 서로 다른 앱 버전을 사용한다는 것이다.

| 플랫폼         | 버전 예시  | 배포 환경        |
| ----------- | ------ | ------------ |
| Backend API | v2.1   | Cloud Server |
| Web         | v2.1.4 | 즉시 배포 가능     |
| iOS         | v2.0.2 | App Store    |
| Android     | v2.0.5 | Google Play  |
| Desktop     | v2.1.1 | Auto Updater |

Web이 최신 버전으로 업데이트되더라도 모바일 사용자가 이전 버전을 계속 사용할 수 있다.

따라서 다음과 같은 관리 체계가 필요하다.

| 관리 항목                  | 적용 목적             |
| ---------------------- | ----------------- |
| API Versioning         | 이전 버전의 앱 지원       |
| Backward Compatibility | 기존 API 및 데이터 호환   |
| Feature Flag           | 플랫폼별 기능 활성화 제어    |
| Minimum App Version    | 지원 가능한 최소 앱 버전 관리 |
| Force Update           | 필수 보안 및 호환성 업데이트  |
| Rollback               | 오류 발생 시 이전 버전 복구  |
| Staged Rollout         | 일부 사용자부터 순차 배포    |

Expo의 EAS Update를 활용하면 호환되는 JavaScript 및 리소스 변경사항을 OTA 방식으로 배포할 수 있다. 다만 Native 코드가 변경되면 새로운 앱 빌드가 필요하며, Runtime Version과 앱스토어 정책을 준수해야 한다.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.expo.dev\&sz=32)

Expo documentation+1



### **10.3. 기능 변경 시 영향 범위**

| 변경 사항              | Web | Mobile | Desktop |
| ------------------ | --- | ------ | ------- |
| 검사 판정 공통 로직        | O   | O      | O       |
| 브랜드 색상 변경          | O   | O      | O       |
| API 응답 모델 변경       | O   | O      | O       |
| 웹 데이터 테이블 변경       | O   | —      | O       |
| 모바일 카메라 기능 변경      | —   | O      | —       |
| Desktop 시스템 트레이 변경 | —   | —      | O       |

이러한 영향 범위를 패키지 의존성 및 테스트 결과를 바탕으로 판단하여 필요한 애플리케이션만 배포한다.

## **11. 테스트 및 품질 관리**

공통 코드를 사용한다고 해서 모든 플랫폼의 테스트를 하나로 통합할 수 있는 것은 아니다.

공통 로직에 대한 테스트는 공유할 수 있지만, UI와 운영체제 환경에 대한 테스트는 별도로 수행해야 한다.

| 테스트 유형            | 권장 도구                 | 적용 대상         |
| ----------------- | --------------------- | ------------- |
| Unit Test         | Vitest / Jest         | 공통 비즈니스 로직    |
| Schema Test       | Vitest / Jest         | 데이터 검증        |
| API Contract Test | OpenAPI / Pact        | API 호환성       |
| Component Test    | Testing Library       | UI 컴포넌트       |
| Visual Test       | Storybook / Chromatic | 디자인 시스템       |
| Web E2E           | Playwright            | Web 서비스       |
| Mobile E2E        | Maestro / Detox       | iOS / Android |
| Desktop E2E       | Playwright 등          | Desktop 앱     |
| Error Monitoring  | Sentry                | 전체 플랫폼        |

특히 Shared Core의 코드가 변경되는 경우 해당 패키지를 참조하는 모든 애플리케이션에 대해 영향을 검증해야 한다.

공통화는 수정 비용을 줄여주지만, 잘못된 코드가 여러 플랫폼으로 동시에 전파될 수 있다는 위험도 존재하기 때문이다.

## **12. Q.A.C-FLOW 적용 아키텍처 제안**

### **12.1. 서비스 특성 분석**

Q.A.C-FLOW는 일반적인 콘텐츠 서비스와 달리 플랫폼별 사용 목적이 명확하게 구분되는 산업용 품질관리 플랫폼이다.

모바일은 현장 작업을 중심으로 하고, Web과 Desktop은 데이터 분석 및 관리 업무를 중심으로 한다.

Q.A.C-FLOW

#### **측정값 등록**

# **10.02**

OCR Capture

측정값 (mm)

## **10.02**

OK

검사 결과 등록

**Mobile — 현장 작업 중심**

촬영, 측정, 등록, 검사, 설비 이상 보고

Q.A.C-FLOW

Quality Dashboard

Inspection

### **128**

Pass Rate

### **98.4%**

INS-001

10.02

OK

INS-002

9.98

OK

INS-003

10.01

OK

**Web / Desktop — 관리 업무 중심**

SPC, 데이터 분석, 계획, 승인, 성적서 관리

서비스 특성을 바탕으로 구성한 개념 UI이며 실제 Q.A.C-FLOW 화면은 아님

### **12.2. 기능별 공통화 범위**

| 기능         | 공통 로직  | Web | Mobile | Desktop |
| ---------- | ------ | --- | ------ | ------- |
| 로그인 및 권한   | O      | O   | O      | O       |
| 검사 계획 및 배정 | O      | O   | 선택     | O       |
| 작업자 자주검사   | O      | 선택  | O      | 선택      |
| QC 순회검사    | O      | 선택  | O      | 선택      |
| 카메라 촬영     | 인터페이스  | 선택  | O      | 선택      |
| OCR 데이터 검증 | O      | O   | O      | O       |
| OK / NG 판정 | O      | O   | O      | O       |
| 검사 승인      | O      | O   | O      | O       |
| SPC 분석     | O      | O   | 요약     | O       |
| PDF 성적서 생성 | 서버 중심  | O   | 조회     | O       |
| 실시간 현황판    | O      | O   | 요약     | O       |
| 설비 이상 신고   | O      | O   | O      | O       |
| 알림         | 인터페이스  | O   | O      | O       |
| 오프라인 검사    | 동기화 정책 | 선택  | O      | 선택      |

### **12.3. 최종 권장 기술 스택**

01 — Project Infrastructure

pnpm

Workspace 및 패키지 관리

Turborepo

빌드 및 작업 관리

TypeScript

공통 언어 및 타입 시스템

02 — Application Framework

React + Vite

Web SaaS 및 관리자 화면

Expo + React Native

현장용 Mobile App

Electron / Tauri

Desktop 애플리케이션

03 — Shared Application Core

Zustand

클라이언트 상태 관리

TanStack Query

서버 데이터 및 캐시 관리

Zod

공통 Schema 및 데이터 검증

OpenAPI

API 계약 및 타입 생성

04 — Design System

Design Tokens

공통 디자인 속성

shadcn/ui

Web UI 컴포넌트

Tamagui / Native UI

Mobile 및 선택적 공유 UI

Lucide

공통 아이콘 시스템

Storybook

컴포넌트 문서화

05 — DevOps & Quality

GitHub Actions

CI/CD 자동화

Expo EAS

Mobile 빌드 및 배포

Sentry

오류 및 성능 모니터링

Vitest / Playwright / Maestro

공통 및 플랫폼별 테스트

React + Vite를 제안한 이유는 Q.A.C-FLOW와 같은 로그인 기반 업무용 SaaS에서 SEO나 서버 렌더링보다 복잡한 클라이언트 인터랙션이 중요할 가능성이 높고, 정적 프론트엔드 빌드를 Desktop에서 재활용하기도 비교적 수월하기 때문이다.

물론 현재 Next.js를 사용하고 있다면 반드시 Vite로 변경할 필요는 없다.

## **13. 단계별 도입 로드맵**

기존에 Web과 Mobile 프로젝트가 이미 개발되어 있다면 전체 시스템을 한 번에 재구축하는 것보다 점진적으로 공통화하는 전략이 적합하다.

01

**Phase 01. 기존 프로젝트 분석**

Architecture Audit

Web 및 Mobile의 기술 스택, 중복 코드, API 구조, 라이브러리 의존성을 파악한다.

산출물: 공통화 대상 목록, 의존성 분석표

02

**Phase 02. Monorepo 전환**

Project Consolidation

기존 프로젝트를 Workspace로 통합하고 빌드 및 개발 환경을 정리한다.

산출물: 통합 Repository, 공통 개발 환경

03

**Phase 03. Shared Core 구축**

Business Logic Consolidation

Types, API, Schema, 검사 판정 로직, 상태 관리 등을 공통 패키지로 추출한다.

산출물: Shared Core Package 및 단위 테스트

04

**Phase 04. Design System 구축**

UI Standardization

색상, 타이포그래피, 아이콘, 버튼, 입력 폼, 모달 등의 공통 규격을 정의한다.

산출물: Design Tokens, UI Library, Storybook

05

**Phase 05. Desktop 확장**

Cross-Platform Expansion

기존 Web 프론트엔드를 Electron 또는 Tauri 기반 Desktop App으로 확장한다.

산출물: 설치형 애플리케이션, OS Adapter

06

**Phase 06. 통합 운영 체계 구축**

Unified DevOps

플랫폼별 테스트, 배포, 버전 관리, 모니터링 및 실시간 동기화 체계를 구축한다.

산출물: CI/CD Pipeline, 운영 관리 정책

## **14. 개발팀 아키텍처 적용 원칙**

프로젝트를 실제로 통합하여 운영할 경우 다음 원칙을 개발 가이드라인으로 정의하는 것이 좋다.

| No. | 설계 원칙                                |
| --- | ------------------------------------ |
| 01  | 비즈니스 로직은 특정 플랫폼의 UI에 종속되지 않는다.       |
| 02  | 공통 기능을 플랫폼별로 복제하지 않는다.               |
| 03  | 데이터 타입과 API 계약은 단일 출처에서 관리한다.        |
| 04  | 디자인 변경은 가능한 한 Design Token을 통해 관리한다. |
| 05  | OS 기능은 Platform Adapter를 통해 접근한다.    |
| 06  | 공통 패키지에서 개별 애플리케이션을 참조하지 않는다.        |
| 07  | 플랫폼별 UI는 각 사용 환경에 최적화한다.             |
| 08  | 최종 데이터 검증 및 권한 처리는 서버를 기준으로 한다.      |
| 09  | 각 애플리케이션은 독립적인 배포가 가능해야 한다.          |
| 10  | 공통화로 인해 불필요한 복잡성이 증가하지 않도록 한다.       |

특히 6번 원칙이 중요하다.

```
허용되는 의존 관계

apps/web       → packages/core
apps/mobile    → packages/core
apps/desktop   → packages/core

packages/api   → packages/types
packages/ui    → packages/design-tokens
```

```
지양해야 하는 의존 관계

packages/core  → apps/web
packages/core  → apps/mobile

apps/mobile    → apps/web
apps/web       → apps/mobile
```

패키지 간 의존 방향을 명확하게 정의해야 향후 프로젝트 규모가 증가하더라도 관리 가능한 구조를 유지할 수 있다.

## **15. 관련 기술 키워드 및 공식 레퍼런스**

추가로 기술을 조사하거나 개발팀과 논의할 경우 다음 키워드를 중심으로 접근하면 된다.

| 기술 키워드                       | 의미                       |
| ---------------------------- | ------------------------ |
| Monorepo Architecture        | 여러 프로젝트의 통합 관리           |
| Universal React              | Web 및 Native 공통 React 개발 |
| Write Once, Run Anywhere     | 동일한 코드의 여러 환경 실행         |
| Learn Once, Write Anywhere   | 공통 개발 모델 기반 플랫폼별 구현      |
| Shared Core Architecture     | 핵심 로직 공통화                |
| Headless Architecture        | 기능과 화면 표현 분리             |
| Platform Abstraction         | 플랫폼별 환경 추상화              |
| Hexagonal Architecture       | 핵심 로직과 외부 구현 분리          |
| Design Token                 | 디자인 속성의 데이터화             |
| Cross-Platform Design System | 멀티 플랫폼 디자인 관리            |
| Offline-first Architecture   | 오프라인 환경 중심 설계            |
| Single Source of Truth       | 데이터 및 정책의 단일 기준 관리       |
| API Contract-first           | API 계약 중심 개발             |

### **공식 기술 문서**

[image](https://www.google.com/s2/favicons?domain=https://turborepo.dev\&sz=32)

**Turborepo**

Monorepo 및 공통 패키지 관리

[image](https://www.google.com/s2/favicons?domain=https://docs.expo.dev\&sz=32)

**Expo**

React Native Monorepo 공식 가이드

[image](https://www.google.com/s2/favicons?domain=https://necolas.github.io\&sz=32)

**React Native Web**

React Native 컴포넌트의 웹 렌더링

[image](https://www.google.com/s2/favicons?domain=https://tamagui.dev\&sz=32)

**Tamagui**

Universal UI 및 공통 스타일 시스템

[image](https://www.google.com/s2/favicons?domain=https://styledictionary.com\&sz=32)

**Style Dictionary**

디자인 토큰 및 플랫폼별 변환

[image](https://www.google.com/s2/favicons?domain=https://www.electronjs.org\&sz=32)

**Electron**

웹 기반 데스크톱 애플리케이션

[image](https://www.google.com/s2/favicons?domain=https://v2.tauri.app\&sz=32)

**Tauri**

경량 데스크톱 애플리케이션 프레임워크

[image](https://www.google.com/s2/favicons?domain=https://storybook.js.org\&sz=32)

**Storybook**

UI 컴포넌트 및 디자인 시스템 문서화

[image](https://www.google.com/s2/favicons?domain=https://tanstack.com\&sz=32)

**TanStack Query**

서버 상태 관리 및 데이터 캐싱

[image](https://www.google.com/s2/favicons?domain=https://lucide.dev\&sz=32)

**Lucide**

Web 및 React Native 공통 아이콘 체계

## **16. 결론 및 최종 제안**

Q.A.C-FLOW에 적용할 최종 아키텍처를 간소화하면 다음과 같다.

# **One Product, Multiple Platforms.**

하나의 제품, 하나의 핵심 코드, 다양한 실행 환경

**Web**

React

**Desktop**

Electron / Tauri

**Mobile**

React Native

### **Unified Design System**

Tokens · Icons · Components · UX Guidelines

## **Shared Application Core**

Business Logic

Domain Models

API Client

Authentication

Validation

State Management

Inspection Workflow

Platform Contracts

**Unified Backend**

API · OCR · SPC · Real-time Sync · Database

**Monorepo + pnpm + Turborepo**

통합 개발 환경 및 플랫폼별 독립 배포

최종적으로 모든 플랫폼의 UI를 100% 동일한 코드로 개발하는 것보다 다음과 같은 구조가 Q.A.C-FLOW의 장기적인 서비스 운영에 적합할 것으로 판단된다.

**Web과 Desktop은 화면 코드까지 공유하고, Mobile은 독립적으로 최적화하되 핵심 로직과 디자인 시스템을 공유하는 방식이다.**

이렇게 하면 향후 새로운 검사 기능이 추가되거나, 검사 정책이 변경되거나, 전체 서비스의 디자인이 개편되더라도 플랫폼별로 처음부터 반복 개발할 필요가 줄어든다.

다만 본 문서는 Q.A.C-FLOW의 기능적 특성을 기반으로 작성한 아키텍처 제안서이며, 현재 실제 소스 코드와 프로젝트 의존성을 분석한 결과는 아니다. Spotify, Discord, Notion의 비공개 내부 아키텍처를 그대로 재현한 것도 아니다. 실제 도입 전에는 기존 라이브러리 호환성, 개발팀 규모, 배포 환경 및 공통화 비용에 대한 검토가 필요하다.
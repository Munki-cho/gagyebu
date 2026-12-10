# 🏠 우리집 가계부 (안드로이드 앱 + 아이폰 홈 화면 앱)

두 사람이 같이 쓰는 가계부예요. 기록은 **Firebase(구글 무료 서버)**에 저장돼서 두 폰이 실시간으로 동기화돼요.

- **안드로이드**: APK 파일로 설치
- **아이폰**: 사파리에서 열고 "홈 화면에 추가" (앱처럼 아이콘이 생겨요)

> 처음 한 번만 설정하면 돼요. 30~40분 정도 걸려요.

---

## 전체 순서

| 단계 | 할 일 | 어디서 |
|---|---|---|
| 1 | Firebase 프로젝트 만들기 | console.firebase.google.com |
| 2 | 로그인(이메일/비밀번호) 켜기 | Firebase |
| 3 | 데이터베이스(Firestore) 만들기 | Firebase |
| 4 | 웹 앱 등록 → 설정값을 `src/firebase-config.js`에 붙여넣기 | Firebase + 메모장 |
| 5 | 보안 규칙에 두 사람 이메일 넣기 | Firebase |
| 6 | 깃허브 가입 → 저장소 만들기 → 파일 올리기 | github.com |
| 7 | 깃허브 설정 2개 켜기 (Pages, 권한) | github.com |
| 8 | 자동 빌드 확인 → APK 받아서 설치 | 깃허브 → 안드로이드 폰 |
| 9 | 아이폰에 홈 화면 앱 추가 | 아이폰 사파리 |
| 10 | 둘 다 가입하고 "기본 항목 넣기" | 앱 |

---

## 1. Firebase 프로젝트 만들기

1. PC에서 **https://console.firebase.google.com** 접속 → 구글 계정으로 로그인
2. **프로젝트 만들기** → 이름: `gagyebu` (아무거나)
3. "Google 애널리틱스"는 **끄기** → 프로젝트 만들기

## 2. 로그인 기능 켜기

1. 왼쪽 메뉴 **빌드 → Authentication** → **시작하기**
2. **이메일/비밀번호** 선택 → 첫 번째 스위치 **사용 설정** → 저장

## 3. 데이터베이스 만들기

1. 왼쪽 메뉴 **빌드 → Firestore Database** → **데이터베이스 만들기**
2. 위치: **asia-northeast3 (서울)**
3. **프로덕션 모드**로 시작 → 만들기

## 4. 웹 앱 등록하고 설정값 붙여넣기

1. 왼쪽 위 **⚙️ → 프로젝트 설정**
2. 아래 "내 앱"에서 **`</>` (웹)** 아이콘 클릭
3. 앱 닉네임: `gagyebu` → **앱 등록** (Hosting 체크는 하지 않기)
4. 화면에 나오는 `const firebaseConfig = { ... }` 안의 값들을 복사
5. 이 폴더의 **`src/firebase-config.js`** 를 메모장으로 열고, `"여기에-..."` 부분을 복사한 값으로 바꿔서 저장

```js
export const firebaseConfig = {
  apiKey: "AIza....",
  authDomain: "gagyebu-xxxx.firebaseapp.com",
  projectId: "gagyebu-xxxx",
  storageBucket: "gagyebu-xxxx.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcd..."
};
```

> 이 값은 비밀번호가 아니에요. 공개돼도 괜찮고, 실제 보안은 5단계 규칙이 지켜줘요.

## 5. 보안 규칙 (두 사람만 보게)

1. **Firestore Database → 규칙** 탭
2. 이 폴더의 **`firestore.rules`** 내용을 전부 복사해서 붙여넣기
3. `내이메일@gmail.com`, `여자친구이메일@gmail.com` 을 **두 사람이 가입할 이메일**로 바꾸기
4. **게시**

## 6. 깃허브에 올리기

1. **https://github.com** → **Sign up** (무료 가입)
2. 오른쪽 위 **+ → New repository**
   - Repository name: `gagyebu`
   - **Public** 선택 (무료 계정은 Public이어야 아이폰용 웹 주소가 생겨요. 기록 데이터는 Firebase에 있어서 공개되지 않아요)
   - **Create repository**
3. 만들어진 화면에서 **uploading an existing file** 클릭
4. 이 폴더 안의 **모든 파일과 폴더**를 끌어다 놓기 → **Commit changes**

> ⚠️ `.github` 폴더는 숨김 폴더라 안 올라가는 경우가 있어요. 올린 뒤 저장소에 `.github` 폴더가 안 보이면:
> **Add file → Create new file** → 이름 칸에 `.github/workflows/build.yml` 입력 → 이 폴더의 같은 파일 내용을 붙여넣기 → **Commit changes**

## 7. 깃허브 설정 2개

1. 저장소 **Settings → Pages** → Source: **GitHub Actions** 선택
2. 저장소 **Settings → Actions → General** → 맨 아래 "Workflow permissions": **Read and write permissions** → Save

## 8. APK 받아서 설치 (안드로이드)

1. 저장소 위쪽 **Actions** 탭 → "앱 빌드" 가 돌고 있어요 (5~10분)
   - 안 돌고 있으면: 왼쪽 "앱 빌드 (APK + 아이폰용 웹)" → **Run workflow**
2. 초록색 ✅ 가 되면 저장소 첫 화면 오른쪽 **Releases** → 최신 버전 → **gagyebu.apk**
3. **안드로이드 폰**에서 이 페이지를 열고 gagyebu.apk 다운로드 → 설치
   - "출처를 알 수 없는 앱" 경고가 나오면 → **설정 → 이 출처 허용** → 설치
   - Play 프로텍트 경고가 나오면 → **무시하고 설치**

## 9. 아이폰에 설치

1. 아이폰 **사파리**에서 `https://깃허브아이디.github.io/gagyebu/` 열기
   (주소는 깃허브 Settings → Pages 맨 위에도 나와요)
2. 아래 **공유 버튼(□↑) → 홈 화면에 추가**

## 10. 처음 시작

1. 각자 앱에서 이메일/비밀번호 입력 → **처음이에요 (가입하기)**
2. 한 사람만 **⚙️ 설정 → "기본 항목 넣기"** 누르기 (고정비 10개 + 결혼 항목 7개)
3. 설정에서 마통 잔액과 기준일, 결혼 항목 금액 채우기

---

## 앱을 수정하고 싶을 때

1. Claude에게 "이거 바꿔줘" 라고 요청 → 바뀐 파일을 받기
2. 깃허브 저장소에서 같은 위치에 **Add file → Upload files** 로 덮어쓰기 → Commit
3. 자동으로 새 APK가 만들어져요 (Releases에 새 버전)
4. **안드로이드**: 새 APK 받아서 설치하면 **덮어쓰기** 돼요 (기록은 서버에 있어서 그대로)
5. **아이폰**: 앱을 껐다 켜면 새 화면이 반영돼요

## 문제가 생기면

| 증상 | 확인할 것 |
|---|---|
| "불러오기 실패 – 권한 확인" | 5단계 규칙의 이메일이 가입한 이메일과 똑같은지 |
| "인터넷 연결을 확인하세요" | 4단계 설정값을 제대로 붙여넣었는지 |
| Actions가 빨간색 ❌ | 7단계 설정 2개, `.github/workflows/build.yml` 위치 |
| 아이폰 주소가 404 | 7단계 Pages 설정 후 빌드를 한 번 더 실행 |

## 폴더 구성 (참고)

```
www/            화면 (index.html, 아이콘, 오프라인 저장)
src/app.js      앱 기능 (기록, 고정비, 결혼, 목표, 로그인, 동기화)
src/firebase-config.js   ← 4단계에서 수정
firestore.rules          ← 5단계에서 Firebase에 붙여넣기
android-assets/ 앱 아이콘, 서명키 (덮어쓰기 설치용)
.github/workflows/build.yml   깃허브 자동 빌드
```

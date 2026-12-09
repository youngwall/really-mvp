# 정말로 MVP

수능·모의고사 문제를 풀고 정답뿐 아니라 확신도, 소요 시간, 책갈피를 함께 기록하는 1280×800 태블릿 가로형 MVP입니다.

## 실행

### 빠른 로컬 실행 (SQLite)

```powershell
.\run.ps1
```

브라우저에서 `http://127.0.0.1:5000`을 엽니다. 회원가입하거나 테스트 계정을 직접 만들 수 있습니다.

### MySQL로 실행

MySQL 8에서 데이터베이스와 사용자를 준비한 뒤 `.env.example`을 `.env`로 복사하고 접속 정보를 수정합니다.

```sql
CREATE DATABASE really CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'really'@'localhost' IDENTIFIED BY 'really';
GRANT ALL PRIVILEGES ON really.* TO 'really'@'localhost';
```

```powershell
Copy-Item .env.example .env
.\run.ps1
```

Docker가 설치된 환경에서는 `docker compose up -d`로 MySQL을 띄울 수 있습니다. `DATABASE_URL`이 없으면 즉시 확인할 수 있도록 SQLite를 사용하지만, 모델과 API는 MySQL 연결을 그대로 지원합니다.

## 구현 범위

- 회원가입과 로그인
- 홈, 목표 날짜와 D-day
- 5문항 미니 문제풀이, 답·확신도·책갈피·문항별 시간 기록
- 지난 결과와 `정답이지만 주의` 필터
- 저장 문제와 저장 피드백
- 전체 해석과 행동 피드백
- WebGazer 5점 보정과 문항별 시선 영역(지문·선택지·기타) 비율·시간·누락률 저장
- 우측 하단 소형 카메라 미리보기, 탭 숨김 시 일시정지·복귀 시 재개, 홈 이동 시 카메라 종료

시선 추적은 브라우저 안에서 처리하며 카메라 영상, 얼굴 이미지, 원시 좌표는 서버에 저장하지 않습니다. 조명·안경·자세에 따라 정확도가 달라질 수 있어 결과에서는 보조 지표로 사용합니다. 45문항 전체 콘텐츠는 후속 범위입니다.

저장소의 5개 영어 문항은 MVP 시연을 위해 새로 작성한 예시 콘텐츠이며, 실제 수능·모의고사 기출문항이 아닙니다.

WebGazer 3.5.3은 프로젝트에 로컬로 포함되어 있으며 GPLv3 라이선스 원문은 `static/vendor/WEBGAZER_LICENSE.md`에서 확인할 수 있습니다.

## 라이선스

WebGazer.js의 GPLv3 조건에 맞춰 이 저장소는 GPL-3.0으로 배포합니다. 자세한 내용은 `LICENSE`와 `THIRD_PARTY_NOTICES.md`를 확인하세요.

MediaPipe Face Mesh 런타임은 Apache-2.0으로 배포되며 라이선스 원문은 `static/vendor/mediapipe/LICENSE`에 포함되어 있습니다.

## 공개 및 운영 전 확인

- 개인정보와 카메라 처리 방식: `PRIVACY.md`
- 운영 보안 주의사항: `SECURITY.md`
- 저장소 공개 전 최종 확인: `PUBLIC_RELEASE_CHECKLIST.md`

이 프로젝트는 교육용 MVP입니다. 실제 학생 데이터를 수집하기 전에 개인정보 처리방침, 보관·삭제 절차, HTTPS와 운영용 비밀키를 설정하고 필요한 연구윤리 검토를 진행해야 합니다.


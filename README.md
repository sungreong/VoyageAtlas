![VoyageAtlas — 지구본 위에서 여행 여권을 펼친 아기 북극여우](docs/voyageatlas-cover.png)

[English](README.en.md) · [설치와 문제 해결](docs/SETUP.ko.md) · [예제 여행](sample_trip.csv) · [재생 데모](docs/voyageatlas-simulation-2026-06-15T13-02-31-657Z.gif)

# VoyageAtlas

**여행을 기록하고 3D 지구본에서 다시 떠나 보세요.** 도시를 잇는 경로를 따라 비행하고, 도착지마다 사진과 메모를 남기고, 여행 여권에 찍힌 도장으로 그날의 기록을 다시 열 수 있습니다.

## 내 컴퓨터에서 시작하기

Docker와 Docker Compose를 실행한 뒤 터미널에서 아래 명령을 입력하세요. 저장소가 이미 있다면 프로젝트 폴더에서 마지막 명령만 실행하면 됩니다.

```sh
git clone https://github.com/sungreong/VoyageAtlas.git
cd VoyageAtlas
docker compose up -d --build
```

[VoyageAtlas 열기](http://localhost:3333) · [API 문서](http://localhost:8888/docs) · [MinIO 콘솔](http://localhost:9991)

> **개인 사진을 올리기 전에**
>
> 기본 설정은 로컬 개발용입니다. MinIO에 접속할 수 있는 사람이 파일 URL을 알면 로그인 없이 사진을 볼 수 있습니다. 외부에 공개하기 전에 저장소 접근 정책과 기본 계정 설정을 변경하세요.

### 서울에서 도쿄를 지나 파리까지

1. **도구 → 내보내기 / 가져오기**에서 저장소의 [sample_trip.csv](sample_trip.csv)를 선택해 가져옵니다. 여행 한 개에 서울 → 도쿄, 도쿄 → 파리 두 구간이 생깁니다.
2. 지구본 하단의 **재생**을 누릅니다. **측면 추적**으로 이동하는 모습을 옆에서 보거나 **구간 전체 보기**로 두 도시 사이의 거리를 가늠해 보세요.
3. **도구 → 여권 · 통계 → 여행 여권**을 엽니다. 도착지인 도쿄와 파리에 도장이 찍힙니다. 도장을 누르면 해당 구간의 기록과 지구본으로 이동할 수 있습니다.

직접 기록하려면 **여행 추가**에서 출발 도시와 날짜를 입력하고 경유지마다 이동수단을 선택하세요. 출발·도착 시각도 기록하면 **도구 → 낮과 밤 → 여행 시각**에서 이동 중 빛의 변화를 볼 수 있습니다.

![서울에서 도쿄로 이동하는 구간을 일출 무렵 스타십 모드로 재생한 화면](docs/screenshots/sunrise-playback.jpg)

## 여행 여권과 도장 도감

도시 도장과 국가 도장을 따로 모읍니다. 도쿄에 다녀오면 도시에는 도쿄타워가, 일본에는 후지산이 찍힙니다. 같은 도시에 다시 갔다면 도장을 누르고 방문 차수를 골라 그날의 이동 경로를 확인하세요.

![방문한 곳은 도착일로, 아직 가지 않은 곳은 미리보기로 표시한 도장 도감](docs/screenshots/passport-catalog.jpg)

- **도장 도감**에서 260개 국가·지역의 도장을 이름, 코드, 문양으로 검색하고 눌러서 확대할 수 있습니다. 미리보기와 미래 일정은 방문 집계에서 제외됩니다.
- **여행 여권**에서 연도를 고르면 이동 거리, 가장 긴 구간, 베스트 순간을 모아 볼 수 있습니다. 성취 배지는 전체 여행 기록을 기준으로 합니다.
- 도착 좌표로 국가·지역을 자동 판별합니다. 실제 방문지와 다르면 **여행 기록 → 경로 → 경유지 메모**에서 직접 지정하세요.

## 사진과 기록 정리하기

| 하고 싶은 일 | 어디에서 할 수 있나요? |
| --- | --- |
| 사진·영상 모아 보기 | **여행 기록 → 사진**에서 장소별로 보고, 뷰어에서 별을 눌러 베스트 순간에 저장합니다. |
| 빠진 기록 채우기 | **경로 → 기록 없음**으로 구간을 찾고 메모, 날씨, 기온을 남깁니다. |
| 함께한 사람과 경비 정리 | **요약**에서 태그와 동행인을 수정하고 교통·숙박·식비·기타 지출을 원화로 기록합니다. |
| 지난 여행 찾기 | **여행 기록**에서 도시, 날짜, 태그, 동행인이나 메모를 검색합니다. |
| 재생 영상 저장 | 지구본에서 원하는 구간을 필터링한 뒤 시뮬레이션 내보내기에서 지구본 또는 항공 시점을 선택합니다. |

CSV에는 이동 경로와 구간 메모가 들어갑니다. 사진과 영상 원본까지 보관하려면 SQLite 파일 `backend/voyage.db`와 MinIO의 `minio_data` 볼륨을 함께 백업하세요. 앱을 종료할 때는 `docker compose down`을 사용합니다.

## 개발자 안내

React와 Vite로 만든 화면에서 [TravelGlobe](frontend/src/components/TravelGlobe.jsx)가 react-globe.gl과 Three.js로 여정을 그립니다. FastAPI와 SQLModel이 여행 정보를 SQLite에 저장하고, 미디어 파일은 MinIO가 관리합니다.

- [설치 가이드와 실행 스크립트](docs/SETUP.ko.md) · [Docker Compose 설정](docker-compose.yml)
- [어댑터 확장 가이드](docs/ADAPTERS.ko.md) · [지구본 이동 계산](frontend/src/utils/flightPhysics.js) · [여권 집계](frontend/src/utils/passport.js)
- [프런트엔드 테스트](frontend/tests) · [백엔드 테스트](backend/tests) · [UX 검증 기록](docs/UX-CHECKLIST.ko.md)

[Apache License 2.0](LICENSE)

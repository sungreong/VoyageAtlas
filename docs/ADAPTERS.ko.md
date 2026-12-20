# VoyageAtlas 확장 지점

## 여행 등록과 지구본

`frontend/src/main.jsx`에서 어댑터를 조합하고 `App`에 주입한다.
기본 HTTP 구현은 `frontend/src/api/voyageAdapters.js`에 있다.
여행 생성과 사진 첨부 순서는 `frontend/src/api/voyageService.js`가 관리한다.

예를 들어 장소 검색만 교체하려면 다음처럼 연결한다.

```js
const adapters = createHttpAdapters(apiClient)
const voyage = createVoyageService({ ...adapters, places: customPlaces })
```

| 메서드 | 비동기 반환값과 제약 |
| --- | --- |
| `places.search(q, signal)` | 숫자 좌표 `lat`, `lng`를 포함하는 장소. 취소 신호를 전달한다. |
| `places.reverse(lat, lng, signal)` | 좌표와 `name`을 포함하는 장소. 즐겨찾기에는 도시·지역·국가 정보도 쓰인다. |
| `journeys.listEvents()` | 지구본용 TravelEvent 배열. 기존 이벤트 필드 이름을 유지한다. |
| `journeys.listTrips()` | 각 여행에 events 배열이 포함된 목록 |
| `journeys.create(draft)` | 입력한 경유지 순서에 맞는 이벤트 ID 배열 |
| `media.upload(eventId, files)` | 파일 업로드 완료 시 resolve, 실패 시 reject |

등록 초안에는 `title`, `origin`, `departure`, `stops`가 들어간다.
출발지와 경유지는 `name`, `lat`, `lng`를 갖고 경유지에는 `arrival`과 `transport`를 지정한다. 이동수단이 없으면 plane을 사용한다.
날짜는 ISO 문자열이다. HTTP 요청 변환은 어댑터에서 수행한다.
저장 성공 후 첨부 실패 시 여행을 재생성하지 않는다. 실패 구간 번호는 1부터 시작한다.
조회 실패는 `null`, 정상적인 빈 목록은 `[]`로 구분한다.

## 관리 화면과 데이터 이동

`frontend/src/api/managementAdapters.js`에서 다음 구현을 교체할 수 있다.

- `management`는 여행·구간 수정과 삭제, 준비물 관리를 담당한다.
- `favorites`는 즐겨찾기 조회, 등록, 수정, 삭제를 담당한다.
- `transfer`는 목록 요약, 선택한 여행 내보내기, 파일 가져오기를 담당한다.
- `media.upload`는 등록된 미디어 배열을 반환하고 `media.remove`는 미디어 ID로 삭제한다.

내보내기는 JSON, Excel, CSV를 지원한다. 가져오기는 JSON과 UTF-8 CSV를 지원한다.
CSV는 `GET /api/events/export/enhanced?format=csv`와 `POST /api/data/csv`를 사용한다.
필수 열은 `start_datetime,from_name,to_name,from_lat,from_lng,to_lat,to_lng`이다.
`trip_ref`는 한 파일 안에서만 유효한 그룹 식별자다. 없으면 `trip_title`이나 파일명으로 묶는다.
기본 동작은 새 여행 추가다. 같은 파일을 다시 올리면 여행이 중복될 수 있다.
잘못된 행이 있으면 파일 전체를 저장하지 않는다. CSV는 이동 구간 기준이며 미디어와 준비물은 내보내지 않는다.

## 미디어 저장소

`backend/utils/media_storage.py`의 `MediaStorage`를 구현하고
`backend/api/events.py`의 `get_media_storage()`에서 연결한다.
초기화는 `initialize()`, 파일 업로드는 `save(event_id, filename, stream)`,
개별 삭제는 `delete(url, event_id)`를 사용한다.
기본 구현은 UUID와 파일명을 함께 사용해 중복 파일명을 구분한다.
공개 주소는 `MEDIA_PUBLIC_URL`과 `MINIO_BUCKET`으로 구성한다.
다른 서버의 URL과 다른 구간의 키는 삭제하지 않는다.

## 백엔드 장소 공급자

`backend/utils/location_provider.py`의 `LocationProvider`를 구현하고 `default_provider`에 연결한다.
테스트에서는 호출별로 `provider=`를 지정할 수 있다.
`search`는 위도·경도 튜플 또는 None을, `reverse`는 Address를 반환한다.
지도에서는 조회 실패 시 가장 가까운 도시를 안내할 수 있다. 사진의 도시는 새 여행 구간을 만들 수 있으므로 추정 지역을 넣지 않는다.

## 이동수단

`frontend/src/config/transports.js`에 키, 별칭, 선택지, 표시 문구, 경로 색상 그룹을 등록한다.
`frontend/src/assets/travelerIcons.js`에 같은 키의 아이콘을 넣는다.
기본 `plane`은 기록된 이동수단을 따른다. `aircraft`는 비행기로 고정한다. `starship`은 SpaceX와 rocket 등의 별칭을 인식한다. 재생 중 이동수단 변경은 원본 기록에 저장되지 않는다.

- `utils/routeMotion.js`에서 궤적과 시점을 계산한다. 시간 정보는 `timing.departure_at`, `timing.arrival_at`에 UTC 오프셋을 포함한 ISO 시각으로 제공한다.
- `utils/globeVehicleObjects.js`에서 화면 크기와 시점에 맞게 표시한다. 비행기는 `utils/airliner.js`의 여객기 모델을 위쪽과 측면 시점에서 공유한다. `utils/vehicleModels.js`에서 이 모델과 선박의 측면 모델을 선택한다. 스타십은 모든 시점에서 `assets/starship-spacex.svg`를 쓴다.
- `utils/starshipEngines.js`에 계기판과 녹화용 엔진 배열, 점화 계산, 추진 효과의 공통 출력 곡선을 둔다. 방향은 북쪽 0°, 동쪽 90°다. 엔진 출력과 속도, 고도, 연료는 시각화를 위한 모의 값이다.

등록과 수정 화면의 공용 선택기는 `TransportPicker.jsx`에 있다.
간편 등록은 구간별로 plane, train, car, ship을 저장한다. ground도 API에서 허용한다.
왕복 복귀 구간은 기본적으로 마지막 구간과 같은 이동수단을 쓰며 직접 바꿀 수 있다.
선택지를 추가할 때는 `ItineraryLeg.transport`의 허용값도 확인한다.

## 검증

저장소 루트에서 프런트엔드 테스트를 실행한다.
백엔드 테스트는 requirements.txt 의존성이 있는 환경에서 실행한다.

```powershell
node --test frontend/tests/voyage.test.js
Set-Location backend
python -m unittest discover -s tests
```

### 측면 카메라와 하늘

`TRANSPORTS`의 `side` 설정에서 `height`는 순항 높이, `distance`는 시점 거리다. 둘 다 지구 반지름을 기준으로 표현한 시각화용 값이다. `desktop`과 `mobile`은 CSS 픽셀 단위의 기체 크기다. `space`를 켜면 우주 배경이 유지되고 지평선 쪽으로 대기층이 얇아진다.

`routeMotion.js`의 `horizonTrack`과 `sideView`는 측면 경로와 지평선을 계산한다. `useFlightSky.js`는 `useGlobeDaylight.js`의 태양 방향을 공유한다. 측면 화면의 태양은 일출과 일몰을 읽기 쉽도록 좌우에 배치한 연출이며 카메라 기준의 실제 방위각을 표시하지 않는다.

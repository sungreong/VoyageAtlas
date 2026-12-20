![VoyageAtlas — an arctic fox holding an open travel passport on a miniature globe](docs/voyageatlas-cover.png)

[한국어](README.md) · [Setup and troubleshooting](docs/SETUP.en.md) · [Sample trip](sample_trip.csv) · [Playback demo](docs/voyageatlas-simulation-2026-06-15T13-02-31-657Z.gif)

# VoyageAtlas

**Keep a travel journal and replay your journeys on a 3D globe.** Follow a flight between cities, add photos and notes at each stop, and open a passport stamp to revisit the day you arrived.

## Run locally

Start Docker with Docker Compose installed, then run the commands below. If you already have a checkout, run just the last command from the project root.

```sh
git clone https://github.com/sungreong/VoyageAtlas.git
cd VoyageAtlas
docker compose up -d --build
```

[Open VoyageAtlas](http://localhost:3333) · [API docs](http://localhost:8888/docs) · [MinIO console](http://localhost:9991)

> **Before uploading personal photos**
>
> The default configuration is for local development. Anyone who can reach MinIO and knows a file URL can view that file without signing in. Change the bucket access policy and default credentials before exposing the app to a network.

### Try Seoul → Tokyo → Paris

The interface uses Korean labels. Look for the text in parentheses as you follow along.

1. Open **Tools (도구) → Export / Import (내보내기 / 가져오기)** and import [sample_trip.csv](sample_trip.csv) from the repository. It creates one trip with two legs.
2. Press **Play (재생)** below the globe. Use **Side tracking (측면 추적)** to follow the vehicle or **Full leg (구간 전체 보기)** to see both cities.
3. Open **Tools → Passport & stats (여권 · 통계) → Travel passport (여행 여권)**. Tokyo and Paris each earn a stamp because they are arrival cities. Select a stamp to open the trip or locate the stop on the globe.

To log your own trip, choose **Add trip (여행 추가)**, enter the starting city and dates, and select a transport mode for each leg. If you know your departure and arrival times, enter them and choose **Tools → Day and night (낮과 밤) → Trip time (여행 시각)** to replay the changing light.

![Starship side view at sunrise on a sample flight from Seoul to Tokyo](docs/screenshots/sunrise-playback.jpg)

## Import from Excel or an AI assistant

Open **Tools → Export / Import → Import (가져오기)**. With an empty travel log, you can also use the import button on the home screen.

- **Excel and files (엑셀·파일)** offers a workbook template. Enter one leg per row on the `Routes` sheet or paste cells with the header row. Supply coordinates for places missing from the built-in city list.
- **Write with AI (AI로 작성)** creates a prompt from your notes. Remove contact details and booking references first. Copy the prompt into your preferred assistant, then paste its JSON response back into VoyageAtlas. If validation fails, copy the correction prompt into the same conversation.
- **Review before saving** to check dates, coordinates, and travel modes. Trips matching a title and all its legs are skipped by default. Resolve row errors before saving new trips.

Each import supports up to 5 MB and 2,000 legs. Use `.xlsx` files and replace formulas with values. The importer skips packing lists and other sheets.

## Travel passport and stamp catalog

Collect separate city and country stamps. A visit to Tokyo gives you Tokyo Tower for the city and Mount Fuji for Japan. On a return visit, select the stamp and choose a visit date to see that particular journey.

![Stamp catalog showing dates for places visited and previews for other destinations](docs/screenshots/passport-catalog.jpg)

- **Stamp catalog (도장 도감)** lets you search 260 country and region codes by name, code, or motif. Select a stamp to enlarge it. Previews and future trips do not count as visits.
- **Travel passport (여행 여권)** lets you choose a year to see distance traveled, the longest leg, and favorite moments. Achievement badges cover your entire travel history.
- The app identifies each destination's country or region from its coordinates. To correct a match, open the stop note under **Travel log (여행 기록) → Route (경로)**.

## Organize your trip

| Goal | Where to go |
| --- | --- |
| Browse photos and videos | Open **Photos (사진)**, filter by place, and select the star in the viewer to save a favorite. |
| Fill gaps in your journal | Select **Route → No records (기록 없음)** and add a note, weather, or temperature. |
| Track companions and costs | Open **Summary (요약)** to edit tags and companions and record transport, lodging, meals, and other spending in Korean won. |
| Find a past trip | Search **Travel log** by city, date, tag, companion, or note. |
| Save a replay | Filter the route on the globe and choose a globe or aerial view in the simulation export panel. |

CSV exports include routes and leg notes. To keep your original photos and videos, back up both the SQLite file at `backend/voyage.db` and the MinIO volume `minio_data`. Use `docker compose down` to stop the app.

## Developer guide

The React and Vite frontend renders routes with react-globe.gl and Three.js in [TravelGlobe](frontend/src/components/TravelGlobe.jsx). FastAPI and SQLModel store trip data in SQLite. MinIO stores media files.

- [Setup and launch scripts](docs/SETUP.en.md) · [Docker Compose configuration](docker-compose.yml)
- [Adapter guide in Korean](docs/ADAPTERS.ko.md) · [Flight physics](frontend/src/utils/flightPhysics.js) · [Passport calculations](frontend/src/utils/passport.js)
- [Frontend tests](frontend/tests) · [Backend tests](backend/tests) · [UX checks in Korean](docs/UX-CHECKLIST.ko.md)

[Apache License 2.0](LICENSE)

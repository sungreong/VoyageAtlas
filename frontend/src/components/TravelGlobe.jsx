import { arrivalLabel, legMotion, legPosition, smoothRange } from '../utils/legMotion';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { horizonTrack, frameRoute, sideView, routeHeight, routeSampler, starshipReadout } from '../utils/routeMotion';
import { starshipThrust } from '../utils/starshipEngines';
import StarshipTelemetry from './StarshipTelemetry';
import { SEGMENT_DURATION_MS } from '../utils';
import { TRANSPORTS, normalizeTransport } from '../config/transports';
import Globe from 'react-globe.gl';
import * as THREE from 'three';
import './TravelGlobe.css';
import {
  DEFAULT_GLOBE_VISUAL,
  getGlobeTheme,
  getMarkerStyle,
  getRouteStyle
} from '../config/globeThemes';
import { useFlightSky } from '../hooks/useFlightSky';
import { createVehicleObject } from '../utils/globeVehicleObjects';
import { createGlobeMarkerObject, updateGlobeMarkerObject } from '../utils/globeMarkerObjects';
import { buildVisitedDestinationIndex, getWorldHighlightMarkers } from '../utils/worldHighlightLayer';
import { buildVisitedCityClusters } from '../utils/globeCityClusters';
import { useGlobeContextPick } from '../hooks/useGlobeContextPick';
import {
  createScreenHudSprite,
  disposeScreenHudSprite,
  drawRouteHud,
  drawStarshipHud,
  positionScreenHudSprite
} from '../utils/simulationCanvasHud';
import {
  getGreatCircleDistance,
  calculateCameraAltitude
} from '../utils/flightPhysics';
import { useGlobeDaylight } from '../hooks/useGlobeDaylight';
import { formatRouteDate } from '../utils/globeDateTime';

const OVERVIEW_LABEL_LIMIT = 48;
const SIMULATION_FRAME_INTERVAL_MS = 1000 / 30;


const getRouteColors = (theme, transport, active, ghostOpacity, secondaryScale = 0.58) => {
  const tone = theme.routes?.[TRANSPORTS[transport].tone] || theme.routes?.plane;
  if (!tone) return active ? ['#9ecfc6', '#ffe2a8'] : [`rgba(158, 207, 198, ${ghostOpacity})`, `rgba(220, 236, 184, ${ghostOpacity * secondaryScale})`];
  if (active) return tone.active;
  return [
    `rgba(${tone.inactive[0]}, ${ghostOpacity})`,
    `rgba(${tone.inactive[1]}, ${ghostOpacity * secondaryScale})`
  ];
};

const hexToRgba = (hex, alpha) => {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return `rgba(158, 207, 198, ${alpha})`;
  const value = parseInt(clean, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

const getAerialCameraAltitude = (distance, progress = 0.5, landingProgress = 0) => {
  const cruiseAltitude = distance < 350
    ? 0.42
    : distance < 1200
      ? 0.52
      : distance < 3000
        ? 0.68
        : 0.86;
  const landingAltitude = distance < 350
    ? 0.32
    : distance < 1200
      ? 0.38
      : distance < 3000
        ? 0.5
        : 0.64;
  const terminalLift = progress < 0.12 || progress > 0.88 ? 0.08 : 0;
  return cruiseAltitude + terminalLift + (landingAltitude - cruiseAltitude) * landingProgress;
};

const clamp01 = (value) => Math.max(0, Math.min(1, value));

const applyRouteStyle = (visual, active, routeStyle) => ({
  ...visual,
  dashLength: active
    ? routeStyle.activeDashLength
    : visual.dashLength * routeStyle.inactiveDashLengthScale,
  dashGap: active
    ? routeStyle.activeDashGap
    : visual.dashGap * routeStyle.inactiveDashGapScale,
  dashTime: visual.dashTime * routeStyle.dashTimeScale,
  altitude: visual.altitude * routeStyle.altitudeScale,
  stroke: Math.max(0.16, visual.stroke * (active ? routeStyle.activeStrokeScale : routeStyle.inactiveStrokeScale))
});

const getTransportVisual = (event, active, focusMode, fallbackMode = 'plane', visualConfig = DEFAULT_GLOBE_VISUAL) => {
  const transport = normalizeTransport(event, fallbackMode);
  const theme = getGlobeTheme(visualConfig.themeId);
  const routeStyle = getRouteStyle(visualConfig.routeStyleId);
  const ghostOpacity = focusMode ? 0.16 : 0.24;
  const base = {
    transport,
    arcColor: getRouteColors(theme, transport, active, ghostOpacity),
    dashLength: active ? 0.42 : 0.22,
    dashGap: active ? 0.16 : 0.34,
    dashTime: active ? 1050 : 5400,
    altitude: active ? 0.25 : 0.08,
    stroke: active ? 1.2 : 0.35,
    ringColor: active ? theme.activeMarker : hexToRgba(theme.marker, 0.42),
    ringMaxRadius: active ? 3.2 : 1.2,
    ringSpeed: active ? 4 : 1.8,
    ringPeriod: active ? 900 : 2400
  };

  if (TRANSPORTS[transport].tone === 'ship') {
    return applyRouteStyle({
      ...base,
      arcColor: getRouteColors(theme, transport, active, ghostOpacity, 0.72),
      dashLength: active ? 0.24 : 0.16,
      dashGap: active ? 0.32 : 0.42,
      dashTime: active ? 2600 : 7200,
      altitude: active ? 0.09 : 0.035,
      stroke: active ? 1.05 : 0.32,
      ringColor: active ? theme.activeMarker : hexToRgba(theme.marker, 0.36),
      ringMaxRadius: active ? 3.8 : 1.6,
      ringSpeed: active ? 2.1 : 1.1,
      ringPeriod: active ? 1500 : 3000
    }, active, routeStyle);
  }

  if (TRANSPORTS[transport].tone === 'starship') {
    return applyRouteStyle({
      ...base,
      arcColor: getRouteColors(theme, transport, active, ghostOpacity, 0.62),
      dashLength: active ? 0.34 : 0.18,
      dashGap: active ? 0.18 : 0.36,
      dashTime: active ? 820 : 5200,
      altitude: active ? 0.32 : 0.11,
      stroke: active ? 1.18 : 0.34,
      ringColor: active ? theme.activeMarker : hexToRgba(theme.marker, 0.36),
      ringMaxRadius: active ? 3.5 : 1.4,
      ringSpeed: active ? 4.4 : 1.8,
      ringPeriod: active ? 820 : 2400
    }, active, routeStyle);
  }

  if (TRANSPORTS[transport].tone === 'ground') {
    return applyRouteStyle({
      ...base,
      arcColor: getRouteColors(theme, transport, active, ghostOpacity, 0.52),
      dashLength: active ? 0.2 : 0.12,
      dashGap: active ? 0.24 : 0.38,
      dashTime: active ? 1900 : 6200,
      altitude: active ? 0.055 : 0.026,
      stroke: active ? 0.95 : 0.3,
      ringColor: active ? theme.activeMarker : hexToRgba(theme.marker, 0.34),
      ringMaxRadius: active ? 2.4 : 1,
      ringSpeed: active ? 2.5 : 1.3,
      ringPeriod: active ? 1300 : 2800
    }, active, routeStyle);
  }

  return applyRouteStyle(base, active, routeStyle);
};

const EMPTY_ROUTES = [];
const TravelGlobe = forwardRef(({ viewRequest, onSegmentEnd, resting, welcome, events, currentEventIndex, isPlaying, onGlobeClick, onGlobeContextPick, onMarkerClick, onWorldHighlightClick, speed, vehicleMode, freeCameraMode, forcedCamera, globeVisual, recordingActive, recordingViewMode }, ref) => {
  const globeEl = useRef();
  const segmentEnd = useRef(onSegmentEnd);
  const playhead = useRef({ key: null, elapsed: 0 });
  useEffect(() => { segmentEnd.current = onSegmentEnd; }, [onSegmentEnd]);
  const travelerTextureCacheRef = useRef(new Map());
  const recordingHudRef = useRef({ frame: null, routeSprite: null, routeKey: null, starshipSprite: null });
  const recordingHudDataRef = useRef(null);

  const [dimensions, setDimensions] = useState({
    width: window.innerWidth,
    height: window.innerHeight
  });
  const visualConfig = useMemo(() => ({
    ...DEFAULT_GLOBE_VISUAL,
    ...(globeVisual || {})
  }), [globeVisual]);
  const globeTheme = useMemo(() => getGlobeTheme(visualConfig.themeId), [visualConfig.themeId]);
  const markerStyle = useMemo(() => getMarkerStyle(visualConfig.markerStyleId), [visualConfig.markerStyleId]);
  const markerVisualKey = `${visualConfig.themeId}:${visualConfig.markerStyleId}`;

  useImperativeHandle(ref, () => ({
    getRecordingCanvas: () => {
      const renderer = globeEl.current?.renderer?.();
      return renderer?.domElement || document.querySelector('.app-container canvas');
    }
  }), []);

  const globeOffset = useMemo(() => {
    if (!welcome) return [0, 0];
    if (dimensions.width >= 900) return [dimensions.width * 0.15, 0];
    return [0, -dimensions.height * 0.105];
  }, [dimensions, welcome]);

  useEffect(() => {
    if (!resting) return;
    const globe = globeEl.current;
    globe?.pauseAnimation();
    return () => globe?.resumeAnimation();
  }, [resting]);

  useGlobeContextPick(globeEl, dimensions, onGlobeContextPick);

  useEffect(() => {
    const handleResize = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (forcedCamera && globeEl.current) {
       globeEl.current.pointOfView({
          lat: forcedCamera.lat,
          lng: forcedCamera.lng,
          altitude: forcedCamera.altitude || 1.5
       }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : (forcedCamera.duration ?? 1000));
    }
  }, [forcedCamera]);

  const [flight, setFlight] = useState(null);

  const appliedRequest = useRef(null);
  const manualView = useRef(false);
  const currentEvent = events[currentEventIndex];
  const routeKey = currentEvent ? `${currentEvent.id ?? currentEventIndex}:${recordingActive}` : null;
  const paused = !isPlaying && !forcedCamera && flight?.routeKey === routeKey && flight?.elapsed < 1;
  const isFlightFocusMode = (isPlaying || paused) && Boolean(currentEvent);

  const cityClusters = useMemo(() => {
    return buildVisitedCityClusters(events);
  }, [events]);

  // Keep the complete playback list, drawing coincident routes just once.
  const routes = useMemo(() => {
    const groups = new Map();
    events.forEach((event, index) => {
      const coords = [event.from_lat, event.from_lng, event.to_lat, event.to_lng].map(Number);
      if (!coords.every(Number.isFinite)) return;
      const key = coords.join(',') + ':' + normalizeTransport(event, vehicleMode);
      if (!groups.has(key)) groups.set(key, { coords, event, indices: new Set() });
      groups.get(key).indices.add(index);
    });
    return [...groups.values()];
  }, [events, vehicleMode]);

  const arcsData = useMemo(() => routes.map(({ coords, event, indices }) => {
    const active = indices.has(currentEventIndex);
    const visual = getTransportVisual(event, active, isFlightFocusMode, vehicleMode, visualConfig);
    const [startLat, startLng, endLat, endLng] = coords;
    const kilometers = getGreatCircleDistance(...coords);
    visual.altitude = routeHeight(visual.transport, kilometers, visual.altitude);
    visual.stroke *= Math.max(.04, Math.min(1, kilometers / 1800));
    if (active) {
      visual.dashGap = 0;
      visual.dashLength = 1;
      visual.dashTime = 0;
      visual.stroke = Math.min(visual.stroke, Math.max(.018, Math.min(.42, kilometers / 3800)));
    }
    return { startLat, startLng, endLat, endLng, active, visual, title: event.title,
      transport: visual.transport, focusMode: isFlightFocusMode, color: visual.arcColor };
  }), [routes, currentEventIndex, isFlightFocusMode, vehicleMode, visualConfig]);

  const focusRouteCities = useMemo(() => {
    if (!currentEvent) return [];

    return [
      {
        name: currentEvent.from_name,
        lat: Number(currentEvent.from_lat),
        lng: Number(currentEvent.from_lng),
        routeRole: 'origin'
      },
      {
        name: currentEvent.to_name,
        lat: Number(currentEvent.to_lat),
        lng: Number(currentEvent.to_lng),
        routeRole: 'destination'
      }
    ].filter(c =>
      c.name &&
      Number.isFinite(c.lat) &&
      Number.isFinite(c.lng)
    );
  }, [currentEvent]);

  const labelCityMarkers = useMemo(() => {
    if (!isFlightFocusMode && !['side', 'route', 'near'].includes(viewRequest?.type)) {
      const priorityNames = new Set([
        currentEvent?.from_name,
        currentEvent?.to_name
      ].filter(Boolean));

      const priorityCities = cityClusters.filter(city => priorityNames.has(city.name));
      const remainingCities = cityClusters
        .filter(city => !priorityNames.has(city.name))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

      const markers = [];
      const positions = new Set();
      for (const city of [...priorityCities, ...remainingCities]) {
        const key = `${city.lat},${city.lng}`;
        if (positions.has(key)) continue;
        positions.add(key);
        markers.push(city);
        if (markers.length === OVERVIEW_LABEL_LIMIT) break;
      }
      return markers;
    }

    return focusRouteCities.map(routeCity => {
      const cluster = cityClusters.find(c => c.name === routeCity.name);
      return {
        ...routeCity,
        count: cluster?.count ?? 1,
        events: cluster?.events ?? []
      };
    });
  }, [cityClusters, currentEvent?.from_name, currentEvent?.to_name, focusRouteCities, isFlightFocusMode, viewRequest]);

  const labelsData = useMemo(() => {
    return labelCityMarkers
      .filter(c => Number.isFinite(Number(c.lat)) && Number.isFinite(Number(c.lng)))
      .map(c => {
        const active = currentEvent?.to_name === c.name;
        return {
          ...c,
          lat: Number(c.lat),
          lng: Number(c.lng),
          active,
          focusMode: isFlightFocusMode || ['route', 'near', 'side'].includes(viewRequest?.type),
          sideView: viewRequest?.type === 'side',
          visualKey: markerVisualKey + ':' + viewRequest?.type,
          label: isFlightFocusMode ? c.name : `${c.name}${c.count > 1 ? ` x${c.count}` : ''}`
        };
      });
  }, [labelCityMarkers, currentEvent, isFlightFocusMode, markerVisualKey, viewRequest]);

  const visitedDestinationIndex = useMemo(() => buildVisitedDestinationIndex(events), [events]);

  const worldHighlightMarkers = useMemo(() => {
    if (isFlightFocusMode || ['route', 'side', 'near'].includes(viewRequest?.type)) return [];
    return getWorldHighlightMarkers({
      isFlightFocusMode,
      markerStyle,
      visualConfig,
      visitedDestinationIndex
    });
  }, [isFlightFocusMode, markerStyle, viewRequest, visitedDestinationIndex, visualConfig]);

  const activeRoute = useMemo(() => arcsData.find(route => route.active), [arcsData]);
  const distance = useMemo(() => currentEvent ? getGreatCircleDistance(
    +currentEvent.from_lat, +currentEvent.from_lng, +currentEvent.to_lat, +currentEvent.to_lng
  ) : 0, [currentEvent]);
  const profile = viewRequest?.type === 'side' && !forcedCamera && distance > .1
    ? TRANSPORTS[activeRoute?.transport]?.side : null;
  const sample = useMemo(() => {
    if (!activeRoute || !currentEvent) return null;
    return profile ? horizonTrack(currentEvent, distance, profile) : routeSampler(currentEvent, activeRoute.visual.altitude);
  }, [activeRoute, currentEvent, profile, distance]);

  const airplanePos = useMemo(() => flight?.routeKey === routeKey && sample
    ? { ...legPosition(sample, flight.progress), ...flight } : null, [flight, routeKey, sample]);
  const focusRoute = useCallback(() => {
    const globe = globeEl.current;
    if (!globe) return null;
    return frameRoute(currentEvent, dimensions.width, dimensions.height,
      globe.camera().fov, activeRoute?.visual.altitude);
  }, [currentEvent, activeRoute, dimensions]);

  useEffect(() => {
    const globe = globeEl.current;
    if (!globe || !viewRequest || viewRequest === appliedRequest.current) return;
    appliedRequest.current = viewRequest;
    const { type } = viewRequest;
    manualView.current = type !== 'route';
    const view = globe.pointOfView();
    const fit = focusRoute();
    const center = airplanePos ?? fit ?? view;
    const min = Math.max(.024, (airplanePos?.altitude || 0) + .024);
    const world = Math.max(2.35, 2.65 * dimensions.height / dimensions.width);
    const presets = {
      route: fit,
      near: { lat: center.lat, lng: center.lng, altitude: min + Math.min(.22, (fit?.altitude || 1) * .26) },
      world: { altitude: Math.min(world, 7) },
      in: { altitude: Math.max(min, view.altitude * .62) },
      out: { altitude: Math.min(9, view.altitude * 1.62) }
    };
    if (presets[type]) globe.pointOfView(presets[type], window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320);
  }, [airplanePos, dimensions, focusRoute, viewRequest]);

  useEffect(() => {
    if (viewRequest?.type === 'side' || forcedCamera || (freeCameraMode && manualView.current) || (isFlightFocusMode && !freeCameraMode)) return;
    const view = focusRoute();
    if (!view) return;
    const id = setTimeout(() => {
      globeEl.current?.pointOfView(view, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450);
    }, 80);
    return () => clearTimeout(id);
  }, [focusRoute, forcedCamera, freeCameraMode, isFlightFocusMode, viewRequest]);

  const pullback = activeRoute?.transport === 'starship' && airplanePos && airplanePos.routeKey === routeKey
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? .08 * starshipThrust(airplanePos.progress) : 0;
  const side = useMemo(() => {
    if (viewRequest?.type !== 'side' || forcedCamera || !sample || !globeEl.current) return null;
    const point = airplanePos?.routeKey === routeKey ? airplanePos : { ...sample(isPlaying ? 0 : .5), progress: isPlaying ? 0 : .5 };
    const previous = events[currentEventIndex - 1];
    const connected = previous && +previous.to_lat === +currentEvent.from_lat
      && +previous.to_lng === +currentEvent.from_lng;
    const blend = connected && point.elapsed < .16 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 1 - smoothRange(point.elapsed, 0, .16) : 0;
    return sideView(currentEvent, point, dimensions.height, globeEl.current.camera().fov, pullback, previous, blend, profile);
  }, [viewRequest, currentEvent, dimensions, airplanePos, sample, forcedCamera, routeKey, pullback, events, currentEventIndex, isPlaying, profile]);

  const telemetry = airplanePos && airplanePos.routeKey === routeKey && activeRoute?.transport === 'starship'
    ? starshipReadout(airplanePos, distance) : null;

  const recordingHudData = useMemo(() => {
    if (!recordingActive || !isFlightFocusMode || !currentEvent) return null;

    const fromLat = Number(currentEvent.from_lat);
    const fromLng = Number(currentEvent.from_lng);
    const toLat = Number(currentEvent.to_lat);
    const toLng = Number(currentEvent.to_lng);
    if (![fromLat, fromLng, toLat, toLng].every(Number.isFinite)) return null;

    const transport = normalizeTransport(currentEvent, vehicleMode);
    const transportLabel = TRANSPORTS[transport].marker;
    const dateLabel = formatRouteDate(currentEvent.start_datetime || currentEvent.date);
    const route = {
      fromName: currentEvent.from_name,
      toName: currentEvent.to_name,
      transportLabel,
      dateLabel,
      key: [currentEvent.id ?? currentEventIndex, currentEvent.from_name, currentEvent.to_name, dateLabel, transportLabel].join(':')
    };

    return { route, starship: telemetry };
  }, [currentEvent, currentEventIndex, isFlightFocusMode, recordingActive, telemetry, vehicleMode]);

  useEffect(() => {
    recordingHudDataRef.current = recordingHudData;
  }, [recordingHudData]);

  const toGlobeVector = useCallback((lat, lng, altitude = 0, globeRadius = 100) => {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (90 - lng) * (Math.PI / 180);
    const radius = globeRadius * (1 + altitude);
    const phiSin = Math.sin(phi);

    return new THREE.Vector3(
      radius * phiSin * Math.cos(theta),
      radius * Math.cos(phi),
      radius * phiSin * Math.sin(theta)
    );
  }, []);

  const createGlobeSprite = useCallback((item, globeRadius) => {
    return createGlobeMarkerObject(item, globeRadius, toGlobeVector, globeTheme, markerStyle);
  }, [globeTheme, markerStyle, toGlobeVector]);

  const updateGlobeSprite = useCallback((obj, item, globeRadius) => {
    if (!obj || !item) return;

    updateGlobeMarkerObject(obj, item, globeRadius, toGlobeVector, globeTheme, markerStyle);
  }, [globeTheme, markerStyle, toGlobeVector]);

  const customLayerData = useMemo(() => [...worldHighlightMarkers, ...labelsData],
    [worldHighlightMarkers, labelsData]);

  const ringsData = useMemo(() => {
    const visible = isFlightFocusMode
      ? cityClusters.filter(c => c.name === currentEvent.from_name || c.name === currentEvent.to_name)
      : cityClusters;
    const cityRings = visible.map(c => {
      const active = currentEvent?.to_name === c.name;
      const currentLegVisual = getTransportVisual(currentEvent, active, isFlightFocusMode, vehicleMode, visualConfig);

      return {
        lat: c.lat,
        lng: c.lng,
        active,
        focusMode: isFlightFocusMode,
        routeRole: c.routeRole,
        transport: currentLegVisual.transport,
        visual: currentLegVisual
      };
    });

    const worldHighlightRings = worldHighlightMarkers.map(destination => ({
      lat: destination.lat,
      lng: destination.lng,
      focusMode: isFlightFocusMode,
      worldHighlight: true
    }));

    if (distance < 160 || viewRequest?.type === 'near') return [];
    return [...worldHighlightRings, ...cityRings];
  }, [cityClusters, currentEvent, distance, isFlightFocusMode, vehicleMode, visualConfig, worldHighlightMarkers, viewRequest]);

  const { material: surface, clock, sun } = useGlobeDaylight(
    globeEl, visualConfig.solarMode, isFlightFocusMode, currentEvent, airplanePos, resting, Boolean(profile)
  );

  // Speed, view changes and resume all continue from the same point on the leg.
  useEffect(() => {
    if (playhead.current.key !== routeKey) playhead.current = { key: routeKey, elapsed: 0 };
    if (!isPlaying || !currentEvent) {
      if (!paused && !(airplanePos?.routeKey === routeKey && airplanePos?.stopped && viewRequest?.type === 'side')) setFlight(null);
      return;
    }
    if (!sample) {
      const skip = setTimeout(() => segmentEnd.current(), 0);
      return () => clearTimeout(skip);
    }
    let frame;
    const duration = SEGMENT_DURATION_MS / speed;
    let start = performance.now() - playhead.current.elapsed * duration;
    let last = -Infinity;
    const tick = now => {
      const elapsed = clamp01((now - start) / duration);
      if (elapsed < 1) frame = requestAnimationFrame(tick);
      if (elapsed < 1 && now - last < SIMULATION_FRAME_INTERVAL_MS - 1) return;
      last = now;
      playhead.current.elapsed = elapsed;
      const motion = legMotion(elapsed, activeRoute.transport);
      setFlight({ ...motion, routeKey });
      if (elapsed === 1) {
        document.removeEventListener('visibilitychange', resume);
        playhead.current.elapsed = 0;
        segmentEnd.current();
      }
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      if (!recordingActive && document.hidden) return;
      const now = performance.now();
      start = now - playhead.current.elapsed * duration;
      last = -Infinity;
      tick(now);
    };
    if (!recordingActive) document.addEventListener('visibilitychange', resume);
    resume();
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [currentEvent, isPlaying, paused, routeKey, sample, speed, recordingActive]);

  // The camera follows the actual great circle, including date-line crossings.
  useEffect(() => {
    if (side && globeEl.current) {
      globeEl.current.pointOfView(side.camera, 0);
      return;
    }
    const pausedFollow = paused && viewRequest?.type === 'follow';
    if ((!isPlaying && !pausedFollow) || freeCameraMode || !airplanePos || !globeEl.current || airplanePos.routeKey !== routeKey) return;
    const { lat, lng, progress, altitude } = airplanePos;
    const aerial = recordingActive && recordingViewMode === 'aerial';
    const framing = aerial ? getAerialCameraAltitude(distance, progress, clamp01((progress - .68) / .32))
      : Math.max(.065, Math.min(1.4, distance / 2400, calculateCameraAltitude(distance, 'start')));
    const zoom = viewRequest?.type === 'near' ? Math.max(.032, framing * .46) : framing;
    globeEl.current.pointOfView({ lat, lng, altitude: zoom * (1 + pullback) + altitude }, 0);
  }, [airplanePos, distance, freeCameraMode, isPlaying, paused, recordingActive, recordingViewMode, routeKey, side, viewRequest, pullback]);

  const vehicleRef = useRef(null);
  const sideProfile = Boolean(side);
  const vehiclePoint = useMemo(() => {
    if (airplanePos?.routeKey === routeKey) return airplanePos;
    if (!sideProfile || !sample) return null;
    if (isPlaying) return { ...legPosition(sample, 0), progress: 0, routeKey };
    const target = sample(.51);
    return { ...sample(.5), progress: .5, routeKey, targetLat: target.lat, targetLng: target.lng, targetAltitude: target.altitude };
  }, [airplanePos, routeKey, sideProfile, sample, isPlaying]);
  useFlightSky(globeEl, side, profile, dimensions, vehiclePoint, sun, visualConfig.solarMode !== 'off');
  const mode = (isFlightFocusMode || sideProfile) && activeRoute?.transport;
  useEffect(() => {
    const cache = travelerTextureCacheRef.current;
    return () => {
      cache.forEach(texture => texture.dispose());
      cache.clear();
    };
  }, []);
  useEffect(() => {
    if (!mode || !globeEl.current) return;
    const vehicle = createVehicleObject(mode, travelerTextureCacheRef, sideProfile);
    vehicle.group.visible = false;
    globeEl.current.scene().add(vehicle.group);
    vehicleRef.current = vehicle;
    return () => {
      vehicle.dispose();
      vehicleRef.current = null;
    };
  }, [mode, sideProfile]);
  useEffect(() => {
    const vehicle = vehicleRef.current;
    if (!vehicle) return;
    vehicle.group.visible = Boolean(vehiclePoint);
    if (!vehiclePoint) return;
    const globe = globeEl.current;
    const refresh = () => vehicle.update(globe, vehiclePoint, dimensions, recordingActive, sideProfile);
    refresh();
    if (isPlaying) return;
    const controls = globe.controls();
    // The globe applies its off-axis projection on the next render.
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(refresh); });
    controls.addEventListener('change', refresh);
    return () => {
      cancelAnimationFrame(frame);
      controls.removeEventListener('change', refresh);
    };
  }, [vehiclePoint, dimensions, mode, recordingActive, sideProfile, isPlaying]);

  useEffect(() => {
    if (!recordingActive) return;
    let disposed = false;
    const hud = recordingHudRef.current;

    const removeRouteSprite = () => {
      disposeScreenHudSprite(hud.routeSprite);
      hud.routeSprite = null;
      hud.routeKey = null;
    };

    const removeStarshipSprite = () => {
      disposeScreenHudSprite(hud.starshipSprite);
      hud.starshipSprite = null;
    };

    const ensureRouteSprite = (scene) => {
      if (!hud.routeSprite) {
        hud.routeSprite = createScreenHudSprite(360, 96);
        scene.add(hud.routeSprite);
      } else if (!hud.routeSprite.parent) {
        scene.add(hud.routeSprite);
      }
      return hud.routeSprite;
    };

    const ensureStarshipSprite = (scene) => {
      if (!hud.starshipSprite) {
        hud.starshipSprite = createScreenHudSprite(460, 220);
        scene.add(hud.starshipSprite);
      } else if (!hud.starshipSprite.parent) {
        scene.add(hud.starshipSprite);
      }
      return hud.starshipSprite;
    };

    const updateHud = () => {
      const scene = globeEl.current?.scene?.();
      const camera = globeEl.current?.camera?.();
      const data = recordingHudDataRef.current;

      if (!scene || !camera || !data?.route) {
        removeRouteSprite();
        removeStarshipSprite();
      } else {
        const routeSprite = ensureRouteSprite(scene);
        if (hud.routeKey !== data.route.key) {
          drawRouteHud(routeSprite, data.route);
          hud.routeKey = data.route.key;
        }
        positionScreenHudSprite(routeSprite, camera, dimensions, { x: 0.5, y: 0.79, margin: 28 }, 96);

        if (data.starship && dimensions.width >= 1080) {
          const starshipSprite = ensureStarshipSprite(scene);
          drawStarshipHud(starshipSprite, data.starship);
          positionScreenHudSprite(starshipSprite, camera, dimensions, { x: 0.76, y: 0.47, margin: 30 }, 220);
        } else {
          removeStarshipSprite();
        }
      }

      if (!disposed) hud.frame = requestAnimationFrame(updateHud);
    };

    updateHud();

    return () => {
      disposed = true;
      if (hud.frame) cancelAnimationFrame(hud.frame);
      removeRouteSprite();
      removeStarshipSprite();
    };
  }, [dimensions, recordingActive]);

  return (
    <>
    <Globe
      ref={globeEl}
      globeOffset={side?.offset ?? globeOffset}
      width={dimensions.width}
      height={dimensions.height}
      globeMaterial={surface}
      globeCurvatureResolution={profile ? 1.5 : 4}
      globeImageUrl={globeTheme.globeImageUrl}
      bumpImageUrl={globeTheme.bumpImageUrl}
      backgroundImageUrl={profile && side ? null : globeTheme.backgroundImageUrl}
      backgroundColor={profile && side ? (profile.space ? '#020819' : '#071a30') : '#000011'}
      
      showAtmosphere={!side || !profile}
      atmosphereColor={globeTheme.atmosphereColor}
      atmosphereAltitude={globeTheme.atmosphereAltitude}
      
      arcsData={profile && side ? EMPTY_ROUTES : arcsData}
      arcsTransitionDuration={0}
      arcCurveResolution={routes.length > 60 ? 32 : 64}
      arcCircularResolution={routes.length > 60 ? 3 : 6}
      arcColor={d => d.visual?.arcColor || d.color}
      arcDashLength={d => d.visual?.dashLength ?? 0.3}
      arcDashGap={d => d.visual?.dashGap ?? 0.3}
      arcDashAnimateTime={d => d.visual?.dashTime ?? 5000}
      arcAltitude={d => d.visual?.altitude ?? 0.1}
      arcStroke={d => d.visual?.stroke ?? 0.35}
      ringsData={profile && side ? EMPTY_ROUTES : ringsData}
      ringColor={d => d.worldHighlight ? `rgba(255, 226, 168, ${d.focusMode ? 0.16 : 0.34})` : d.active ? d.visual?.ringColor || globeTheme.activeMarker : d.focusMode ? hexToRgba(globeTheme.marker, 0.24) : hexToRgba(globeTheme.marker, 0.58)}
      ringMaxRadius={d => d.worldHighlight ? (d.focusMode ? 0.52 : 0.92) * markerStyle.inactiveRingScale : (d.active ? d.visual?.ringMaxRadius || 3.2 : d.focusMode ? 0.65 : 1.85) * (d.active ? markerStyle.ringRadiusScale : markerStyle.inactiveRingScale)}
      ringPropagationSpeed={d => d.worldHighlight ? 0.62 * markerStyle.ringSpeedScale : (d.active ? d.visual?.ringSpeed || 4 : d.focusMode ? 1.1 : 2) * markerStyle.ringSpeedScale}
      ringRepeatPeriod={d => d.worldHighlight ? 3600 : d.active ? d.visual?.ringPeriod || 900 : d.focusMode ? 2700 : 2100}

      customLayerData={customLayerData}
      customThreeObject={createGlobeSprite}
      customThreeObjectUpdate={updateGlobeSprite}
      onCustomLayerClick={(obj) => {
        const data = obj.userData || obj;
        if (data.type === 'world-highlight') {
          onWorldHighlightClick && onWorldHighlightClick(data);
        } else if (data.type !== 'vehicle') {
          onMarkerClick && onMarkerClick(data);
        }
      }}

      onGlobeClick={({ lat, lng }) => onGlobeClick && onGlobeClick(lat, lng)}
    />
    {isPlaying && !recordingActive && telemetry && <StarshipTelemetry visible telemetry={telemetry}/>}
    {isFlightFocusMode && airplanePos && airplanePos.routeKey === routeKey && !recordingActive && <div className="travel-clock" title="기기 시간대 기준">
      <svg className="leg-progress" width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="8" fill="none" stroke="#405864" strokeWidth="2.5"/>
        <circle cx="10" cy="10" r="8" fill="none" stroke="#86ead3" strokeWidth="2.5"
          pathLength="1" strokeDasharray="1" strokeDashoffset={1 - airplanePos.progress} transform="rotate(-90 10 10)"/>
      </svg>
      {paused ? <span>일시 정지</span> : clock && <span>{clock}</span>}
      <span>{airplanePos.stopped ? arrivalLabel(mode) : airplanePos.progress === 0 ? '출발 준비'
        : Math.ceil(distance * (1 - airplanePos.progress)).toLocaleString('ko-KR') + ' km 남음'}</span>
    </div>}
    </>
  );
});

TravelGlobe.displayName = 'TravelGlobe';

export default TravelGlobe;

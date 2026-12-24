import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import TravelerNavbar from '../components/TravelerNavbar';
import { getTripById, deleteTrip } from '../services/tripService';
import { getAllRouteSegments } from '../services/routeSegmentService';
import { getAllWayPoints } from '../services/wayPointService';
import { getReviewsByTripId } from '../services/tripReviewService';
import { getAllTripCosts } from '../services/tripCostService';
import { getAllCostBreakdowns } from '../services/costBreakdownService';
import { getAllTripLikes } from '../services/tripLikeService';
import { fetchOsrmRoute } from '../utils/osrm';
import './TripDetailsPage.css';
import './UserTripDetailsPage.css';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const FALLBACK_IMAGE = 'https://placehold.co/900x360?text=Travel+Route';

const MODE_COLORS = {
  BIKE: '#16a34a',
  CAR: '#2563eb',
  BUS: '#d97706',
  TRAIN: '#7c3aed',
};

const COST_CATEGORY_COLORS = {
  FUEL: '#ea580c',
  ACCOMMODATION: '#7c3aed',
  FOOD: '#16a34a',
  TOLLS: '#0284c7',
  ACTIVITIES: '#db2777',
  TRANSPORT: '#2563eb',
  OTHER: '#4b5563',
};

const PLACE_CACHE_KEY = 'routeshare_place_name_cache_v1';

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
  } catch {
    return null;
  }
};

const extractArray = (res) => {
  const raw = res?.data ?? res;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  return [];
};

const isValidCoord = (lat, lng) =>
  lat !== null &&
  lat !== undefined &&
  lat !== '' &&
  lng !== null &&
  lng !== undefined &&
  lng !== '' &&
  Number.isFinite(Number(lat)) &&
  Number.isFinite(Number(lng));

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const coordKey = (lat, lng) =>
  `${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}`;

const loadPlaceCache = () => {
  try {
    return JSON.parse(localStorage.getItem(PLACE_CACHE_KEY) || '{}');
  } catch {
    return {};
  }
};

const savePlaceCache = (cache) => {
  try {
    localStorage.setItem(PLACE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
};

const getSavedPlaceName = (seg, side) => {
  const raw =
    side === 'start'
      ? seg?.startName ??
        seg?.start_name ??
        seg?.startLocation ??
        seg?.startLocationName
      : seg?.endName ??
        seg?.end_name ??
        seg?.endLocation ??
        seg?.endLocationName;
  return String(raw || '').trim();
};

const getResolvedPlaceName = (seg, side, resolvedMap) => {
  const saved = getSavedPlaceName(seg, side);
  if (saved) return saved;

  const lat = side === 'start' ? seg?.startLat : seg?.endLat;
  const lng = side === 'start' ? seg?.startLng : seg?.endLng;
  if (isValidCoord(lat, lng)) {
    return resolvedMap[coordKey(lat, lng)] || '';
  }
  return '';
};

const buildSegmentPopupHtml = (seg, side, resolvedMap) => {
  const placeName = getResolvedPlaceName(seg, side, resolvedMap);
  const label = side === 'start' ? 'Start' : 'End';
  const detail =
    side === 'start'
      ? escapeHtml(seg.modeOfTravel || 'Route')
      : `${escapeHtml(seg.distanceKm ?? 0)} km`;

  return `<b>Leg #${escapeHtml(seg.order)} ${label}</b>${
    placeName ? ` &mdash; ${escapeHtml(placeName)}` : ''
  } (${detail})`;
};

const fetchReverseGeocodeName = async (lat, lng) => {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=en&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}`
    );
    if (!res.ok) return '';
    const data = await res.json();
    const addr = data?.address || {};
    return (
      addr.suburb ||
      addr.neighbourhood ||
      addr.village ||
      addr.town ||
      addr.city_district ||
      addr.city ||
      addr.county ||
      data?.name ||
      (data?.display_name ? data.display_name.split(',')[0].trim() : '') ||
      ''
    );
  } catch {
    return '';
  }
};

const isSafeUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('/')
  );
};

const getSegmentId = (seg) => seg?.rid ?? seg?.id ?? null;

const getWaypointSegmentId = (wp) =>
  wp?.routeSegment?.rid ?? wp?.routeSegment?.id ?? null;

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatAmount = (value, currency = 'INR') =>
  `${currency} ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const renderStars = (value) => {
  const filled = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <span className="user-stars-display" aria-label={`${filled} out of 5 stars`}>
      <span className="user-star-filled">{'★'.repeat(filled)}</span>
      <span className="user-star-empty">{'☆'.repeat(5 - filled)}</span>
    </span>
  );
};

export default function TripDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const routeLayerRef = useRef(null);
  const waypointLayerRef = useRef(null);
  const segmentBoundsRef = useRef({});
  const fullRouteBoundsRef = useRef(null);
  const waypointMarkersRef = useRef({});
  const segmentMarkersRef = useRef([]);
  const resolvedPlaceNamesRef = useRef({});
  const reviewsSectionRef = useRef(null);

  const [trip, setTrip] = useState(null);
  const [segments, setSegments] = useState([]);
  const [wayPoints, setWayPoints] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [tripCost, setTripCost] = useState(null);
  const [costBreakdowns, setCostBreakdowns] = useState([]);
  const [tripLikes, setTripLikes] = useState([]);

  const [activeOption, setActiveOption] = useState('segments'); // 'segments' | 'waypoints' | 'cost' | 'likes'
  const [wpSegmentFilter, setWpSegmentFilter] = useState('ALL');
  const [costCategoryFilter, setCostCategoryFilter] = useState('ALL');

  const [resolvedPlaceNames, setResolvedPlaceNames] = useState({});
  const [resolvingKeys, setResolvingKeys] = useState(() => new Set());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const loadAllTripData = async () => {
      setLoading(true);
      setError('');
      setTrip(null);
      setSegments([]);
      setWayPoints([]);
      setReviews([]);
      setTripCost(null);
      setCostBreakdowns([]);
      setTripLikes([]);
      setActiveOption('segments');
      setWpSegmentFilter('ALL');
      setCostCategoryFilter('ALL');
      segmentBoundsRef.current = {};
      fullRouteBoundsRef.current = null;
      waypointMarkersRef.current = {};
      segmentMarkersRef.current = [];

      const [
        tripResult,
        segResult,
        wpResult,
        reviewResult,
        costResult,
        bdResult,
        likeResult,
      ] = await Promise.allSettled([
        getTripById(id),
        getAllRouteSegments(),
        getAllWayPoints(),
        getReviewsByTripId(id),
        getAllTripCosts(),
        getAllCostBreakdowns(),
        getAllTripLikes(),
      ]);

      if (cancelled) return;

      if (tripResult.status === 'rejected') {
        setError(
          tripResult.reason?.response?.data?.message ||
            'Failed to load trip details.'
        );
        setLoading(false);
        return;
      }

      const tripData = tripResult.value.data?.data || tripResult.value.data;
      if (!tripData) {
        setError('Trip not found.');
        setLoading(false);
        return;
      }
      setTrip(tripData);

      const tripId = Number(tripData.id ?? id);

      let tripSegments = [];
      if (segResult.status === 'fulfilled') {
        tripSegments = extractArray(segResult.value)
          .filter((s) => Number(s.trip?.id) === tripId)
          .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
        setSegments(tripSegments);
      } else {
        console.error('Failed to load route segments:', segResult.reason);
      }

      if (wpResult.status === 'fulfilled') {
        const segIdSet = new Set(
          tripSegments.map((s) => Number(getSegmentId(s))).filter(Boolean)
        );
        const segOrderMap = {};
        tripSegments.forEach((s) => {
          const sid = Number(getSegmentId(s));
          if (sid) segOrderMap[sid] = Number(s.order ?? 0);
        });

        const matchedWayPoints = extractArray(wpResult.value)
          .filter((wp) => {
            const segId = Number(getWaypointSegmentId(wp));
            const wpTripId = Number(wp.routeSegment?.trip?.id);
            return (segId && segIdSet.has(segId)) || wpTripId === tripId;
          })
          .sort((a, b) => {
            const orderA = segOrderMap[Number(getWaypointSegmentId(a))] ?? 0;
            const orderB = segOrderMap[Number(getWaypointSegmentId(b))] ?? 0;
            if (orderA !== orderB) return orderA - orderB;
            return Number(a.stopOrder ?? 0) - Number(b.stopOrder ?? 0);
          });

        setWayPoints(matchedWayPoints);
      } else {
        console.error('Failed to load waypoints:', wpResult.reason);
      }

      if (reviewResult.status === 'fulfilled') {
        const list = extractArray(reviewResult.value);
        setReviews(
          [...list].sort(
            (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
          )
        );
      } else {
        console.error('Failed to load reviews:', reviewResult.reason);
      }

      let matchedCost = null;
      if (costResult.status === 'fulfilled') {
        matchedCost =
          extractArray(costResult.value).find(
            (c) => Number(c.trip?.id ?? c.tripId) === tripId
          ) || null;
        setTripCost(matchedCost);
      } else {
        console.error('Failed to load trip cost:', costResult.reason);
      }

      if (bdResult.status === 'fulfilled') {
        const matchedBreakdowns = extractArray(bdResult.value)
          .filter((item) => {
            const tcId = Number(item.tripCost?.id ?? item.tripCostId);
            const bdTripId = Number(item.tripCost?.trip?.id);
            return (
              (matchedCost?.id != null && tcId === Number(matchedCost.id)) ||
              bdTripId === tripId
            );
          })
          .sort((a, b) => Number(a.id ?? 0) - Number(b.id ?? 0));
        setCostBreakdowns(matchedBreakdowns);
      } else {
        console.error('Failed to load cost breakdowns:', bdResult.reason);
      }

      if (likeResult.status === 'fulfilled') {
        const matchedLikes = extractArray(likeResult.value).filter(
          (like) => Number(like.trip?.id ?? like.tripId) === tripId
        );
        setTripLikes(matchedLikes);
      } else {
        console.error('Failed to load trip likes:', likeResult.reason);
      }

      setLoading(false);
    };

    loadAllTripData();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Resolve missing segment start/end names from localStorage cache or Nominatim
  useEffect(() => {
    if (segments.length === 0) {
      setResolvingKeys((prev) => (prev.size === 0 ? prev : new Set()));
      return;
    }

    let cancelled = false;
    const cache = loadPlaceCache();
    const cachedUpdates = {};
    const missing = [];
    const seen = new Set();

    segments.forEach((seg) => {
      ['start', 'end'].forEach((side) => {
        if (getSavedPlaceName(seg, side)) return;

        const lat = side === 'start' ? seg.startLat : seg.endLat;
        const lng = side === 'start' ? seg.startLng : seg.endLng;
        if (!isValidCoord(lat, lng)) return;

        const key = coordKey(lat, lng);
        if (cache[key]) {
          cachedUpdates[key] = cache[key];
          return;
        }
        if (!seen.has(key)) {
          seen.add(key);
          missing.push({ key, lat, lng });
        }
      });
    });

    if (Object.keys(cachedUpdates).length > 0) {
      setResolvedPlaceNames((prev) => ({ ...prev, ...cachedUpdates }));
    }

    if (missing.length === 0) {
      setResolvingKeys((prev) => (prev.size === 0 ? prev : new Set()));
      return;
    }

    setResolvingKeys(new Set(missing.map((m) => m.key)));

    const resolveMissing = async () => {
      try {
        let madeNetworkCall = false;

        for (const entry of missing) {
          if (cancelled) return;
          if (madeNetworkCall) {
            await new Promise((r) => setTimeout(r, 1100));
          }
          if (cancelled) return;
          madeNetworkCall = true;

          const name = await fetchReverseGeocodeName(entry.lat, entry.lng);
          if (cancelled) return;

          if (name) {
            cache[entry.key] = name;
            savePlaceCache(cache);
            setResolvedPlaceNames((prev) => ({ ...prev, [entry.key]: name }));
          }

          setResolvingKeys((prev) => {
            const next = new Set(prev);
            next.delete(entry.key);
            return next;
          });
        }
      } finally {
        if (!cancelled) {
          setResolvingKeys((prev) => (prev.size === 0 ? prev : new Set()));
        }
      }
    };

    resolveMissing();

    return () => {
      cancelled = true;
    };
  }, [segments]);

  // Update existing map marker popups when place names finish resolving
  useEffect(() => {
    resolvedPlaceNamesRef.current = resolvedPlaceNames;
    segmentMarkersRef.current.forEach(({ marker, seg, side }) => {
      marker.setPopupContent(
        buildSegmentPopupHtml(seg, side, resolvedPlaceNames)
      );
    });
  }, [resolvedPlaceNames]);

  const segmentById = useMemo(() => {
    const map = {};
    segments.forEach((seg) => {
      const sid = Number(getSegmentId(seg));
      if (sid) map[sid] = seg;
    });
    return map;
  }, [segments]);

  const waypointCountBySegment = useMemo(() => {
    const counts = {};
    wayPoints.forEach((wp) => {
      const sid = Number(getWaypointSegmentId(wp));
      if (sid) counts[sid] = (counts[sid] || 0) + 1;
    });
    return counts;
  }, [wayPoints]);

  const validSegments = useMemo(
    () =>
      segments.filter(
        (seg) =>
          isValidCoord(seg.startLat, seg.startLng) &&
          isValidCoord(seg.endLat, seg.endLng)
      ),
    [segments]
  );

  const filteredWayPoints = useMemo(() => {
    if (wpSegmentFilter === 'ALL') return wayPoints;
    return wayPoints.filter(
      (wp) => Number(getWaypointSegmentId(wp)) === Number(wpSegmentFilter)
    );
  }, [wayPoints, wpSegmentFilter]);

  const validFilteredWayPoints = useMemo(
    () =>
      filteredWayPoints.filter((wp) => isValidCoord(wp.latitude, wp.longitude)),
    [filteredWayPoints]
  );

  const hasAnyValidWayPoint = useMemo(
    () => wayPoints.some((wp) => isValidCoord(wp.latitude, wp.longitude)),
    [wayPoints]
  );

  const hasTripCoords =
    isValidCoord(trip?.startLat, trip?.startLng) &&
    isValidCoord(trip?.endLat, trip?.endLng);

  const hasMapData =
    validSegments.length > 0 || hasTripCoords || hasAnyValidWayPoint;

  const displayedDistance = useMemo(() => {
    const segSum = validSegments.reduce(
      (sum, seg) => sum + (Number(seg.distanceKm) || 0),
      0
    );
    if (validSegments.length > 0 && segSum > 0) {
      return `${segSum.toFixed(2)} km`;
    }
    if (Number(trip?.totalDistanceKm) > 0) {
      return `${trip.totalDistanceKm} km`;
    }
    return 'N/A';
  }, [validSegments, trip?.totalDistanceKm]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  // Cost & breakdown calculations
  const costCurrency = tripCost?.currency || trip?.currency || 'INR';

  const costSummary = useMemo(() => {
    if (!tripCost) return null;
    const hasEstimated =
      tripCost.estimatedCost !== null &&
      tripCost.estimatedCost !== undefined &&
      tripCost.estimatedCost !== '' &&
      Number.isFinite(Number(tripCost.estimatedCost));
    const estimated = hasEstimated ? Number(tripCost.estimatedCost) : null;
    const actual = Number(tripCost.actualCost || 0);
    const difference = hasEstimated ? actual - estimated : null;
    return { hasEstimated, estimated, actual, difference };
  }, [tripCost]);

  const allBreakdownsTotal = useMemo(
    () => costBreakdowns.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [costBreakdowns]
  );

  const categorySummary = useMemo(() => {
    const grouped = {};
    costBreakdowns.forEach((item) => {
      const cat = String(item.category || 'OTHER').toUpperCase();
      if (!grouped[cat]) {
        grouped[cat] = { category: cat, total: 0, count: 0 };
      }
      grouped[cat].total += Number(item.amount || 0);
      grouped[cat].count += 1;
    });

    return Object.values(grouped)
      .sort((a, b) => b.total - a.total)
      .map((entry) => ({
        ...entry,
        pct:
          allBreakdownsTotal > 0
            ? Math.round((entry.total / allBreakdownsTotal) * 100)
            : 0,
      }));
  }, [costBreakdowns, allBreakdownsTotal]);

  const visibleCostBreakdowns = useMemo(() => {
    if (costCategoryFilter === 'ALL') return costBreakdowns;
    return costBreakdowns.filter(
      (item) =>
        String(item.category || 'OTHER').toUpperCase() === costCategoryFilter
    );
  }, [costBreakdowns, costCategoryFilter]);

  const visibleCostTotal = useMemo(
    () =>
      visibleCostBreakdowns.reduce(
        (sum, item) => sum + Number(item.amount || 0),
        0
      ),
    [visibleCostBreakdowns]
  );

  // 1. Initialize Leaflet map once
  useEffect(() => {
    if (
      loading ||
      !hasMapData ||
      !mapContainerRef.current ||
      mapInstanceRef.current
    ) {
      return;
    }

    const map = L.map(mapContainerRef.current).setView([12.9716, 77.5946], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    routeLayerRef.current = L.layerGroup().addTo(map);
    waypointLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      routeLayerRef.current = null;
      waypointLayerRef.current = null;
      segmentMarkersRef.current = [];
    };
  }, [loading, hasMapData, trip?.id]);

  // 2. Draw route polylines (OSRM when segments exist, straight-line fallback otherwise)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = routeLayerRef.current;
    if (loading || !map || !layer || !hasMapData || !trip) return;

    layer.clearLayers();
    segmentBoundsRef.current = {};
    fullRouteBoundsRef.current = null;
    segmentMarkersRef.current = [];
    let cancelled = false;

    const drawRoute = async () => {
      if (validSegments.length === 0) {
        if (!hasTripCoords) return;

        const startPt = [Number(trip.startLat), Number(trip.startLng)];
        const endPt = [Number(trip.endLat), Number(trip.endLng)];

        L.marker(startPt)
          .addTo(layer)
          .bindPopup(
            `<b>Start:</b> ${escapeHtml(trip.startLocation || 'Trip Start')}`
          );
        L.marker(endPt)
          .addTo(layer)
          .bindPopup(
            `<b>End:</b> ${escapeHtml(trip.endLocation || 'Trip End')}`
          );

        const straightLine = L.polyline([startPt, endPt], {
          color: '#2563eb',
          weight: 4,
          dashArray: '8, 8',
        }).addTo(layer);

        const bounds = straightLine.getBounds();
        fullRouteBoundsRef.current = bounds;
        map.fitBounds(bounds, { padding: [40, 40] });
        return;
      }

      const allBounds = [];

      for (const seg of validSegments) {
        const segId = Number(getSegmentId(seg));
        const startPt = [Number(seg.startLat), Number(seg.startLng)];
        const endPt = [Number(seg.endLat), Number(seg.endLng)];
        const color = MODE_COLORS[seg.modeOfTravel] || '#2563eb';

        const startMarker = L.marker(startPt)
          .addTo(layer)
          .bindPopup(
            buildSegmentPopupHtml(seg, 'start', resolvedPlaceNamesRef.current)
          )
          .on('click', () => map.flyTo(startPt, 14, { duration: 1 }));

        const endMarker = L.marker(endPt)
          .addTo(layer)
          .bindPopup(
            buildSegmentPopupHtml(seg, 'end', resolvedPlaceNamesRef.current)
          )
          .on('click', () => map.flyTo(endPt, 14, { duration: 1 }));

        segmentMarkersRef.current.push(
          { marker: startMarker, seg, side: 'start' },
          { marker: endMarker, seg, side: 'end' }
        );

        const { coordinates, isFallback } = await fetchOsrmRoute(
          seg.startLat,
          seg.startLng,
          seg.endLat,
          seg.endLng
        );
        if (cancelled) return;

        const routeLine = L.polyline(coordinates, {
          color: isFallback ? '#6b7280' : color,
          weight: 4,
          dashArray: isFallback ? '6, 8' : null,
        }).addTo(layer);

        const segBounds = routeLine.getBounds();
        if (segId) {
          segmentBoundsRef.current[segId] = segBounds;
        }
        allBounds.push(segBounds);
      }

      if (!cancelled && allBounds.length > 0) {
        const combined = allBounds.reduce((acc, b) => acc.extend(b));
        fullRouteBoundsRef.current = combined;
        map.fitBounds(combined, { padding: [40, 40] });
      }
    };

    drawRoute();

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(resizeTimer);
    };
  }, [loading, trip, validSegments, hasMapData, hasTripCoords]);

  // 3. Draw numbered waypoint pins when Waypoints tab is active
  useEffect(() => {
    const map = mapInstanceRef.current;
    const wpLayer = waypointLayerRef.current;
    if (loading || !map || !wpLayer) return;

    wpLayer.clearLayers();
    waypointMarkersRef.current = {};

    if (activeOption !== 'waypoints') return;

    const pts = [];
    validFilteredWayPoints.forEach((wp) => {
      const pt = [Number(wp.latitude), Number(wp.longitude)];
      const safeImg = isSafeUrl(wp.imageUrl) ? wp.imageUrl : '';
      const stopLabel = escapeHtml(wp.stopOrder ?? '');
      const placeLabel = escapeHtml(wp.placeName || 'Waypoint');
      const notesLabel = wp.notes ? `<br/>${escapeHtml(wp.notes)}` : '';
      const imgHtml = safeImg
        ? `<br/><img src="${escapeHtml(safeImg)}" alt="${placeLabel}" style="margin-top:6px;width:150px;height:85px;object-fit:cover;border-radius:6px;display:block;" />`
        : '';

      const icon = L.divIcon({
        className: 'user-wp-pin-wrap',
        html: `<div class="user-wp-pin">${stopLabel || '•'}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        popupAnchor: [0, -14],
      });

      const marker = L.marker(pt, { icon, zIndexOffset: 500 })
        .addTo(wpLayer)
        .bindPopup(`<b>#${stopLabel}: ${placeLabel}</b>${notesLabel}${imgHtml}`)
        .on('click', () => map.flyTo(pt, 15, { duration: 0.9 }));

      waypointMarkersRef.current[wp.id] = marker;
      pts.push(pt);
    });

    if (pts.length === 1) {
      map.flyTo(pts[0], 13, { duration: 0.8 });
    } else if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [45, 45] });
    }
  }, [loading, activeOption, validFilteredWayPoints]);

  const scrollToMap = () => {
    mapContainerRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const handleScrollToReviews = () => {
    reviewsSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleZoomSegment = (seg) => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const segId = Number(getSegmentId(seg));
    const savedBounds = segmentBoundsRef.current[segId];

    scrollToMap();
    setTimeout(() => {
      if (savedBounds) {
        map.fitBounds(savedBounds, { padding: [45, 45] });
      } else if (
        isValidCoord(seg.startLat, seg.startLng) &&
        isValidCoord(seg.endLat, seg.endLng)
      ) {
        map.fitBounds(
          L.latLngBounds([
            [Number(seg.startLat), Number(seg.startLng)],
            [Number(seg.endLat), Number(seg.endLng)],
          ]),
          { padding: [45, 45] }
        );
      }
    }, 250);
  };

  const handleResetMap = () => {
    const map = mapInstanceRef.current;
    if (!map || !fullRouteBoundsRef.current) return;
    map.fitBounds(fullRouteBoundsRef.current, { padding: [40, 40] });
  };

  const handleViewSegmentWaypoints = (segId) => {
    setWpSegmentFilter(String(segId));
    setActiveOption('waypoints');
  };

  const handleFocusWaypoint = (wp) => {
    const map = mapInstanceRef.current;
    if (!map || !isValidCoord(wp.latitude, wp.longitude)) return;

    const pt = [Number(wp.latitude), Number(wp.longitude)];
    scrollToMap();
    setTimeout(() => {
      map.flyTo(pt, 15, { duration: 1 });
      const marker = waypointMarkersRef.current[wp.id];
      if (marker) {
        marker.openPopup();
      }
    }, 250);
  };

  const getSegmentLabel = (seg, side) => {
    const name = getResolvedPlaceName(seg, side, resolvedPlaceNames);
    if (name) return { text: name, isLoading: false };

    const lat = side === 'start' ? seg.startLat : seg.endLat;
    const lng = side === 'start' ? seg.startLng : seg.endLng;
    if (isValidCoord(lat, lng) && resolvingKeys.has(coordKey(lat, lng))) {
      return { text: 'Resolving...', isLoading: true };
    }

    return {
      text: side === 'start' ? 'Start point' : 'End point',
      isLoading: false,
    };
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this trip?')) return;
    try {
      await deleteTrip(id);
      navigate('/traveler/dashboard');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete trip.');
    }
  };

  const isOwner =
    Boolean(currentUser?.id) &&
    Number(trip?.users?.id) === Number(currentUser.id);

  return (
    <div className="details-page">
      <TravelerNavbar />

      <div className="details-container">
        <div className="details-top-bar">
          <Link to="/traveler/dashboard" className="btn-back">
            &larr; Back to Dashboard
          </Link>

          {isOwner && trip && (
            <div className="details-owner-actions">
              <Link to={`/trips/edit/${trip.id}`} className="btn-edit">
                Edit Trip
              </Link>
              <button type="button" className="btn-delete" onClick={handleDelete}>
                Delete
              </button>
            </div>
          )}
        </div>

        {loading && (
          <div className="details-card">
            <p>Loading trip details...</p>
          </div>
        )}
        {error && <div className="details-error">{error}</div>}

        {!loading && trip && (
          <div className="details-card">
            <div className="details-cover">
              <img
                src={trip.coverImageUrl || FALLBACK_IMAGE}
                alt={trip.title}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = FALLBACK_IMAGE;
                }}
              />
            </div>

            <div className="details-body">
              <h1 className="details-title">{trip.title}</h1>
              <p className="details-route">
                {trip.startLocation} &rarr; {trip.endLocation}
              </p>

              <div className="details-stats">
                <div className="stat-box">
                  <span className="stat-label">Total Cost</span>
                  <span className="stat-value">
                    {trip.currency || 'INR'} {trip.totalCost ?? '0'}
                  </span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Distance</span>
                  <span className="stat-value">{displayedDistance}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-label">Traveler</span>
                  <span className="stat-value">
                    {trip.users?.fullName || 'Unknown'}
                  </span>
                </div>
              </div>

              {trip.description && (
                <div className="details-section">
                  <h3>About this Trip</h3>
                  <p>{trip.description}</p>
                </div>
              )}

              {hasMapData && (
                <div className="details-section">
                  <div className="user-map-header">
                    <h3>Route Map</h3>
                    {validSegments.length > 0 && (
                      <button
                        type="button"
                        className="user-map-reset-btn"
                        onClick={handleResetMap}
                      >
                        Reset View
                      </button>
                    )}
                  </div>

                  <div ref={mapContainerRef} className="details-map" />

                  <small className="user-map-caption">
                    {validSegments.length === 0
                      ? 'Showing straight-line overview. Add route segments to display the actual route.'
                      : `Showing ${validSegments.length} route segment${
                          validSegments.length === 1 ? '' : 's'
                        }${
                          activeOption === 'waypoints' &&
                          validFilteredWayPoints.length > 0
                            ? ` and ${validFilteredWayPoints.length} numbered waypoint${
                                validFilteredWayPoints.length === 1 ? '' : 's'
                              }.`
                            : '.'
                        }`}
                  </small>

                  {validSegments.length > 0 && (
                    <div className="user-map-pills">
                      {validSegments.map((seg) => (
                        <span
                          key={
                            getSegmentId(seg) ??
                            `${seg.order}-${seg.startLat}-${seg.endLat}`
                          }
                          className="user-map-pill"
                        >
                          <span
                            className="user-map-pill-dot"
                            style={{
                              background:
                                MODE_COLORS[seg.modeOfTravel] || '#2563eb',
                            }}
                          />
                          Leg #{seg.order}: {seg.modeOfTravel} ({seg.distanceKm}{' '}
                          km)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Option Tabs */}
              <div className="details-section user-details-options">
                <h3>Explore Trip Details</h3>
                <div className="user-details-options-row">
                  <button
                    type="button"
                    className={`user-option-btn${
                      activeOption === 'segments' ? ' active' : ''
                    }`}
                    aria-pressed={activeOption === 'segments'}
                    onClick={() => setActiveOption('segments')}
                  >
                    Route Segments ({segments.length})
                  </button>

                  <button
                    type="button"
                    className={`user-option-btn${
                      activeOption === 'waypoints' ? ' active' : ''
                    }`}
                    aria-pressed={activeOption === 'waypoints'}
                    onClick={() => setActiveOption('waypoints')}
                  >
                    Waypoints ({wayPoints.length})
                  </button>

                  <button
                    type="button"
                    className={`user-option-btn${
                      activeOption === 'cost' ? ' active' : ''
                    }`}
                    aria-pressed={activeOption === 'cost'}
                    onClick={() => setActiveOption('cost')}
                  >
                    Cost
                    {costBreakdowns.length > 0
                      ? ` (${costBreakdowns.length})`
                      : ''}
                  </button>

                  <button
                    type="button"
                    className={`user-option-btn${
                      activeOption === 'likes' ? ' active' : ''
                    }`}
                    aria-pressed={activeOption === 'likes'}
                    onClick={() => setActiveOption('likes')}
                  >
                    <span
                      style={{
                        color: activeOption === 'likes' ? '#fecdd3' : '#e11d48',
                        marginRight: '6px',
                      }}
                      aria-hidden="true"
                    >
                      &#10084;
                    </span>
                    Likes ({tripLikes.length})
                  </button>

                  <button
                    type="button"
                    className="user-option-btn"
                    onClick={handleScrollToReviews}
                  >
                    Reviews ({reviews.length})
                  </button>
                </div>

                {/* Active Option Panel */}
                <div className="user-option-panel">
                  {activeOption === 'segments' && (
                    <div>
                      {segments.length === 0 ? (
                        <p className="user-panel-empty">
                          No route segments have been added for this trip yet.
                        </p>
                      ) : (
                        <div className="user-segments-list">
                          {segments.map((seg, index) => {
                            const segId = Number(getSegmentId(seg));
                            const modeColor =
                              MODE_COLORS[seg.modeOfTravel] || '#2563eb';
                            const wpCount = waypointCountBySegment[segId] || 0;
                            const hasCoords =
                              isValidCoord(seg.startLat, seg.startLng) &&
                              isValidCoord(seg.endLat, seg.endLng);
                            const startInfo = getSegmentLabel(seg, 'start');
                            const endInfo = getSegmentLabel(seg, 'end');

                            return (
                              <div
                                key={segId || `seg-${index}`}
                                className="user-segment-card"
                                style={{ borderLeftColor: modeColor }}
                              >
                                <div className="user-segment-card-top">
                                  <div className="user-segment-badges">
                                    <span className="user-leg-badge">
                                      Leg #{seg.order ?? index + 1}
                                    </span>
                                    <span
                                      className="user-mode-badge"
                                      style={{
                                        background: `${modeColor}1a`,
                                        color: modeColor,
                                      }}
                                    >
                                      {seg.modeOfTravel || 'ROUTE'}
                                    </span>
                                    {Number(seg.distanceKm) > 0 && (
                                      <span className="user-distance-badge">
                                        {Number(seg.distanceKm).toFixed(2)} km
                                      </span>
                                    )}
                                  </div>

                                  <div className="user-segment-actions">
                                    {wpCount > 0 && (
                                      <button
                                        type="button"
                                        className="user-mini-btn"
                                        onClick={() =>
                                          handleViewSegmentWaypoints(segId)
                                        }
                                      >
                                        {wpCount}{' '}
                                        {wpCount === 1
                                          ? 'Waypoint'
                                          : 'Waypoints'}
                                      </button>
                                    )}
                                    {hasCoords && (
                                      <button
                                        type="button"
                                        className="user-mini-btn primary"
                                        onClick={() => handleZoomSegment(seg)}
                                      >
                                        Zoom on Map
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="user-segment-route">
                                  <span
                                    className={
                                      startInfo.isLoading
                                        ? 'user-segment-resolving'
                                        : ''
                                    }
                                  >
                                    {startInfo.text}
                                  </span>
                                  <span className="user-segment-arrow">
                                    &rarr;
                                  </span>
                                  <span
                                    className={
                                      endInfo.isLoading
                                        ? 'user-segment-resolving'
                                        : ''
                                    }
                                  >
                                    {endInfo.text}
                                  </span>
                                </div>

                                {hasCoords && (
                                  <div className="user-segment-coords">
                                    <span>
                                      Start: {Number(seg.startLat).toFixed(5)},{' '}
                                      {Number(seg.startLng).toFixed(5)}
                                    </span>
                                    <span>
                                      End: {Number(seg.endLat).toFixed(5)},{' '}
                                      {Number(seg.endLng).toFixed(5)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {activeOption === 'waypoints' && (
                    <div>
                      {segments.length > 1 && wayPoints.length > 0 && (
                        <div className="user-wp-filter-bar">
                          <label htmlFor="wpSegmentFilter">
                            Filter by Segment:
                          </label>
                          <select
                            id="wpSegmentFilter"
                            value={wpSegmentFilter}
                            onChange={(e) => setWpSegmentFilter(e.target.value)}
                            className="user-wp-filter-select"
                          >
                            <option value="ALL">
                              All Segments ({wayPoints.length})
                            </option>
                            {segments.map((seg) => {
                              const sid = Number(getSegmentId(seg));
                              const count = waypointCountBySegment[sid] || 0;
                              return (
                                <option key={sid} value={String(sid)}>
                                  Leg #{seg.order ?? sid} (
                                  {seg.modeOfTravel || 'Route'}) &mdash; {count}{' '}
                                  stop{count === 1 ? '' : 's'}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      )}

                      {filteredWayPoints.length === 0 ? (
                        <p className="user-panel-empty">
                          {wayPoints.length === 0
                            ? 'No waypoints have been added for this trip yet.'
                            : 'No waypoints found for the selected segment.'}
                        </p>
                      ) : (
                        <div className="user-wp-grid">
                          {filteredWayPoints.map((wp) => {
                            const segId = Number(getWaypointSegmentId(wp));
                            const linkedSeg =
                              segmentById[segId] || wp.routeSegment;
                            const hasCoords = isValidCoord(
                              wp.latitude,
                              wp.longitude
                            );
                            const safeImg = isSafeUrl(wp.imageUrl)
                              ? wp.imageUrl
                              : '';

                            return (
                              <div key={wp.id} className="user-wp-card">
                                {safeImg && (
                                  <a
                                    href={safeImg}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="user-wp-img-link"
                                    title="Open full image"
                                  >
                                    <img
                                      src={safeImg}
                                      alt={wp.placeName}
                                      className="user-wp-img"
                                      onError={(e) => {
                                        e.currentTarget.parentElement.style.display =
                                          'none';
                                      }}
                                    />
                                  </a>
                                )}

                                <div className="user-wp-card-body">
                                  <div className="user-wp-card-top">
                                    <span className="user-wp-stop-badge">
                                      Stop #{wp.stopOrder ?? '-'}
                                    </span>
                                    {linkedSeg && (
                                      <span className="user-wp-leg-chip">
                                        Leg #{linkedSeg.order ?? segId}
                                        {linkedSeg.modeOfTravel
                                          ? ` · ${linkedSeg.modeOfTravel}`
                                          : ''}
                                      </span>
                                    )}
                                  </div>

                                  <h4 className="user-wp-title">
                                    {wp.placeName}
                                  </h4>

                                  {wp.notes && (
                                    <p className="user-wp-notes">{wp.notes}</p>
                                  )}

                                  <div className="user-wp-footer">
                                    {hasCoords ? (
                                      <>
                                        <span className="user-wp-coords">
                                          {Number(wp.latitude).toFixed(5)},{' '}
                                          {Number(wp.longitude).toFixed(5)}
                                        </span>
                                        <button
                                          type="button"
                                          className="user-mini-btn primary"
                                          onClick={() =>
                                            handleFocusWaypoint(wp)
                                          }
                                        >
                                          View on Map
                                        </button>
                                      </>
                                    ) : (
                                      <span className="user-wp-coords">
                                        No coordinates
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {activeOption === 'cost' && (
                    <div className="user-cost-panel">
                      {tripCost && costSummary ? (
                        <div className="user-cost-summary-card">
                          <div className="user-cost-card-header">
                            <h4>Trip Cost Overview</h4>
                            <div className="user-cost-badges">
                              <span className="user-budget-type-badge">
                                {String(
                                  tripCost.budgetType || 'BUDGET'
                                ).replace(/_/g, ' ')}
                              </span>
                              {costSummary.hasEstimated && (
                                <span
                                  className={`user-budget-status-badge ${
                                    costSummary.difference > 0
                                      ? 'over'
                                      : costSummary.difference < 0
                                      ? 'under'
                                      : 'on'
                                  }`}
                                >
                                  {costSummary.difference > 0
                                    ? 'Over Budget'
                                    : costSummary.difference < 0
                                    ? 'Under Budget'
                                    : 'On Budget'}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="user-cost-metrics">
                            <div className="user-cost-metric">
                              <span className="user-cost-metric-label">
                                Estimated Cost
                              </span>
                              <strong className="user-cost-metric-value estimated">
                                {costSummary.hasEstimated
                                  ? formatAmount(
                                      costSummary.estimated,
                                      costCurrency
                                    )
                                  : 'Not set'}
                              </strong>
                            </div>

                            <div className="user-cost-metric">
                              <span className="user-cost-metric-label">
                                Actual Spend
                              </span>
                              <strong className="user-cost-metric-value actual">
                                {formatAmount(costSummary.actual, costCurrency)}
                              </strong>
                            </div>

                            <div className="user-cost-metric">
                              <span className="user-cost-metric-label">
                                Variance
                              </span>
                              <strong
                                className={`user-cost-metric-value ${
                                  !costSummary.hasEstimated
                                    ? ''
                                    : costSummary.difference > 0
                                    ? 'over'
                                    : 'under'
                                }`}
                              >
                                {costSummary.hasEstimated
                                  ? formatAmount(
                                      costSummary.difference,
                                      costCurrency
                                    )
                                  : '—'}
                              </strong>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="user-cost-summary-row">
                          <span className="user-cost-summary-label">
                            Trip Total Cost (No detailed budget record added)
                          </span>
                          <strong className="user-cost-summary-value">
                            {formatAmount(trip.totalCost ?? 0, costCurrency)}
                          </strong>
                        </div>
                      )}

                      <div className="user-breakdown-section">
                        <div className="user-breakdown-header">
                          <h4>
                            Cost Breakdown ({costBreakdowns.length}{' '}
                            {costBreakdowns.length === 1 ? 'item' : 'items'})
                          </h4>
                          {costBreakdowns.length > 0 && (
                            <span className="user-breakdown-total-chip">
                              Itemized Total:{' '}
                              <strong>
                                {formatAmount(allBreakdownsTotal, costCurrency)}
                              </strong>
                            </span>
                          )}
                        </div>

                        {costBreakdowns.length === 0 ? (
                          <p className="user-panel-empty">
                            No itemized cost breakdown entries have been added
                            for this trip yet.
                          </p>
                        ) : (
                          <>
                            {categorySummary.length > 1 && (
                              <div className="user-cat-filter-row">
                                <button
                                  type="button"
                                  className={`user-cat-chip${
                                    costCategoryFilter === 'ALL'
                                      ? ' active'
                                      : ''
                                  }`}
                                  onClick={() => setCostCategoryFilter('ALL')}
                                >
                                  All ({costBreakdowns.length})
                                </button>
                                {categorySummary.map((entry) => {
                                  const color =
                                    COST_CATEGORY_COLORS[entry.category] ||
                                    '#4b5563';
                                  const isActive =
                                    costCategoryFilter === entry.category;
                                  return (
                                    <button
                                      key={entry.category}
                                      type="button"
                                      className={`user-cat-chip${
                                        isActive ? ' active' : ''
                                      }`}
                                      onClick={() =>
                                        setCostCategoryFilter(entry.category)
                                      }
                                    >
                                      <span
                                        className="user-cat-dot"
                                        style={{ background: color }}
                                      />
                                      {entry.category} &middot;{' '}
                                      {formatAmount(entry.total, costCurrency)}{' '}
                                      ({entry.pct}%)
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            <div className="user-breakdown-table-wrap">
                              <table className="user-breakdown-table">
                                <thead>
                                  <tr>
                                    <th>Category</th>
                                    <th>Description</th>
                                    <th>Receipt</th>
                                    <th className="text-right">Amount</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {visibleCostBreakdowns.map((item) => {
                                    const cat = String(
                                      item.category || 'OTHER'
                                    ).toUpperCase();
                                    const catColor =
                                      COST_CATEGORY_COLORS[cat] || '#4b5563';
                                    const safeReceipt = isSafeUrl(
                                      item.receiptImageUrl
                                    )
                                      ? item.receiptImageUrl
                                      : '';

                                    return (
                                      <tr key={item.id}>
                                        <td>
                                          <span
                                            className="user-expense-cat-badge"
                                            style={{
                                              background: `${catColor}18`,
                                              color: catColor,
                                            }}
                                          >
                                            {cat}
                                          </span>
                                        </td>
                                        <td>
                                          {item.itemDescription || (
                                            <span className="user-cost-muted">
                                              No description
                                            </span>
                                          )}
                                        </td>
                                        <td>
                                          {safeReceipt ? (
                                            <a
                                              href={safeReceipt}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="user-receipt-link"
                                            >
                                              View Receipt
                                            </a>
                                          ) : (
                                            <span className="user-cost-muted">
                                              -
                                            </span>
                                          )}
                                        </td>
                                        <td className="text-right user-expense-amount">
                                          {formatAmount(
                                            item.amount,
                                            costCurrency
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                                <tfoot>
                                  <tr>
                                    <td colSpan={3}>
                                      {costCategoryFilter === 'ALL'
                                        ? 'Total Itemized Expenses'
                                        : `Subtotal (${costCategoryFilter})`}
                                    </td>
                                    <td className="text-right">
                                      {formatAmount(
                                        visibleCostTotal,
                                        costCurrency
                                      )}
                                    </td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Read-only Likes Panel for Travelers */}
                  {activeOption === 'likes' && (
                    <div className="user-cost-panel">
                      <div className="user-cost-summary-card">
                        <div className="user-cost-card-header">
                          <h4>
                            <span
                              style={{ color: '#e11d48', marginRight: '6px' }}
                              aria-hidden="true"
                            >
                              &#10084;
                            </span>
                            {tripLikes.length}{' '}
                            {tripLikes.length === 1 ? 'Like' : 'Likes'}
                          </h4>
                          <span className="user-budget-type-badge">
                            Read-only
                          </span>
                        </div>

                        {tripLikes.length === 0 ? (
                          <p className="user-panel-empty">
                            No likes for this trip yet.
                          </p>
                        ) : (
                          <div className="user-map-pills">
                            {tripLikes.map((like, idx) => {
                              const likedUser = like.user ?? like.users;
                              const name =
                                likedUser?.fullName ||
                                likedUser?.username ||
                                likedUser?.name ||
                                'User';
                              const initial =
                                String(name).trim().charAt(0).toUpperCase() ||
                                'U';

                              return (
                                <span
                                  key={like.id ?? `like-${likedUser?.id ?? idx}`}
                                  className="user-map-pill"
                                  style={{
                                    padding: '6px 12px',
                                    fontSize: '0.86rem',
                                  }}
                                >
                                  <span
                                    style={{
                                      width: '22px',
                                      height: '22px',
                                      borderRadius: '50%',
                                      background: '#ffe4e6',
                                      color: '#be123c',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: '0.75rem',
                                      fontWeight: 700,
                                    }}
                                  >
                                    {initial}
                                  </span>
                                  {name}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Reviews & Ratings Section (Read-only for Travelers) */}
              <div
                ref={reviewsSectionRef}
                className="details-section user-details-reviews"
              >
                <div className="user-details-reviews-header">
                  <div>
                    <h3>Reviews &amp; Ratings ({reviews.length})</h3>
                    {averageRating !== null && (
                      <div className="user-reviews-avg">
                        <strong>{averageRating}</strong>{' '}
                        {renderStars(averageRating)}
                        <span>out of 5</span>
                      </div>
                    )}
                  </div>

                  <span
                    className="user-map-pill"
                    style={{
                      padding: '7px 14px',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      background: '#fff1f2',
                      color: '#be123c',
                      border: '1px solid #fecdd3',
                    }}
                  >
                    <span aria-hidden="true">&#10084;</span>
                    {tripLikes.length}{' '}
                    {tripLikes.length === 1 ? 'Like' : 'Likes'}
                  </span>
                </div>

                {reviews.length === 0 ? (
                  <p className="user-reviews-empty">
                    No reviews have been posted for this trip yet.
                  </p>
                ) : (
                  <div className="user-reviews-list">
                    {reviews.map((review) => (
                      <div key={review.id} className="user-review-card">
                        <div className="user-review-card-top">
                          <div className="user-review-meta">
                            <strong>{review.users?.fullName || 'User'}</strong>
                            {renderStars(review.rating)}
                          </div>
                          {review.createdAt && (
                            <small className="user-review-date">
                              {formatDate(review.createdAt)}
                            </small>
                          )}
                        </div>
                        {review.reviewText ? (
                          <p className="user-review-text">
                            {review.reviewText}
                          </p>
                        ) : (
                          <p className="user-review-no-text">
                            Rated without written feedback.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
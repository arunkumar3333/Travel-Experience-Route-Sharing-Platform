import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import TravelerNavbar from '../components/TravelerNavbar';
import { getAllTrips } from '../services/tripService';
import { fetchOsrmRoute } from '../utils/osrm';
import {
  getAllRouteSegments,
  createRouteSegment,
  updateRouteSegment,
  deleteRouteSegment,
} from '../services/routeSegmentService';
import './RouteSegmentsPage.css';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const MODE_COLORS = {
  BIKE: '#16a34a',
  CAR: '#2563eb',
  BUS: '#d97706',
  TRAIN: '#7c3aed',
};

const EMPTY_FORM = {
  tripId: '',
  order: 1,
  modeOfTravel: 'BIKE',
  startLat: '',
  startLng: '',
  startName: '',
  endLat: '',
  endLng: '',
  endName: '',
  distanceKm: '',
};

const BROAD_ADDRESS_TYPES = [
  'state_district',
  'county',
  'subdistrict',
  'district',
  'state',
  'country',
  'region',
  'taluk',
];

const coordKey = (lat, lng) => `${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}`;

const getBboxSpan = (bbox) => {
  if (!Array.isArray(bbox) || bbox.length !== 4) return 0;
  const [s, n, w, e] = bbox.map(Number);
  return Math.abs(n - s) + Math.abs(e - w);
};

// Detect huge administrative boundaries (districts, taluks, counties, states, countries)
const isBroadBoundary = (item) => {
  if (BROAD_ADDRESS_TYPES.includes(item.addresstype)) return true;
  if (BROAD_ADDRESS_TYPES.includes(item.type)) return true;
  if (
    item.category === 'boundary' &&
    item.type === 'administrative' &&
    getBboxSpan(item.boundingbox) > 0.45
  ) {
    return true;
  }
  return false;
};

const getPriorityTier = (item, queryLower) => {
  if (isBroadBoundary(item)) return 5;

  const nameMatch = (item.name || '').trim().toLowerCase() === queryLower;
  if (
    nameMatch &&
    item.category === 'place' &&
    ['city', 'town', 'municipality'].includes(item.type)
  ) {
    return 0;
  }
  if (nameMatch && item.category === 'place') return 1;
  if (item.category === 'place') return 2;
  if (item.category !== 'boundary') return 3;
  return 4;
};

const sortGeocodeResults = (items, query) => {
  const queryLower = query.trim().toLowerCase();
  return [...items].sort((a, b) => {
    const tierDiff = getPriorityTier(a, queryLower) - getPriorityTier(b, queryLower);
    if (tierDiff !== 0) return tierDiff;
    return (b.importance ?? 0) - (a.importance ?? 0);
  });
};

// Reverse-geocode lat/lng into a short readable place name using Nominatim
const fetchPlaceName = async (lat, lng) => {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=en&lat=${lat}&lon=${lng}`
    );
    if (!res.ok) return 'Unknown Location';
    const data = await res.json();
    const addr = data?.address || {};
    const shortName =
      addr.suburb ||
      addr.neighbourhood ||
      addr.village ||
      addr.town ||
      addr.city_district ||
      addr.city ||
      addr.county ||
      (data?.display_name ? data.display_name.split(',')[0] : null);
    return shortName || 'Unknown Location';
  } catch {
    return 'Unknown Location';
  }
};

export default function RouteSegmentsPage() {
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [trips, setTrips] = useState([]);
  const [segments, setSegments] = useState([]);
  const [placeNames, setPlaceNames] = useState({}); // { "lat,lng": "Place Name" }
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const [startQuery, setStartQuery] = useState('');
  const [endQuery, setEndQuery] = useState('');
  const [geoLoading, setGeoLoading] = useState({ start: false, end: false });
  const [searchResults, setSearchResults] = useState({ start: [], end: [] });
  const [geoStatus, setGeoStatus] = useState({ start: '', end: '' });
  const [routeInfo, setRouteInfo] = useState({ durationMin: null, isFallback: false });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filter segments by the currently selected Trip dropdown (if any)
  const filteredSegments = formData.tripId
    ? segments.filter((s) => Number(s.trip?.id) === Number(formData.tripId))
    : segments;

  const selectedTripTitle = trips.find(
    (t) => Number(t.id) === Number(formData.tripId)
  )?.title;

  const loadData = async () => {
    try {
      setLoading(true);
      const [tripsRes, segRes] = await Promise.all([
        getAllTrips(),
        getAllRouteSegments(),
      ]);

      const allTrips = Array.isArray(tripsRes.data)
        ? tripsRes.data
        : tripsRes.data?.data || [];

      const myTrips = currentUser?.id
        ? allTrips.filter((t) => Number(t.users?.id) === Number(currentUser.id))
        : allTrips;

      setTrips(myTrips);

      const allSegments = Array.isArray(segRes.data)
        ? segRes.data
        : segRes.data?.data || [];

      setSegments(allSegments);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load route segments.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Automatically resolve readable Start & End names for all loaded segments
  useEffect(() => {
    if (segments.length === 0) return;

    let cancelled = false;
    const resolveNames = async () => {
      const missingCoords = new Map();

      segments.forEach((seg) => {
        const sKey = coordKey(seg.startLat, seg.startLng);
        const eKey = coordKey(seg.endLat, seg.endLng);
        if (!placeNames[sKey]) missingCoords.set(sKey, [seg.startLat, seg.startLng]);
        if (!placeNames[eKey]) missingCoords.set(eKey, [seg.endLat, seg.endLng]);
      });

      if (missingCoords.size === 0) return;

      for (const [key, [lat, lng]] of missingCoords.entries()) {
        if (cancelled) return;
        const name = await fetchPlaceName(lat, lng);
        if (cancelled) return;
        setPlaceNames((prev) => ({ ...prev, [key]: name }));
      }
    };

    resolveNames();
    return () => {
      cancelled = true;
    };
  }, [segments]);

  // Init Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current).setView([12.9716, 77.5946], 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Draw active form segment OR filtered saved route segments using OSRM
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = layerGroupRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const hasStart = formData.startLat !== '' && formData.startLng !== '';
    const hasEnd = formData.endLat !== '' && formData.endLng !== '';

    let cancelled = false;

    // Case 1: User is currently creating/editing a segment in the form
    if (hasStart || hasEnd) {
      if (hasStart) {
        const startPt = [Number(formData.startLat), Number(formData.startLng)];
        const startMarker = L.marker(startPt, { draggable: true })
          .addTo(layer)
          .bindPopup('<b>Segment Start</b><br/>Drag to adjust')
          .on('click', () => map.flyTo(startPt, 16, { duration: 1 }));

        startMarker.on('dragend', (e) => {
          const pos = e.target.getLatLng();
          setFormData((prev) => ({
            ...prev,
            startLat: Number(pos.lat.toFixed(8)),
            startLng: Number(pos.lng.toFixed(8)),
          }));
        });

        if (!hasEnd) map.setView(startPt, Math.max(map.getZoom(), 12));
      }

      if (hasEnd) {
        const endPt = [Number(formData.endLat), Number(formData.endLng)];
        const endMarker = L.marker(endPt, { draggable: true })
          .addTo(layer)
          .bindPopup('<b>Segment End</b><br/>Drag to adjust')
          .on('click', () => map.flyTo(endPt, 16, { duration: 1 }));

        endMarker.on('dragend', (e) => {
          const pos = e.target.getLatLng();
          setFormData((prev) => ({
            ...prev,
            endLat: Number(pos.lat.toFixed(8)),
            endLng: Number(pos.lng.toFixed(8)),
          }));
        });

        if (!hasStart) map.setView(endPt, Math.max(map.getZoom(), 12));
      }

      if (hasStart && hasEnd) {
        fetchOsrmRoute(
          formData.startLat,
          formData.startLng,
          formData.endLat,
          formData.endLng
        ).then(({ coordinates, distanceKm, durationMin, isFallback }) => {
          if (cancelled) return;

          const line = L.polyline(coordinates, {
            color: isFallback ? '#6b7280' : MODE_COLORS[formData.modeOfTravel] || '#2563eb',
            weight: 4,
            dashArray: isFallback ? '6, 8' : null,
          }).addTo(layer);

          map.fitBounds(line.getBounds(), { padding: [40, 40] });
          setFormData((prev) => ({ ...prev, distanceKm }));
          setRouteInfo({ durationMin, isFallback });
        });
      }

      return () => {
        cancelled = true;
      };
    }

    // Case 2: Form coordinates empty -> draw ONLY the selected trip's saved segments
    setRouteInfo({ durationMin: null, isFallback: false });
    if (filteredSegments.length === 0) {
      map.setView([12.9716, 77.5946], 6);
      return;
    }

    const drawSavedSegments = async () => {
      const sorted = [...filteredSegments].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      const bounds = [];

      for (const seg of sorted) {
        const startPt = [Number(seg.startLat), Number(seg.startLng)];
        const endPt = [Number(seg.endLat), Number(seg.endLng)];
        const color = MODE_COLORS[seg.modeOfTravel] || '#2563eb';

        const startName = placeNames[coordKey(seg.startLat, seg.startLng)] || 'Start';
        const endName = placeNames[coordKey(seg.endLat, seg.endLng)] || 'End';

        L.marker(startPt)
          .addTo(layer)
          .bindPopup(`<b>Leg #${seg.order} Start: ${startName}</b><br/>${seg.trip?.title || ''} (${seg.modeOfTravel})`)
          .on('click', () => map.flyTo(startPt, 16, { duration: 1 }));

        L.marker(endPt)
          .addTo(layer)
          .bindPopup(`<b>Leg #${seg.order} End: ${endName}</b><br/>${seg.distanceKm} km`)
          .on('click', () => map.flyTo(endPt, 16, { duration: 1 }));

        const { coordinates, isFallback } = await fetchOsrmRoute(
          seg.startLat,
          seg.startLng,
          seg.endLat,
          seg.endLng
        );
        if (cancelled) return;

        const line = L.polyline(coordinates, {
          color: isFallback ? '#6b7280' : color,
          weight: 4,
          dashArray: isFallback ? '6, 8' : null,
        }).addTo(layer);

        bounds.push(line.getBounds());
      }

      if (!cancelled && bounds.length > 0) {
        const combined = bounds.reduce((acc, b) => acc.extend(b));
        map.fitBounds(combined, { padding: [40, 40] });
      }
    };

    drawSavedSegments();

    return () => {
      cancelled = true;
    };
  }, [
    formData.tripId,
    formData.startLat,
    formData.startLng,
    formData.endLat,
    formData.endLng,
    formData.modeOfTravel,
    segments,
    placeNames,
  ]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const applyGeocodeChoice = (type, item, fallbackLabel = '') => {
    const lat = Number(parseFloat(item.lat).toFixed(8));
    const lng = Number(parseFloat(item.lon).toFixed(8));
    const shortLabel =
      item.name || item.display_name?.split(',')[0] || fallbackLabel;

    setPlaceNames((prev) => ({ ...prev, [coordKey(lat, lng)]: shortLabel }));

    setFormData((prev) => ({
      ...prev,
      ...(type === 'start'
        ? { startLat: lat, startLng: lng,startName: shortLabel }
        : { endLat: lat, endLng: lng,endName: shortLabel }),
    }));
  };

  const geocodePlace = async (type) => {
    const query = (type === 'start' ? startQuery : endQuery).trim();
    if (!query) return;

    setError('');
    setGeoLoading((prev) => ({ ...prev, [type]: true }));
    setSearchResults((prev) => ({ ...prev, [type]: [] }));
    setGeoStatus((prev) => ({ ...prev, [type]: 'Searching...' }));

    try {
      const primaryUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=15&dedupe=0&addressdetails=1&countrycodes=in&accept-language=en&q=${encodeURIComponent(
        query
      )}`;
      const res = await fetch(primaryUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      // If only broad district/state boundaries came back, run a structured city query
      const hasSpecificMatch = data.some((item) => !isBroadBoundary(item));
      if (!hasSpecificMatch) {
        await new Promise((r) => setTimeout(r, 1100)); // respect 1 req/sec Nominatim policy
        const cityUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=10&dedupe=0&addressdetails=1&countrycodes=in&accept-language=en&city=${encodeURIComponent(
          query
        )}`;
        const cityRes = await fetch(cityUrl);
        if (cityRes.ok) {
          const cityData = await cityRes.json();
          const seen = new Set(data.map((d) => `${d.osm_type}_${d.osm_id}`));
          cityData.forEach((item) => {
            const key = `${item.osm_type}_${item.osm_id}`;
            if (!seen.has(key)) {
              seen.add(key);
              data.push(item);
            }
          });
        }
      }

      if (!data?.length) {
        setGeoStatus((prev) => ({ ...prev, [type]: '' }));
        setError(`Location not found for "${query}".`);
        return;
      }

      const sorted = sortGeocodeResults(data, query);
      console.log(`Nominatim matches for "${query}":`, sorted);

      const top = sorted[0];
      applyGeocodeChoice(type, top, query);
      setSearchResults((prev) => ({ ...prev, [type]: sorted.slice(0, 10) }));

      const topLabel = `${top.addresstype || top.type || 'place'}`;
      setGeoStatus((prev) => ({
        ...prev,
        [type]: isBroadBoundary(top)
          ? `Only broad boundary found (${topLabel}). Try "${query} city, Karnataka" or drag the pin.`
          : `Found ${sorted.length} match(es) — selected [${topLabel}] ${top.name || query}. Pick another below if needed:`,
      }));
    } catch (err) {
      console.error('Geocode failed:', err);
      setGeoStatus((prev) => ({ ...prev, [type]: '' }));
      setError('Failed to fetch coordinates. Check your connection.');
    } finally {
      setGeoLoading((prev) => ({ ...prev, [type]: false }));
    }
  };

  const handleSelectResult = (type, item) => {
    const fallback = (type === 'start' ? startQuery : endQuery).trim();
    applyGeocodeChoice(type, item, fallback);
    const label = item.addresstype || item.type || 'place';
    setGeoStatus((prev) => ({
      ...prev,
      [type]: `Selected [${label}] ${item.name || fallback}`,
    }));
    setSearchResults((prev) => ({ ...prev, [type]: [] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.tripId) {
      setError('Please select a trip.');
      return;
    }
const cleanName = (val) => {
      const trimmed = (val || '').trim();
      if (!trimmed || trimmed === 'Unknown Location' || trimmed === 'Loading...') return null;
      return trimmed.slice(0, 255);
    };
    const payload = {
      trip: { id: Number(formData.tripId) },
      order: Number(formData.order),
      modeOfTravel: formData.modeOfTravel,
      startLat: Number(formData.startLat),
      startName: cleanName(formData.startName) || cleanName(startQuery),
      startLng: Number(formData.startLng),
      endLat: Number(formData.endLat),
      endLng: Number(formData.endLng),
      endName: cleanName(formData.endName) || cleanName(endQuery),
      distanceKm: Number(formData.distanceKm)
    };

    try {
      setSaving(true);
      if (editingId) {
        await updateRouteSegment(editingId, payload);
        setSuccess('Route segment updated!');
      } else {
        await createRouteSegment(payload);
        setSuccess('Route segment created!');
      }

      setFormData({ ...EMPTY_FORM, tripId: formData.tripId });
      setStartQuery('');
      setEndQuery('');
      setSearchResults({ start: [], end: [] });
      setGeoStatus({ start: '', end: '' });
      setEditingId(null);
      setRouteInfo({ durationMin: null, isFallback: false });
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to save route segment.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (seg) => {
    setEditingId(seg.rid);
    setFormData({
      tripId: seg.trip?.id || '',
      order: seg.order ?? 1,
      modeOfTravel: seg.modeOfTravel || 'BIKE',
      startLat: seg.startLat ?? '',
      startName: seg.startName || '',
      startLng: seg.startLng ?? '',
      endLat: seg.endLat ?? '',
      endLng: seg.endLng ?? '',
      endName: seg.endName || '',
      distanceKm: seg.distanceKm ?? '',
    });
    setStartQuery(seg.startName || '');
    setEndQuery(seg.endName || '');
    setSearchResults({ start: [], end: [] });
    setGeoStatus({ start: '', end: '' });
    setError('');
    setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (rid) => {
    if (!window.confirm('Delete this route segment?')) return;
    try {
      await deleteRouteSegment(rid);
      setSegments((prev) => prev.filter((s) => s.rid !== rid));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete segment.');
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({ ...EMPTY_FORM, tripId: formData.tripId });
    setStartQuery('');
    setEndQuery('');
    setSearchResults({ start: [], end: [] });
    setGeoStatus({ start: '', end: '' });
    setRouteInfo({ durationMin: null, isFallback: false });
  };

  const focusOnPoint = (lat, lng, label) => {
    const map = mapInstanceRef.current;
    if (!map || lat === '' || lng === '') return;

    const pt = [Number(lat), Number(lng)];
    map.flyTo(pt, 16, { duration: 1.2 });

    if (label) {
      L.popup().setLatLng(pt).setContent(label).openOn(map);
    }
    window.scrollTo({ top: 150, behavior: 'smooth' });
  };

  const renderMatchPicker = (type) => {
    const status = geoStatus[type];
    const list = searchResults[type];
    if (!status && !list.length) return null;

    return (
      <div style={{ marginTop: '6px' }}>
        {status && (
          <small
            style={{
              display: 'block',
              marginBottom: list.length ? '4px' : 0,
              color: status.startsWith('Only broad') ? '#b45309' : '#4b5563',
              fontSize: '0.78rem',
            }}
          >
            {status}
          </small>
        )}
        {list.length > 0 && (
          <div
            style={{
              border: '1px solid #d1d5db',
              borderRadius: '8px',
              background: '#fff',
              maxHeight: '190px',
              overflowY: 'auto',
              boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
            }}
          >
            {list.map((item) => {
              const broad = isBroadBoundary(item);
              return (
                <button
                  key={`${item.osm_type}-${item.osm_id}-${item.place_id}`}
                  type="button"
                  onClick={() => handleSelectResult(type, item)}
                  style={{
                    display: 'block',
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1px solid #f3f4f6',
                    cursor: 'pointer',
                    fontSize: '0.82rem',
                    color: '#111827',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      marginRight: '6px',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      background: broad ? '#fef3c7' : '#dbeafe',
                      color: broad ? '#92400e' : '#1d4ed8',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                    }}
                  >
                    {item.addresstype || item.type || 'place'}
                  </span>
                  {item.display_name}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="segment-page">
      <TravelerNavbar />

      <div className="segment-container">
        <div className="segment-header">
          <div>
            <h2>{editingId ? 'Edit Route Segment' : 'Create Route Segment'}</h2>
            <p className="segment-subtitle">
              Break your trip into individual legs with mode of travel and coordinates.
            </p>
          </div>
          <Link to="/traveler/dashboard" className="btn-back-seg">
            &larr; Back to Dashboard
          </Link>
        </div>

        <div className="segment-card">
          {error && <div className="seg-alert-error">{error}</div>}
          {success && <div className="seg-alert-success">{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className="seg-grid-3">
              <div className="seg-group">
                <label htmlFor="tripId">Trip *</label>
                <select
                  id="tripId"
                  name="tripId"
                  value={formData.tripId}
                  onChange={handleChange}
                  required
                >
                  <option value="">-- Select Trip --</option>
                  {trips.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="seg-group">
                <label htmlFor="order">Segment Order *</label>
                <input
                  id="order"
                  name="order"
                  type="number"
                  min="1"
                  value={formData.order}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="seg-group">
                <label htmlFor="modeOfTravel">Mode of Travel *</label>
                <select
                  id="modeOfTravel"
                  name="modeOfTravel"
                  value={formData.modeOfTravel}
                  onChange={handleChange}
                  required
                >
                  <option value="BIKE">BIKE</option>
                  <option value="CAR">CAR</option>
                  <option value="BUS">BUS</option>
                  <option value="TRAIN">TRAIN</option>
                </select>
              </div>
            </div>

            <div className="seg-grid-2">
              <div className="seg-group">
                <label>Find Start Location (optional)</label>
                <div className="seg-locate-row">
                  <input
                    type="text"
                    placeholder="e.g. Kolar, Karnataka"
                    value={startQuery}
                    onChange={(e) => setStartQuery(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-locate-seg"
                    onClick={() => geocodePlace('start')}
                    disabled={geoLoading.start}
                  >
                    {geoLoading.start ? '...' : 'Locate'}
                  </button>
                </div>
                {renderMatchPicker('start')}
              </div>

              <div className="seg-group">
                <label>Find End Location (optional)</label>
                <div className="seg-locate-row">
                  <input
                    type="text"
                    placeholder="e.g. Mysuru"
                    value={endQuery}
                    onChange={(e) => setEndQuery(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-locate-seg"
                    onClick={() => geocodePlace('end')}
                    disabled={geoLoading.end}
                  >
                    {geoLoading.end ? '...' : 'Locate'}
                  </button>
                </div>
                {renderMatchPicker('end')}
              </div>
            </div>

            <div className="seg-grid-4">
              <div className="seg-group">
                <label htmlFor="startLat">Start Lat *</label>
                <input
                  id="startLat"
                  name="startLat"
                  type="number"
                  step="any"
                  value={formData.startLat}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="seg-group">
                <label htmlFor="startLng">Start Lng *</label>
                <input
                  id="startLng"
                  name="startLng"
                  type="number"
                  step="any"
                  value={formData.startLng}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="seg-group">
                <label htmlFor="endLat">End Lat *</label>
                <input
                  id="endLat"
                  name="endLat"
                  type="number"
                  step="any"
                  value={formData.endLat}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="seg-group">
                <label htmlFor="endLng">End Lng *</label>
                <input
                  id="endLng"
                  name="endLng"
                  type="number"
                  step="any"
                  value={formData.endLng}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="seg-map" ref={mapContainerRef} />

            {routeInfo.durationMin !== null && (
              <p style={{ fontSize: '0.85rem', color: '#4b5563', marginTop: '0.4rem' }}>
                Estimated driving time: <strong>{routeInfo.durationMin} min</strong>
                {routeInfo.isFallback && ' (straight-line estimate)'}
              </p>
            )}

            <div className="seg-bottom-row">
              <div className="seg-group seg-distance-box">
                <label htmlFor="distanceKm">Distance (km) *</label>
                <input
                  id="distanceKm"
                  name="distanceKm"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.distanceKm}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="seg-actions">
                {editingId && (
                  <button
                    type="button"
                    className="btn-cancel-seg"
                    onClick={handleCancelEdit}
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="btn-save-seg"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                    ? 'Update Segment'
                    : 'Add Segment'}
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="segment-card seg-list-card">
          <h3>
            {selectedTripTitle
              ? `Route Segments for "${selectedTripTitle}" (${filteredSegments.length})`
              : `Saved Route Segments (${filteredSegments.length})`}
          </h3>
          {loading ? (
            <p>Loading segments...</p>
          ) : filteredSegments.length === 0 ? (
            <p className="seg-empty">
              {selectedTripTitle
                ? `No route segments added for "${selectedTripTitle}" yet.`
                : 'No route segments added yet.'}
            </p>
          ) : (
            <div className="seg-table-wrapper">
              <table className="seg-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Trip</th>
                    <th>Mode</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Distance</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                    {filteredSegments.map((seg) => {
                                        const startName =
                                          seg.startName ||
                                          placeNames[coordKey(seg.startLat, seg.startLng)] ||
                                          'Loading...';
                                        const endName =
                                          seg.endName ||
                                          placeNames[coordKey(seg.endLat, seg.endLng)] ||
                                          'Loading...';

                    return (
                      <tr key={seg.rid}>
                        <td>{seg.order}</td>
                        <td>{seg.trip?.title || `Trip #${seg.trip?.id || '-'}`}</td>
                        <td>
                          <span className="mode-badge">{seg.modeOfTravel}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            <button
                              type="button"
                              className="btn-seg-edit"
                              style={{ alignSelf: 'flex-start' }}
                              onClick={() =>
                                focusOnPoint(
                                  seg.startLat,
                                  seg.startLng,
                                  `<b>Leg #${seg.order} Start: ${startName}</b> (${seg.modeOfTravel})`
                                )
                              }
                            >
                              📍 {startName}
                            </button>
                            <small style={{ color: '#6b7280' }}>
                              {seg.startLat}, {seg.startLng}
                            </small>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            <button
                              type="button"
                              className="btn-seg-edit"
                              style={{ alignSelf: 'flex-start' }}
                              onClick={() =>
                                focusOnPoint(
                                  seg.endLat,
                                  seg.endLng,
                                  `<b>Leg #${seg.order} End: ${endName}</b> (${seg.distanceKm} km)`
                                )
                              }
                            >
                              📍 {endName}
                            </button>
                            <small style={{ color: '#6b7280' }}>
                              {seg.endLat}, {seg.endLng}
                            </small>
                          </div>
                        </td>
                        <td>{seg.distanceKm} km</td>
                        <td>
                          <div className="seg-row-actions">
                            <button
                              type="button"
                              className="btn-seg-edit"
                              onClick={() => handleEdit(seg)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-seg-delete"
                              onClick={() => handleDelete(seg.rid)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
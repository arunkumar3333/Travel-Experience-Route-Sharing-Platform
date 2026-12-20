import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import TravelerNavbar from '../components/TravelerNavbar';
import { getAllRouteSegments } from '../services/routeSegmentService';
import {
  getAllWayPoints,
  createWayPoint,
  deleteWayPoint,
} from '../services/wayPointService';
import './WayPointsPage.css';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const EMPTY_FORM = {
  routeSegmentId: '',
  placeName: '',
  latitude: '',
  longitude: '',
  stopOrder: 1,
  notes: '',
  imageUrl: '',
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
  if (nameMatch && item.category !== 'boundary') return 1;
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

export default function WayPointsPage() {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const savedLayerRef = useRef(null);
  const activeMarkerRef = useRef(null);
  const fileInputRef = useRef(null);
  const lastAutoNameRef = useRef('');

  const [segments, setSegments] = useState([]);
  const [wayPoints, setWayPoints] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const [placeQuery, setPlaceQuery] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [geoStatus, setGeoStatus] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filter waypoints by selected Route Segment (if one is chosen)
  const filteredWayPoints = formData.routeSegmentId
    ? wayPoints.filter(
        (wp) =>
          Number(wp.routeSegment?.rid ?? wp.routeSegment?.id) ===
          Number(formData.routeSegmentId)
      )
    : wayPoints;

  const loadData = async () => {
    setLoading(true);
    setError('');

    // Fetch Route Segments independently so a waypoint error never blocks them
    try {
      const segRes = await getAllRouteSegments();
      const rawSeg = segRes?.data ?? segRes;
      const allSegments = Array.isArray(rawSeg)
        ? rawSeg
        : Array.isArray(rawSeg?.data)
        ? rawSeg.data
        : [];
      setSegments(allSegments);
    } catch (err) {
      console.error('Failed to fetch route segments:', err);
      setError(
        err.response?.data?.message ||
          'Failed to load route segments. Check console (F12) for details.'
      );
    }

    // Fetch WayPoints independently
    try {
      const wpRes = await getAllWayPoints();
      const rawWp = wpRes?.data ?? wpRes;
      const allWayPoints = Array.isArray(rawWp)
        ? rawWp
        : Array.isArray(rawWp?.data)
        ? rawWp.data
        : [];
      setWayPoints(allWayPoints);
    } catch (err) {
      console.error('Failed to fetch waypoints:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Init Leaflet map + click-to-pick coordinates + container size fix
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current).setView([12.9716, 77.5946], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    savedLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    map.on('click', (e) => {
      const lat = Number(e.latlng.lat.toFixed(8));
      const lng = Number(e.latlng.lng.toFixed(8));
      setFormData((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
      }));
    });

    return () => {
      clearTimeout(resizeTimer);
      if (activeMarkerRef.current) {
        activeMarkerRef.current.remove();
        activeMarkerRef.current = null;
      }
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Draw saved waypoints & connecting line (only refits view when segment or data changes)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = savedLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = [];

    const currentFiltered = formData.routeSegmentId
      ? wayPoints.filter(
          (wp) =>
            Number(wp.routeSegment?.rid ?? wp.routeSegment?.id) ===
            Number(formData.routeSegmentId)
        )
      : wayPoints;

    const sorted = [...currentFiltered].sort(
      (a, b) => (a.stopOrder ?? 0) - (b.stopOrder ?? 0)
    );

    sorted.forEach((wp) => {
      const lat = Number(wp.latitude);
      const lng = Number(wp.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

      const pt = [lat, lng];
      L.marker(pt)
        .addTo(layer)
        .bindPopup(
          `<b>#${wp.stopOrder}: ${wp.placeName}</b>${
            wp.notes ? `<br/>${wp.notes}` : ''
          }`
        )
        .on('click', () => map.flyTo(pt, 16, { duration: 1 }));
      bounds.push(pt);
    });

    if (bounds.length >= 2) {
      L.polyline(bounds, { color: '#7c3aed', weight: 3, dashArray: '6, 6' }).addTo(
        layer
      );
    }

    // If a segment is selected with no waypoints yet, show its start/end as context
    if (bounds.length === 0 && formData.routeSegmentId) {
      const selectedSeg = segments.find(
        (seg) => Number(seg.rid ?? seg.id) === Number(formData.routeSegmentId)
      );
      if (selectedSeg) {
        const sPt = [Number(selectedSeg.startLat), Number(selectedSeg.startLng)];
        const ePt = [Number(selectedSeg.endLat), Number(selectedSeg.endLng)];
        const hasStart = Number.isFinite(sPt[0]) && Number.isFinite(sPt[1]);
        const hasEnd = Number.isFinite(ePt[0]) && Number.isFinite(ePt[1]);

        if (hasStart) {
          L.circleMarker(sPt, {
            radius: 7,
            color: '#16a34a',
            fillColor: '#22c55e',
            fillOpacity: 0.75,
          })
            .addTo(layer)
            .bindPopup(`<b>Segment #${selectedSeg.order ?? ''} Start</b>`);
          bounds.push(sPt);
        }
        if (hasEnd) {
          L.circleMarker(ePt, {
            radius: 7,
            color: '#dc2626',
            fillColor: '#ef4444',
            fillOpacity: 0.75,
          })
            .addTo(layer)
            .bindPopup(`<b>Segment #${selectedSeg.order ?? ''} End</b>`);
          bounds.push(ePt);
        }
        if (hasStart && hasEnd) {
          L.polyline([sPt, ePt], {
            color: '#6b7280',
            weight: 2,
            dashArray: '5, 7',
          }).addTo(layer);
        }
      }
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 12);
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40] });
    }
  }, [formData.routeSegmentId, segments, wayPoints]);

  // Keep draggable active form marker synced without resetting the user's current zoom
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const hasCoords = formData.latitude !== '' && formData.longitude !== '';

    if (!hasCoords) {
      if (activeMarkerRef.current) {
        activeMarkerRef.current.remove();
        activeMarkerRef.current = null;
      }
      return;
    }

    const activePt = [Number(formData.latitude), Number(formData.longitude)];
    const popupHtml = `<b>New Stop:</b> ${formData.placeName || 'Drag to adjust'}`;

    if (activeMarkerRef.current) {
      activeMarkerRef.current.setLatLng(activePt);
      activeMarkerRef.current.setPopupContent(popupHtml);
    } else {
      const marker = L.marker(activePt, { draggable: true })
        .addTo(map)
        .bindPopup(popupHtml);

      marker.on('dragend', (e) => {
        const pos = e.target.getLatLng();
        setFormData((prev) => ({
          ...prev,
          latitude: Number(pos.lat.toFixed(8)),
          longitude: Number(pos.lng.toFixed(8)),
        }));
      });

      activeMarkerRef.current = marker;
    }
  }, [formData.latitude, formData.longitude, formData.placeName]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'placeName') {
      lastAutoNameRef.current = '';
    }
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Upload image file to Spring Boot FileUploadController (/api/upload)
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setUploadingImage(true);

    try {
      const uploadData = new FormData();
      uploadData.append('file', file);

      const res = await fetch('http://localhost:8080/api/upload', {
        method: 'POST',
        body: uploadData,
      });

      if (!res.ok) throw new Error('Upload failed');
      const data = await res.json();

      setFormData((prev) => ({ ...prev, imageUrl: data.url }));
      setSuccess('Image uploaded successfully!');
    } catch (err) {
      console.error(err);
      setError('Failed to upload image. Make sure the backend is running.');
    } finally {
      setUploadingImage(false);
    }
  };

  const applyGeocodeChoice = (item, fallbackLabel = '') => {
    const lat = Number(parseFloat(item.lat).toFixed(8));
    const lng = Number(parseFloat(item.lon).toFixed(8));
    const shortLabel =
      item.name || item.display_name?.split(',')[0] || fallbackLabel;

    const currentName = formData.placeName.trim();
    const shouldUpdateName =
      !currentName || currentName === lastAutoNameRef.current;

    if (shouldUpdateName) {
      lastAutoNameRef.current = shortLabel;
    }

    setFormData((prev) => ({
      ...prev,
      placeName: shouldUpdateName ? shortLabel : prev.placeName,
      latitude: lat,
      longitude: lng,
    }));

    if (mapInstanceRef.current) {
      const zoom = isBroadBoundary(item)
        ? 11
        : item.category === 'place'
        ? 13
        : 16;
      mapInstanceRef.current.flyTo([lat, lng], zoom, { duration: 1 });
    }
  };

  const geocodePlace = async () => {
    const query = placeQuery.trim();
    if (!query) return;

    setError('');
    setGeoLoading(true);
    setSearchResults([]);
    setGeoStatus('Searching...');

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
        setGeoStatus('');
        setError(`Location not found for "${query}".`);
        return;
      }

      const sorted = sortGeocodeResults(data, query);
      console.log(`Nominatim matches for "${query}":`, sorted);

      const top = sorted[0];
      applyGeocodeChoice(top, query);
      setSearchResults(sorted.slice(0, 10));

      const topLabel = `${top.addresstype || top.type || 'place'}`;
      setGeoStatus(
        isBroadBoundary(top)
          ? `Only broad boundary found (${topLabel}). Try "${query} city, Karnataka" or drag the pin.`
          : `Found ${sorted.length} match(es) — selected [${topLabel}] ${top.name || query}. Pick another below if needed:`
      );
    } catch (err) {
      console.error('Geocode failed:', err);
      setGeoStatus('');
      setError('Failed to fetch coordinates. Check your connection.');
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSelectResult = (item) => {
    const fallback = placeQuery.trim();
    applyGeocodeChoice(item, fallback);
    const label = item.addresstype || item.type || 'place';
    setGeoStatus(`Selected [${label}] ${item.name || fallback}`);
    setSearchResults([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.routeSegmentId) {
      setError('Please select a route segment.');
      return;
    }

    const payload = {
      routeSegment: { rid: Number(formData.routeSegmentId) },
      placeName: formData.placeName.trim(),
      latitude: Number(formData.latitude),
      longitude: Number(formData.longitude),
      stopOrder: Number(formData.stopOrder),
      notes: formData.notes.trim() || null,
      imageUrl: formData.imageUrl || null,
    };

    try {
      setSaving(true);
      await createWayPoint(payload);
      setSuccess('Waypoint added!');
      setFormData({
        ...EMPTY_FORM,
        routeSegmentId: formData.routeSegmentId,
        stopOrder: Number(formData.stopOrder) + 1,
      });
      setPlaceQuery('');
      setSearchResults([]);
      setGeoStatus('');
      lastAutoNameRef.current = '';
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save waypoint.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this waypoint?')) return;
    try {
      await deleteWayPoint(id);
      setWayPoints((prev) => prev.filter((wp) => wp.id !== id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete waypoint.');
    }
  };

  const focusOnPoint = (wp) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const pt = [Number(wp.latitude), Number(wp.longitude)];
    map.flyTo(pt, 16, { duration: 1.2 });
    L.popup()
      .setLatLng(pt)
      .setContent(`<b>#${wp.stopOrder}: ${wp.placeName}</b>`)
      .openOn(map);
    window.scrollTo({ top: 150, behavior: 'smooth' });
  };

  const renderMatchPicker = () => {
    if (!geoStatus && !searchResults.length) return null;

    return (
      <div style={{ marginTop: '6px' }}>
        {geoStatus && (
          <small
            style={{
              display: 'block',
              marginBottom: searchResults.length ? '4px' : 0,
              color: geoStatus.startsWith('Only broad') ? '#b45309' : '#4b5563',
              fontSize: '0.78rem',
            }}
          >
            {geoStatus}
          </small>
        )}
        {searchResults.length > 0 && (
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
            {searchResults.map((item) => {
              const broad = isBroadBoundary(item);
              return (
                <button
                  key={`${item.osm_type}-${item.osm_id}-${item.place_id}`}
                  type="button"
                  onClick={() => handleSelectResult(item)}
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

  const sortedTableWayPoints = [...filteredWayPoints].sort(
    (a, b) => (a.stopOrder ?? 0) - (b.stopOrder ?? 0)
  );

  return (
    <div className="wp-page">
      <TravelerNavbar />

      <div className="wp-container">
        <div className="wp-header">
          <div>
            <h2>Manage Waypoints</h2>
            <p className="wp-subtitle">
              Add stops, viewpoints, or landmarks along any route segment. Click the map or drag the pin to set exact coordinates.
            </p>
          </div>
          <Link to="/traveler/dashboard" className="btn-back-wp">
            &larr; Back to Dashboard
          </Link>
        </div>

        <div className="wp-card">
          {error && <div className="wp-alert-error">{error}</div>}
          {success && <div className="wp-alert-success">{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className="wp-grid-3">
              <div className="wp-group">
                <label htmlFor="routeSegmentId">Route Segment *</label>
                <select
                  id="routeSegmentId"
                  name="routeSegmentId"
                  value={formData.routeSegmentId}
                  onChange={handleChange}
                  required
                >
                  <option value="">
                    {segments.length === 0
                      ? '-- No Route Segments Found --'
                      : '-- Select Segment --'}
                  </option>
                  {segments.map((seg) => {
                    const segId = seg.rid ?? seg.id;
                    return (
                      <option key={segId} value={segId}>
                        #{seg.order ?? segId} –{' '}
                        {seg.trip?.title || `Trip ${seg.trip?.id || '-'}`} (
                        {seg.modeOfTravel})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="wp-group">
                <label htmlFor="placeName">Place Name *</label>
                <input
                  id="placeName"
                  name="placeName"
                  type="text"
                  placeholder="e.g. Subramanya Temple"
                  value={formData.placeName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="wp-group">
                <label htmlFor="stopOrder">Stop Order *</label>
                <input
                  id="stopOrder"
                  name="stopOrder"
                  type="number"
                  min="1"
                  value={formData.stopOrder}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="wp-group">
              <label>Find Location by Name (optional)</label>
              <div className="wp-locate-row">
                <input
                  type="text"
                  placeholder="e.g. Kukke Subramanya Temple, Karnataka"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      geocodePlace();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn-locate-wp"
                  onClick={geocodePlace}
                  disabled={geoLoading}
                >
                  {geoLoading ? '...' : 'Locate'}
                </button>
              </div>
              {renderMatchPicker()}
            </div>

            <div className="wp-grid-2">
              <div className="wp-group">
                <label htmlFor="latitude">Latitude *</label>
                <input
                  id="latitude"
                  name="latitude"
                  type="number"
                  step="any"
                  value={formData.latitude}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="wp-group">
                <label htmlFor="longitude">Longitude *</label>
                <input
                  id="longitude"
                  name="longitude"
                  type="number"
                  step="any"
                  value={formData.longitude}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="wp-grid-2">
              <div className="wp-group">
                <label htmlFor="notes">Notes (optional)</label>
                <input
                  id="notes"
                  name="notes"
                  type="text"
                  placeholder="Best viewpoint, food stop, parking info..."
                  value={formData.notes}
                  onChange={handleChange}
                />
              </div>

              <div className="wp-group">
                <label htmlFor="imageFile">Upload Image</label>
                <input
                  ref={fileInputRef}
                  id="imageFile"
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                />
                {uploadingImage && (
                  <small style={{ color: '#2563eb', marginTop: '4px' }}>
                    Uploading image...
                  </small>
                )}
                {formData.imageUrl && (
                  <img
                    src={formData.imageUrl}
                    alt="Preview"
                    style={{
                      marginTop: '8px',
                      height: '70px',
                      width: '110px',
                      objectFit: 'cover',
                      borderRadius: '6px',
                      border: '1px solid #d1d5db',
                    }}
                  />
                )}
              </div>
            </div>

            <div className="wp-map" ref={mapContainerRef} />

            <div className="wp-actions">
              <button
                type="submit"
                className="btn-save-wp"
                disabled={saving || uploadingImage}
              >
                {saving ? 'Saving...' : 'Add Waypoint'}
              </button>
            </div>
          </form>
        </div>

        <div className="wp-card wp-list-card">
          <h3>Saved Waypoints ({sortedTableWayPoints.length})</h3>
          {loading ? (
            <p>Loading waypoints...</p>
          ) : sortedTableWayPoints.length === 0 ? (
            <p className="wp-empty">No waypoints added yet.</p>
          ) : (
            <div className="wp-table-wrapper">
              <table className="wp-table">
                <thead>
                  <tr>
                    <th>Stop #</th>
                    <th>Segment</th>
                    <th>Place Name</th>
                    <th>Photo</th>
                    <th>Coordinates</th>
                    <th>Notes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedTableWayPoints.map((wp) => (
                    <tr key={wp.id}>
                      <td>{wp.stopOrder}</td>
                      <td>
                        #{wp.routeSegment?.order || wp.routeSegment?.rid || '-'}{' '}
                        ({wp.routeSegment?.modeOfTravel || ''})
                      </td>
                      <td>
                        <strong>{wp.placeName}</strong>
                      </td>
                      <td>
                        {wp.imageUrl ? (
                          <img
                            src={wp.imageUrl}
                            alt={wp.placeName}
                            style={{
                              height: '42px',
                              width: '60px',
                              objectFit: 'cover',
                              borderRadius: '6px',
                            }}
                          />
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-wp-zoom"
                          onClick={() => focusOnPoint(wp)}
                        >
                          📍 Zoom
                        </button>{' '}
                        {wp.latitude}, {wp.longitude}
                      </td>
                      <td>{wp.notes || '-'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-wp-delete"
                          onClick={() => handleDelete(wp.id)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
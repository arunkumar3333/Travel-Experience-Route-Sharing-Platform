import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import TravelerNavbar from '../components/TravelerNavbar';
import { createTrip } from '../services/tripService';
import api from '../services/api';
import './CreateTripPage.css';

// Fix default Leaflet marker icons with Vite
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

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

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
  } catch {
    return null;
  }
};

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

// Haversine formula to estimate distance (km) between two coordinates
function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

const updateCoordState = (prev, type, lat, lng) => {
  const updated = {
    ...prev,
    ...(type === 'start'
      ? { startLat: lat, startLng: lng }
      : { endLat: lat, endLng: lng }),
  };

  if (
    updated.startLat !== null &&
    updated.startLng !== null &&
    updated.endLat !== null &&
    updated.endLng !== null
  ) {
    updated.totalDistanceKm = calculateDistanceKm(
      updated.startLat,
      updated.startLng,
      updated.endLat,
      updated.endLng
    );
  }

  return updated;
};

export default function CreateTripPage() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const formCoordsRef = useRef({
    startLat: null,
    startLng: null,
    endLat: null,
    endLng: null,
  });

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    startLocation: '',
    endLocation: '',
    startLat: null,
    startLng: null,
    endLat: null,
    endLng: null,
    totalDistanceKm: '',
    totalCost: '',
    currency: 'INR',
  });

  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [geoLoading, setGeoLoading] = useState({ start: false, end: false });
  const [searchResults, setSearchResults] = useState({ start: [], end: [] });
  const [geoStatus, setGeoStatus] = useState({ start: '', end: '' });
  const [geoError, setGeoError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Keep latest coordinates available to map click handler and geocode picker
  useEffect(() => {
    formCoordsRef.current = {
      startLat: formData.startLat,
      startLng: formData.startLng,
      endLat: formData.endLat,
      endLng: formData.endLng,
    };
  }, [formData.startLat, formData.startLng, formData.endLat, formData.endLng]);

  // Clean up object URL when cover preview changes or component unmounts
  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current).setView([20.5937, 78.9629], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    // Click map to drop a missing pin (Start first, then End). Once both exist, drag to adjust.
    map.on('click', (e) => {
      const { startLat, startLng, endLat, endLng } = formCoordsRef.current;
      const hasStart = startLat !== null && startLng !== null;
      const hasEnd = endLat !== null && endLng !== null;
      if (hasStart && hasEnd) return;

      const lat = Number(e.latlng.lat.toFixed(7));
      const lng = Number(e.latlng.lng.toFixed(7));
      const target = !hasStart ? 'start' : 'end';

      setFormData((prev) => updateCoordState(prev, target, lat, lng));
    });

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Update draggable markers & straight-line overview without resetting user's zoom
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const points = [];

    if (formData.startLat !== null && formData.startLng !== null) {
      const startPt = [formData.startLat, formData.startLng];
      const startMarker = L.marker(startPt, { draggable: true })
        .addTo(layer)
        .bindPopup(
          `<b>Start:</b> ${formData.startLocation || 'Trip Start'}<br/><small>Drag to adjust</small>`
        )
        .on('click', () => map.flyTo(startPt, 15, { duration: 1 }));

      startMarker.on('dragend', (e) => {
        const pos = e.target.getLatLng();
        setFormData((prev) =>
          updateCoordState(
            prev,
            'start',
            Number(pos.lat.toFixed(7)),
            Number(pos.lng.toFixed(7))
          )
        );
      });

      points.push(startPt);
    }

    if (formData.endLat !== null && formData.endLng !== null) {
      const endPt = [formData.endLat, formData.endLng];
      const endMarker = L.marker(endPt, { draggable: true })
        .addTo(layer)
        .bindPopup(
          `<b>End:</b> ${formData.endLocation || 'Trip End'}<br/><small>Drag to adjust</small>`
        )
        .on('click', () => map.flyTo(endPt, 15, { duration: 1 }));

      endMarker.on('dragend', (e) => {
        const pos = e.target.getLatLng();
        setFormData((prev) =>
          updateCoordState(
            prev,
            'end',
            Number(pos.lat.toFixed(7)),
            Number(pos.lng.toFixed(7))
          )
        );
      });

      points.push(endPt);
    }

    if (points.length === 2) {
      // Remove dashArray if you prefer a solid straight line
      L.polyline(points, {
        color: '#2563eb',
        weight: 4,
        dashArray: '8, 8',
      }).addTo(layer);
    }
  }, [
    formData.startLat,
    formData.startLng,
    formData.endLat,
    formData.endLng,
    formData.startLocation,
    formData.endLocation,
  ]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'startLocation') {
      setSearchResults((prev) => ({ ...prev, start: [] }));
      setGeoStatus((prev) => ({ ...prev, start: '' }));
    } else if (name === 'endLocation') {
      setSearchResults((prev) => ({ ...prev, end: [] }));
      setGeoStatus((prev) => ({ ...prev, end: '' }));
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'startLocation' ? { startLat: null, startLng: null } : {}),
      ...(name === 'endLocation' ? { endLat: null, endLng: null } : {}),
    }));
  };

  const handleCoverFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const applyGeocodeChoice = (type, item) => {
    const lat = Number(parseFloat(item.lat).toFixed(7));
    const lng = Number(parseFloat(item.lon).toFixed(7));

    setFormData((prev) => updateCoordState(prev, type, lat, lng));

    const map = mapInstanceRef.current;
    if (!map) return;

    const { startLat, startLng, endLat, endLng } = formCoordsRef.current;
    const otherPt =
      type === 'start'
        ? endLat !== null && endLng !== null
          ? [endLat, endLng]
          : null
        : startLat !== null && startLng !== null
        ? [startLat, startLng]
        : null;

    if (otherPt) {
      map.fitBounds(L.latLngBounds([[lat, lng], otherPt]), { padding: [40, 40] });
    } else {
      const zoom = isBroadBoundary(item)
        ? 11
        : item.category === 'place'
        ? 13
        : 16;
      map.flyTo([lat, lng], zoom, { duration: 0.8 });
    }
  };

  // Fetch coordinates from Nominatim (OpenStreetMap)
  const geocodePlace = async (type) => {
    const query =
      type === 'start'
        ? formData.startLocation.trim()
        : formData.endLocation.trim();
    if (!query) return;

    setGeoError('');
    setGeoLoading((prev) => ({ ...prev, [type]: true }));
    setSearchResults((prev) => ({ ...prev, [type]: [] }));
    setGeoStatus((prev) => ({ ...prev, [type]: 'Searching...' }));

    try {
      // Remove &countrycodes=in if you want worldwide searches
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
        setGeoError(
          `Could not find coordinates for "${query}". Try a more specific place name.`
        );
        return;
      }

      const sorted = sortGeocodeResults(data, query);
      console.log(`Nominatim matches for "${query}":`, sorted);

      const top = sorted[0];
      applyGeocodeChoice(type, top);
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
      setGeoError(
        'Failed to fetch coordinates. Check your internet connection.'
      );
    } finally {
      setGeoLoading((prev) => ({ ...prev, [type]: false }));
    }
  };

  const handleSelectResult = (type, item) => {
    const fallback =
      type === 'start'
        ? formData.startLocation.trim()
        : formData.endLocation.trim();
    applyGeocodeChoice(type, item);
    const label = item.addresstype || item.type || 'place';
    setGeoStatus((prev) => ({
      ...prev,
      [type]: `Selected [${label}] ${item.name || fallback}`,
    }));
    setSearchResults((prev) => ({ ...prev, [type]: [] }));
  };

  // Upload image file to Spring Boot FileUploadController (/api/upload)
  const uploadImage = async (file) => {
    const imgData = new FormData();
    imgData.append('file', file);

    const res = await api.post('/upload', imgData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    return res.data?.url || null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!currentUser?.id) {
      setError('You must be logged in to create a trip.');
      return;
    }

    if (
      formData.startLat === null ||
      formData.startLng === null ||
      formData.endLat === null ||
      formData.endLng === null
    ) {
      setError(
        'Please locate both Start and End locations on the map before publishing.'
      );
      return;
    }

    try {
      let uploadedCoverUrl = null;

      if (coverFile) {
        setUploadingImage(true);
        uploadedCoverUrl = await uploadImage(coverFile);
        setUploadingImage(false);
      }

      const payload = {
        users: { id: currentUser.id },
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        coverImageUrl: uploadedCoverUrl,
        startLocation: formData.startLocation.trim(),
        endLocation: formData.endLocation.trim(),
        startLat: formData.startLat,
        startLng: formData.startLng,
        endLat: formData.endLat,
        endLng: formData.endLng,
        totalDistanceKm:
          formData.totalDistanceKm !== ''
            ? Number(formData.totalDistanceKm)
            : null,
        totalCost: Number(formData.totalCost),
        currency: formData.currency || 'INR',
      };

      setLoading(true);
      await createTrip(payload);
      setSuccess('Trip created successfully!');
      setTimeout(() => navigate('/traveler/dashboard'), 1000);
    } catch (err) {
      setUploadingImage(false);
      setError(
        err.response?.data?.message ||
          err.response?.data ||
          err.message ||
          'Failed to create trip. Please check all required fields.'
      );
    } finally {
      setLoading(false);
    }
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
    <div className="create-trip-page">
      <TravelerNavbar />

      <div className="create-trip-container">
        <div className="create-trip-header">
          <div>
            <h2>Create New Trip</h2>
            <p className="create-trip-subtitle">
              Enter your start and destination places, click Locate to pin them,
              or drag the markers to adjust.
            </p>
          </div>
          <Link to="/traveler/dashboard" className="btn-secondary-trip">
            &larr; Back to Dashboard
          </Link>
        </div>

        <div className="create-trip-card">
          {error && <div className="alert-error">{error}</div>}
          {geoError && <div className="alert-error">{geoError}</div>}
          {success && <div className="alert-success">{success}</div>}

          <form onSubmit={handleSubmit}>
            {/* Trip Details */}
            <div className="form-section">
              <div className="form-section-title">Trip Details</div>

              <div className="form-group">
                <label htmlFor="title">
                  Title <span className="required-star">*</span>
                </label>
                <input
                  id="title"
                  name="title"
                  type="text"
                  maxLength={200}
                  placeholder="e.g., Bengaluru to Coorg Weekend Ride"
                  value={formData.title}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  placeholder="Describe your travel experience, highlights, and tips..."
                  value={formData.description}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="coverImageFile">Cover Image</label>
                <input
                  id="coverImageFile"
                  type="file"
                  accept="image/*"
                  onChange={handleCoverFileChange}
                  className="file-input"
                />
                {coverPreview && (
                  <div className="cover-preview">
                    <img src={coverPreview} alt="Cover preview" />
                  </div>
                )}
              </div>
            </div>

            {/* Route & Leaflet Map */}
            <div className="form-section">
              <div className="form-section-title">Route & Map</div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label htmlFor="startLocation">
                    Start Location <span className="required-star">*</span>
                  </label>
                  <div className="location-input-row">
                    <input
                      id="startLocation"
                      name="startLocation"
                      type="text"
                      maxLength={150}
                      placeholder="e.g., Bengaluru"
                      value={formData.startLocation}
                      onChange={handleChange}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          geocodePlace('start');
                        }
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="btn-locate"
                      onClick={() => geocodePlace('start')}
                      disabled={geoLoading.start}
                    >
                      {geoLoading.start ? '...' : 'Locate'}
                    </button>
                  </div>
                  {renderMatchPicker('start')}
                  {formData.startLat !== null && (
                    <small className="coord-badge">
                      Pinned: {formData.startLat}, {formData.startLng} (drag pin to adjust)
                    </small>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="endLocation">
                    End Location <span className="required-star">*</span>
                  </label>
                  <div className="location-input-row">
                    <input
                      id="endLocation"
                      name="endLocation"
                      type="text"
                      maxLength={150}
                      placeholder="e.g., Madikeri, Coorg"
                      value={formData.endLocation}
                      onChange={handleChange}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          geocodePlace('end');
                        }
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="btn-locate"
                      onClick={() => geocodePlace('end')}
                      disabled={geoLoading.end}
                    >
                      {geoLoading.end ? '...' : 'Locate'}
                    </button>
                  </div>
                  {renderMatchPicker('end')}
                  {formData.endLat !== null && (
                    <small className="coord-badge">
                      Pinned: {formData.endLat}, {formData.endLng} (drag pin to adjust)
                    </small>
                  )}
                </div>
              </div>

              <div ref={mapContainerRef} className="leaflet-map-box" />
              <small
                style={{
                  display: 'block',
                  marginTop: '6px',
                  color: '#6b7280',
                  fontSize: '0.8rem',
                }}
              >
                Tip: Click Locate to search, pick another match below if needed,
                click the map to drop a missing pin, or drag either marker to adjust.
                (Straight-line overview — add route segments later for the full road route.)
              </small>
            </div>

            {/* Distance & Budget */}
            <div className="form-section">
              <div className="form-section-title">Distance & Budget</div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label htmlFor="totalCost">
                    Total Cost <span className="required-star">*</span>
                  </label>
                  <input
                    id="totalCost"
                    name="totalCost"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g., 8500.00"
                    value={formData.totalCost}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="currency">Currency</label>
                  <select
                    id="currency"
                    name="currency"
                    value={formData.currency}
                    onChange={handleChange}
                  >
                    <option value="INR">INR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="totalDistanceKm">Distance (km)</label>
                  <input
                    id="totalDistanceKm"
                    name="totalDistanceKm"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Auto-calculated"
                    value={formData.totalDistanceKm}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>

            <div className="form-actions">
              <Link to="/traveler/dashboard" className="btn-secondary-trip">
                Cancel
              </Link>
              <button
                type="submit"
                className="btn-primary-trip"
                disabled={loading || uploadingImage}
              >
                {uploadingImage
                  ? 'Uploading image...'
                  : loading
                  ? 'Saving Trip...'
                  : 'Publish Trip'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
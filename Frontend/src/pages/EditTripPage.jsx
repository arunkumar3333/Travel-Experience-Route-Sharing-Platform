import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import TravelerNavbar from '../components/TravelerNavbar';
import { getTripById, updateTrip } from '../services/tripService';
import api from '../services/api';
import './CreateTripPage.css';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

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

export default function EditTripPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    coverImageUrl: '',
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
  const [geoError, setGeoError] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Load existing trip data
  useEffect(() => {
    const loadTrip = async () => {
      try {
        setPageLoading(true);
        const res = await getTripById(id);
        const trip = res.data?.data || res.data;

        setFormData({
          title: trip.title || '',
          description: trip.description || '',
          coverImageUrl: trip.coverImageUrl || '',
          startLocation: trip.startLocation || '',
          endLocation: trip.endLocation || '',
          startLat: trip.startLat ?? null,
          startLng: trip.startLng ?? null,
          endLat: trip.endLat ?? null,
          endLng: trip.endLng ?? null,
          totalDistanceKm: trip.totalDistanceKm ?? '',
          totalCost: trip.totalCost ?? '',
          currency: trip.currency || 'INR',
        });

        if (trip.coverImageUrl) {
          setCoverPreview(trip.coverImageUrl);
        }
      } catch (err) {
        setError(
          err.response?.data?.message || 'Failed to load trip details.'
        );
      } finally {
        setPageLoading(false);
      }
    };

    loadTrip();
  }, [id]);

  // Initialize Leaflet map once loading finishes
  useEffect(() => {
    if (pageLoading || !mapContainerRef.current || mapInstanceRef.current)
      return;

    const map = L.map(mapContainerRef.current).setView([20.5937, 78.9629], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [pageLoading]);

  // Update markers & route line
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const points = [];

    if (formData.startLat !== null && formData.startLng !== null) {
      const startPt = [formData.startLat, formData.startLng];
      L.marker(startPt)
        .addTo(layer)
        .bindPopup(`<b>Start:</b> ${formData.startLocation}`);
      points.push(startPt);
    }

    if (formData.endLat !== null && formData.endLng !== null) {
      const endPt = [formData.endLat, formData.endLng];
      L.marker(endPt)
        .addTo(layer)
        .bindPopup(`<b>End:</b> ${formData.endLocation}`);
      points.push(endPt);
    }

    if (points.length === 2) {
      L.polyline(points, { color: '#2563eb', weight: 4 }).addTo(layer);
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
    } else if (points.length === 1) {
      map.setView(points[0], 10);
    }
  }, [
    formData.startLat,
    formData.startLng,
    formData.endLat,
    formData.endLng,
    formData.startLocation,
    formData.endLocation,
    pageLoading,
  ]);

  const handleChange = (e) => {
    const { name, value } = e.target;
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

  const geocodePlace = async (type) => {
    const query =
      type === 'start'
        ? formData.startLocation.trim()
        : formData.endLocation.trim();
    if (!query) return;

    setGeoError('');
    setGeoLoading((prev) => ({ ...prev, [type]: true }));

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          query
        )}`
      );
      const data = await res.json();

      if (!data || data.length === 0) {
        setGeoError(
          `Could not find coordinates for "${query}". Try a more specific place name.`
        );
        return;
      }

      const lat = Number(parseFloat(data[0].lat).toFixed(7));
      const lng = Number(parseFloat(data[0].lon).toFixed(7));

      setFormData((prev) => {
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
      });
    } catch {
      setGeoError(
        'Failed to fetch coordinates. Check your internet connection.'
      );
    } finally {
      setGeoLoading((prev) => ({ ...prev, [type]: false }));
    }
  };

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

    if (
      formData.startLat === null ||
      formData.startLng === null ||
      formData.endLat === null ||
      formData.endLng === null
    ) {
      setError('Please locate both Start and End locations on the map.');
      return;
    }

    try {
      let finalCoverUrl = formData.coverImageUrl || null;

      if (coverFile) {
        setUploadingImage(true);
        finalCoverUrl = await uploadImage(coverFile);
        setUploadingImage(false);
      }

      const payload = {
        users: currentUser?.id ? { id: currentUser.id } : undefined,
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        coverImageUrl: finalCoverUrl,
        startLocation: formData.startLocation.trim(),
        endLocation: formData.endLocation.trim(),
        startLat: formData.startLat,
        startLng: formData.startLng,
        endLat: formData.endLat,
        endLng: formData.endLng,
        totalDistanceKm: formData.totalDistanceKm
          ? Number(formData.totalDistanceKm)
          : null,
        totalCost: Number(formData.totalCost),
        currency: formData.currency || 'INR',
      };

      setSaving(true);
      await updateTrip(id, payload);
      setSuccess('Trip updated successfully!');
      setTimeout(() => navigate('/traveler/dashboard'), 900);
    } catch (err) {
      setUploadingImage(false);
      setError(
        err.response?.data?.message ||
          err.response?.data ||
          err.message ||
          'Failed to update trip.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="create-trip-page">
      <TravelerNavbar />

      <div className="create-trip-container">
        <div className="create-trip-header">
          <div>
            <h2>Edit Trip</h2>
            <p className="create-trip-subtitle">
              Update your trip details, route, or cover image.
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

          {pageLoading ? (
            <p>Loading trip...</p>
          ) : (
            <form onSubmit={handleSubmit}>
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
                        value={formData.startLocation}
                        onChange={handleChange}
                        onBlur={() => geocodePlace('start')}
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
                    {formData.startLat !== null && (
                      <small className="coord-badge">
                        Found: {formData.startLat}, {formData.startLng}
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
                        value={formData.endLocation}
                        onChange={handleChange}
                        onBlur={() => geocodePlace('end')}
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
                    {formData.endLat !== null && (
                      <small className="coord-badge">
                        Found: {formData.endLat}, {formData.endLng}
                      </small>
                    )}
                  </div>
                </div>

                <div ref={mapContainerRef} className="leaflet-map-box" />
              </div>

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
                  disabled={saving || uploadingImage}
                >
                  {uploadingImage
                    ? 'Uploading image...'
                    : saving
                    ? 'Updating...'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
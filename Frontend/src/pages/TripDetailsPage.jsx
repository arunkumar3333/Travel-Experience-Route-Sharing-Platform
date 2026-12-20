import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import TravelerNavbar from '../components/TravelerNavbar';
import { getTripById, deleteTrip } from '../services/tripService';
import { getAllRouteSegments } from '../services/routeSegmentService';
import { fetchOsrmRoute } from '../utils/osrm';
import './TripDetailsPage.css';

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

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
  } catch {
    return null;
  }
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

export default function TripDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  const [trip, setTrip] = useState(null);
  const [segments, setSegments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load trip and its route segments together so the map doesn't flash a straight line first
  useEffect(() => {
    let cancelled = false;

    const loadTripAndSegments = async () => {
      setLoading(true);
      setError('');
      setTrip(null);
      setSegments([]);

      const [tripResult, segResult] = await Promise.allSettled([
        getTripById(id),
        getAllRouteSegments(),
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

      // Segments failing won't block the trip page; it falls back to the straight-line overview
      if (segResult.status === 'fulfilled') {
        const raw = segResult.value?.data ?? segResult.value;
        const allSegments = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.data)
          ? raw.data
          : [];

        const tripId = Number(tripData.id ?? id);
        const tripSegments = allSegments
          .filter((s) => Number(s.trip?.id) === tripId)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

        setSegments(tripSegments);
      } else {
        console.error('Failed to load route segments:', segResult.reason);
        setSegments([]);
      }

      setLoading(false);
    };

    loadTripAndSegments();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const validSegments = useMemo(
    () =>
      segments.filter(
        (seg) =>
          isValidCoord(seg.startLat, seg.startLng) &&
          isValidCoord(seg.endLat, seg.endLng)
      ),
    [segments]
  );

  const hasTripCoords =
    isValidCoord(trip?.startLat, trip?.startLng) &&
    isValidCoord(trip?.endLat, trip?.endLng);

  const hasMapData = validSegments.length > 0 || hasTripCoords;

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

  // 1. Initialize Leaflet map once the container is mounted
  useEffect(() => {
    if (loading || !hasMapData || !mapContainerRef.current || mapInstanceRef.current) {
      return;
    }

    const map = L.map(mapContainerRef.current).setView([12.9716, 77.5946], 7);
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
      layerGroupRef.current = null;
    };
  }, [loading, hasMapData, trip?.id]);

  // 2. Straight line before segments exist; real color-coded OSRM route once segments exist
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = layerGroupRef.current;
    if (loading || !map || !layer || !hasMapData || !trip) return;

    layer.clearLayers();
    let cancelled = false;

    const drawRoute = async () => {
      // CASE A: No route segments yet -> straight line between trip start & end
      if (validSegments.length === 0) {
        if (!hasTripCoords) return;

        const startPt = [Number(trip.startLat), Number(trip.startLng)];
        const endPt = [Number(trip.endLat), Number(trip.endLng)];

        L.marker(startPt)
          .addTo(layer)
          .bindPopup(`<b>Start:</b> ${trip.startLocation || 'Trip Start'}`);
        L.marker(endPt)
          .addTo(layer)
          .bindPopup(`<b>End:</b> ${trip.endLocation || 'Trip End'}`);

        const straightLine = L.polyline([startPt, endPt], {
          color: '#2563eb',
          weight: 4,
          dashArray: '8, 8', // remove this line if you prefer a solid straight line
        }).addTo(layer);

        map.fitBounds(straightLine.getBounds(), { padding: [40, 40] });
        return;
      }

      // CASE B: Route segments exist -> real road route via OSRM
      const bounds = [];

      for (const seg of validSegments) {
        const startPt = [Number(seg.startLat), Number(seg.startLng)];
        const endPt = [Number(seg.endLat), Number(seg.endLng)];
        const color = MODE_COLORS[seg.modeOfTravel] || '#2563eb';

        L.marker(startPt)
          .addTo(layer)
          .bindPopup(
            `<b>Leg #${seg.order} Start</b> (${seg.modeOfTravel || 'Route'})`
          )
          .on('click', () => map.flyTo(startPt, 15, { duration: 1 }));

        L.marker(endPt)
          .addTo(layer)
          .bindPopup(`<b>Leg #${seg.order} End</b> (${seg.distanceKm ?? 0} km)`)
          .on('click', () => map.flyTo(endPt, 15, { duration: 1 }));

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

        bounds.push(routeLine.getBounds());
      }

      if (!cancelled && bounds.length > 0) {
        const combined = bounds.reduce((acc, b) => acc.extend(b));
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
    Boolean(currentUser?.id) && Number(trip?.users?.id) === Number(currentUser.id);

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
                  <h3>Route Map</h3>
                  <div ref={mapContainerRef} className="details-map" />

                  <small
                    style={{
                      display: 'block',
                      marginTop: '8px',
                      color: '#6b7280',
                    }}
                  >
                    {validSegments.length === 0
                      ? 'Showing straight-line overview. Add route segments to display the actual route.'
                      : `Showing ${validSegments.length} route segment${
                          validSegments.length === 1 ? '' : 's'
                        }.`}
                  </small>

                  {validSegments.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        marginTop: '8px',
                      }}
                    >
                      {validSegments.map((seg) => (
                        <span
                          key={seg.rid ?? `${seg.order}-${seg.startLat}-${seg.endLat}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '4px 10px',
                            borderRadius: '999px',
                            fontSize: '0.8rem',
                            background: '#f3f4f6',
                            color: '#1f2937',
                          }}
                        >
                          <span
                            style={{
                              width: '10px',
                              height: '10px',
                              borderRadius: '50%',
                              background:
                                MODE_COLORS[seg.modeOfTravel] || '#2563eb',
                            }}
                          />
                          Leg #{seg.order}: {seg.modeOfTravel} ({seg.distanceKm} km)
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import UserNavbar from '../components/UserNavbar';
import { getAllTrips } from '../services/tripService';
import './TravelerDashboard.css';
import './UserDashboard.css';

const FALLBACK_IMAGE = 'https://placehold.co/600x340?text=Travel+Route';

const normalizeText = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const extractTagTexts = (trip) => {
  const candidates = [
    trip?.tags,
    trip?.tripTags,
    trip?.tag,
    trip?.tagName,
    trip?.category,
  ];

  const collected = [];

  const pushTag = (item) => {
    if (!item) return;
    if (typeof item === 'string') {
      item.split(',').forEach((part) => {
        const clean = part.trim();
        if (clean) collected.push(clean);
      });
      return;
    }
    if (Array.isArray(item)) {
      item.forEach(pushTag);
      return;
    }
    if (typeof item === 'object') {
      const name =
        item.name ??
        item.tagName ??
        item.title ??
        item.label ??
        item.tag?.name ??
        item.tag?.tagName ??
        item.tag?.title;
      if (name) collected.push(String(name));
    }
  };

  candidates.forEach(pushTag);
  return collected;
};

export default function UserDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get('q') || '';

  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const fetchTrips = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await getAllTrips();

        const data = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.data)
          ? res.data.data
          : [];

        if (cancelled) return;
        setTrips(data);
      } catch (err) {
        if (cancelled) return;
        setError(
          err.response?.data?.message ||
            'Failed to load trips. Check that your Spring Boot backend is running.'
        );
        setTrips([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchTrips();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearchChange = (value) => {
    if (value) {
      setSearchParams({ q: value }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const handleLike = (tripId) => {
    // TODO (Other Dev): Implement Like API call and toggle state for tripId
    console.log('Like clicked for trip:', tripId);
  };

  const handleReview = (trip) => {
    // TODO: Wire up Review UI/page later
    console.log('Review clicked for trip:', trip.id);
  };

  const filteredTrips = useMemo(() => {
    const q = normalizeText(searchTerm);
    if (!q) return trips;

    return trips.filter((trip) => {
      const fields = [
        trip.title,
        trip.startLocation,
        trip.endLocation,
        trip.description,
        trip.users?.fullName,
        ...extractTagTexts(trip),
      ];

      return fields.some((field) => normalizeText(field).includes(q));
    });
  }, [trips, searchTerm]);

  return (
    <div className="dashboard-page">
      <UserNavbar
        searchTerm={searchTerm}
        onSearchChange={handleSearchChange}
      />

      <div className="dashboard-container">
        <div className="dashboard-header">
          <div>
            <h1>Explore Trips</h1>
            <p className="trip-count">
              Showing {filteredTrips.length}{' '}
              {filteredTrips.length === 1 ? 'trip' : 'trips'}
              {searchTerm.trim() ? ` for "${searchTerm.trim()}"` : ''}
            </p>
          </div>
        </div>

        {error && <div className="dashboard-error">{error}</div>}

        {loading ? (
          <div className="dashboard-empty">
            <p>Loading trips...</p>
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="dashboard-empty">
            <h3>
              {trips.length === 0
                ? 'No trips published yet.'
                : 'No trips match your search.'}
            </h3>
          </div>
        ) : (
          <div className="trips-grid">
            {filteredTrips.map((trip) => (
              <div key={trip.id} className="trip-card">
                <div className="trip-card-image">
                  <img
                    src={trip.coverImageUrl || FALLBACK_IMAGE}
                    alt={trip.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }}
                  />
                </div>

                <div className="trip-card-body">
                  <h3 className="trip-card-title">{trip.title}</h3>

                  <p className="trip-card-route">
                    {trip.startLocation} &rarr; {trip.endLocation}
                  </p>

                  {trip.description && (
                    <p className="trip-card-desc">{trip.description}</p>
                  )}

                  <div className="trip-card-meta">
                    <span>
                      <strong>Cost:</strong> {trip.currency || 'INR'}{' '}
                      {trip.totalCost ?? '0'}
                    </span>
                    {Number(trip.totalDistanceKm) > 0 && (
                      <span>
                        <strong>Distance:</strong> {trip.totalDistanceKm} km
                      </span>
                    )}
                  </div>

                  {trip.users?.fullName && (
                    <p className="trip-card-author">
                      By {trip.users.fullName}
                    </p>
                  )}

                  <div className="trip-card-footer">
                    <Link
                      to={`/user/trips/${trip.id}`}
                      className="btn-view-trip"
                    >
                      View Details
                    </Link>

                    {/* TODO (Other Dev): Implement Like functionality */}
                    <button
                      type="button"
                      className="btn-like-trip"
                      onClick={() => handleLike(trip.id)}
                    >
                      Like
                    </button>

                    {/* Placeholder — we'll build Review later */}
                    <button
                      type="button"
                      className="btn-review-trip"
                      onClick={() => handleReview(trip)}
                    >
                      Review
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
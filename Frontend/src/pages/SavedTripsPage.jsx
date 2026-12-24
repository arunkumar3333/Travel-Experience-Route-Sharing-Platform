import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import UserNavbar from '../components/UserNavbar';
import UserTripCard from '../components/UserTripCard';
import { getAllTrips } from '../services/tripService';
import {
  addTripLike,
  deleteTripLike,
  getAllTripLikes,
} from '../services/tripLikeService';
import {
  deleteTripSaved,
  getAllTripSaved,
} from '../services/tripSavedService';
import './TravelerDashboard.css';
import './UserDashboard.css';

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

export default function SavedTripsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get('q') || '';

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id ? Number(currentUser.id) : null;

  const [trips, setTrips] = useState([]);
  const [likes, setLikes] = useState([]);
  const [savedRecords, setSavedRecords] = useState([]);
  const [busyLikeIds, setBusyLikeIds] = useState(() => new Set());
  const [busySaveIds, setBusySaveIds] = useState(() => new Set());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      if (!currentUserId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');

        const [tripsRes, savedRes, likesRes] = await Promise.allSettled([
          getAllTrips(),
          getAllTripSaved(),
          getAllTripLikes(),
        ]);

        if (cancelled) return;

        if (tripsRes.status === 'fulfilled') {
          setTrips(extractArray(tripsRes.value));
        } else {
          console.error('Failed to load trips:', tripsRes.reason);
        }

        if (savedRes.status === 'rejected') {
          setError(
            savedRes.reason?.response?.data?.message ||
              'Failed to load saved trips. Check that your Spring Boot backend is running.'
          );
          setSavedRecords([]);
        } else {
          setSavedRecords(extractArray(savedRes.value));
        }

        if (likesRes.status === 'fulfilled') {
          setLikes(extractArray(likesRes.value));
        } else {
          console.error('Failed to load trip likes:', likesRes.reason);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [currentUserId]);

  const tripById = useMemo(() => {
    const map = {};
    trips.forEach((t) => {
      if (t?.id != null) map[Number(t.id)] = t;
    });
    return map;
  }, [trips]);

  const likeStatsByTrip = useMemo(() => {
    const counts = {};
    const myLikeByTrip = {};

    likes.forEach((item) => {
      const tId = Number(item.trip?.id);
      if (!tId) return;
      counts[tId] = (counts[tId] || 0) + 1;
      if (currentUserId && Number(item.user?.id) === currentUserId) {
        myLikeByTrip[tId] = item;
      }
    });

    return { counts, myLikeByTrip };
  }, [likes, currentUserId]);

  const mySavedByTrip = useMemo(() => {
    const map = {};
    if (!currentUserId) return map;

    savedRecords.forEach((item) => {
      if (Number(item.user?.id) === currentUserId) {
        const tId = Number(item.trip?.id);
        if (tId) map[tId] = item;
      }
    });

    return map;
  }, [savedRecords, currentUserId]);

  const savedTrips = useMemo(() => {
    if (!currentUserId) return [];

    return savedRecords
      .filter((item) => Number(item.user?.id) === currentUserId)
      .sort((a, b) => {
        const dateDiff =
          new Date(b.savedAt || 0).getTime() -
          new Date(a.savedAt || 0).getTime();
        if (dateDiff !== 0) return dateDiff;
        return Number(b.id || 0) - Number(a.id || 0);
      })
      .map((item) => {
        const tId = Number(item.trip?.id);
        return tripById[tId] || (item.trip?.title ? item.trip : null);
      })
      .filter(Boolean);
  }, [savedRecords, tripById, currentUserId]);

  const filteredTrips = useMemo(() => {
    const q = normalizeText(searchTerm);
    if (!q) return savedTrips;

    return savedTrips.filter((trip) => {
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
  }, [savedTrips, searchTerm]);

  const handleSearchChange = (value) => {
    if (value) {
      setSearchParams({ q: value }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const handleToggleLike = async (tripId) => {
    const tId = Number(tripId);
    if (!currentUserId) {
      setError('Please log in to like trips.');
      return;
    }
    if (busyLikeIds.has(tId)) return;

    setError('');
    setBusyLikeIds((prev) => new Set(prev).add(tId));

    try {
      const existing = likeStatsByTrip.myLikeByTrip[tId];

      if (existing?.id != null) {
        await deleteTripLike(existing.id);
        setLikes((prev) =>
          prev.filter((item) => Number(item.id) !== Number(existing.id))
        );
      } else {
        const res = await addTripLike({
          trip: { id: tId },
          user: { id: currentUserId },
        });
        const created = res?.data?.data ?? res?.data;

        if (created?.id != null) {
          const newLike = {
            ...created,
            trip: created.trip?.id ? created.trip : { id: tId },
            user: created.user?.id ? created.user : { id: currentUserId },
          };
          setLikes((prev) =>
            prev.some((item) => Number(item.id) === Number(newLike.id))
              ? prev
              : [...prev, newLike]
          );
        } else {
          const refresh = await getAllTripLikes();
          setLikes(extractArray(refresh));
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to update like. Please try again.'
      );
      try {
        const refresh = await getAllTripLikes();
        setLikes(extractArray(refresh));
      } catch {
        // Keep current state if refresh fails
      }
    } finally {
      setBusyLikeIds((prev) => {
        const next = new Set(prev);
        next.delete(tId);
        return next;
      });
    }
  };

  const handleUnsave = async (tripId) => {
    const tId = Number(tripId);
    const existing = mySavedByTrip[tId];
    if (!existing?.id || busySaveIds.has(tId)) return;

    setError('');
    setBusySaveIds((prev) => new Set(prev).add(tId));

    try {
      await deleteTripSaved(existing.id);
      setSavedRecords((prev) =>
        prev.filter((item) => Number(item.id) !== Number(existing.id))
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to remove trip from saved. Please try again.'
      );
      try {
        const refresh = await getAllTripSaved();
        setSavedRecords(extractArray(refresh));
      } catch {
        // Keep current state if refresh fails
      }
    } finally {
      setBusySaveIds((prev) => {
        const next = new Set(prev);
        next.delete(tId);
        return next;
      });
    }
  };

  return (
    <div className="dashboard-page">
      <UserNavbar
        searchTerm={searchTerm}
        onSearchChange={handleSearchChange}
      />

      <div className="dashboard-container">
        <div className="dashboard-header">
          <div>
            <h1>Saved Trips</h1>
            <p className="trip-count">
              Showing {filteredTrips.length} saved{' '}
              {filteredTrips.length === 1 ? 'trip' : 'trips'}
              {searchTerm.trim() ? ` for "${searchTerm.trim()}"` : ''}
            </p>
          </div>
        </div>

        {error && <div className="dashboard-error">{error}</div>}

        {loading ? (
          <div className="dashboard-empty">
            <p>Loading saved trips...</p>
          </div>
        ) : !currentUserId ? (
          <div className="dashboard-empty">
            <h3>Please log in to view your saved trips.</h3>
            <Link to="/login" className="btn-view-trip btn-explore-link">
              Log In
            </Link>
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="dashboard-empty">
            <h3>
              {savedTrips.length === 0
                ? 'No saved trips yet.'
                : 'No saved trips match your search.'}
            </h3>
            {savedTrips.length === 0 && (
              <Link
                to="/user/dashboard"
                className="btn-view-trip btn-explore-link"
              >
                Explore Trips
              </Link>
            )}
          </div>
        ) : (
          <div className="trips-grid">
            {filteredTrips.map((trip) => {
              const tId = Number(trip.id);
              return (
                <UserTripCard
                  key={trip.id}
                  trip={trip}
                  likeCount={likeStatsByTrip.counts[tId] || 0}
                  isLiked={Boolean(likeStatsByTrip.myLikeByTrip[tId])}
                  isSaved={true}
                  likeBusy={busyLikeIds.has(tId)}
                  saveBusy={busySaveIds.has(tId)}
                  onToggleLike={handleToggleLike}
                  onToggleSave={handleUnsave}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
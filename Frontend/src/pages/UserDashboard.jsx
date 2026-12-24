import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import UserNavbar from '../components/UserNavbar';
import UserTripCard from '../components/UserTripCard';
import { getAllTrips } from '../services/tripService';
import Footer from '../components/Footer';
import {
  addTripLike,
  deleteTripLike,
  getAllTripLikes,
} from '../services/tripLikeService';
import {
  addTripSaved,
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

export default function UserDashboard() {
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
      try {
        setLoading(true);
        setError('');

        const [tripsRes, likesRes, savedRes] = await Promise.allSettled([
          getAllTrips(),
          getAllTripLikes(),
          getAllTripSaved(),
        ]);

        if (cancelled) return;

        if (tripsRes.status === 'rejected') {
          setError(
            tripsRes.reason?.response?.data?.message ||
              'Failed to load trips. Check that your Spring Boot backend is running.'
          );
          setTrips([]);
        } else {
          setTrips(extractArray(tripsRes.value));
        }

        if (likesRes.status === 'fulfilled') {
          setLikes(extractArray(likesRes.value));
        } else {
          console.error('Failed to load trip likes:', likesRes.reason);
        }

        if (savedRes.status === 'fulfilled') {
          setSavedRecords(extractArray(savedRes.value));
        } else {
          console.error('Failed to load saved trips:', savedRes.reason);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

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

  const handleToggleSave = async (tripId) => {
    const tId = Number(tripId);
    if (!currentUserId) {
      setError('Please log in to save trips.');
      return;
    }
    if (busySaveIds.has(tId)) return;

    setError('');
    setBusySaveIds((prev) => new Set(prev).add(tId));

    try {
      const existing = mySavedByTrip[tId];

      if (existing?.id != null) {
        await deleteTripSaved(existing.id);
        setSavedRecords((prev) =>
          prev.filter((item) => Number(item.id) !== Number(existing.id))
        );
      } else {
        const res = await addTripSaved({
          trip: { id: tId },
          user: { id: currentUserId },
        });
        const created = res?.data?.data ?? res?.data;

        if (created?.id != null) {
          const newRecord = {
            ...created,
            trip: created.trip?.id ? created.trip : { id: tId },
            user: created.user?.id ? created.user : { id: currentUserId },
          };
          setSavedRecords((prev) =>
            prev.some((item) => Number(item.id) === Number(newRecord.id))
              ? prev
              : [newRecord, ...prev]
          );
        } else {
          const refresh = await getAllTripSaved();
          setSavedRecords(extractArray(refresh));
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to update saved trip. Please try again.'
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
    <div className="d-flex flex-column min-vh-100">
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
            {filteredTrips.map((trip) => {
              const tId = Number(trip.id);
              return (
                <UserTripCard
                  key={trip.id}
                  trip={trip}
                  likeCount={likeStatsByTrip.counts[tId] || 0}
                  isLiked={Boolean(likeStatsByTrip.myLikeByTrip[tId])}
                  isSaved={Boolean(mySavedByTrip[tId])}
                  likeBusy={busyLikeIds.has(tId)}
                  saveBusy={busySaveIds.has(tId)}
                  onToggleLike={handleToggleLike}
                  onToggleSave={handleToggleSave}
                />
              );
            })}
          </div>
        )}
      </div>
      <Footer variant="user"/>
    </div>
  );
}
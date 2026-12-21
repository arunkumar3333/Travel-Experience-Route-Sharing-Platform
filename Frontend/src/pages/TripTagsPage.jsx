import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';
import { getAllTrips } from '../services/tripService';
import {
  addTag,
  deleteTag,
  getAllTags,
  getUniqueTags,
  searchTripsByTag,
} from '../services/tripTagService';
import './TripTagsPage.css';

const FALLBACK_IMAGE = 'https://placehold.co/600x340?text=Travel+Route';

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

const extractErrorMessage = (err, fallback) => {
  if (typeof err?.response?.data === 'string' && err.response.data.trim()) {
    return err.response.data;
  }
  return err?.response?.data?.message || fallback;
};

const normalizeTag = (raw) => {
  let cleaned = String(raw || '').trim().toLowerCase();
  while (cleaned.startsWith('#')) {
    cleaned = cleaned.substring(1).trim();
  }
  return cleaned;
};

export default function TripTagsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTag = normalizeTag(searchParams.get('tag') || '');
  const urlExact = searchParams.get('exact') === 'true';

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id ?? null;
  const isTraveler = String(currentUser?.role || '').toUpperCase() === 'ROLE_TRAVELER';

  const [searchInput, setSearchInput] = useState(urlTag ? `#${urlTag}` : '');
  const [uniqueTags, setUniqueTags] = useState([]);
  const [allTagEntries, setAllTagEntries] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [myTrips, setMyTrips] = useState([]);

  const [manageTripId, setManageTripId] = useState('');
  const [newTagInput, setNewTagInput] = useState('');
  const [savingTag, setSavingTag] = useState(false);

  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Load all tag mappings & unique chip list (plus traveler's trips if applicable)
  useEffect(() => {
    let cancelled = false;

    const loadInitialData = async () => {
      setLoading(true);
      setError('');

      const requests = [getAllTags(), getUniqueTags()];
      if (isTraveler && currentUserId) {
        requests.push(getAllTrips());
      }

      const [allRes, uniqueRes, tripsRes] = await Promise.allSettled(requests);
      if (cancelled) return;

      if (allRes.status === 'fulfilled') {
        setAllTagEntries(extractArray(allRes.value));
      } else {
        setError(
          extractErrorMessage(
            allRes.reason,
            'Failed to load trip tags. Check that your Spring Boot backend is running.'
          )
        );
      }

      if (uniqueRes.status === 'fulfilled') {
        setUniqueTags(extractArray(uniqueRes.value));
      }

      if (tripsRes && tripsRes.status === 'fulfilled') {
        const mine = extractArray(tripsRes.value).filter(
          (trip) => Number(trip.users?.id) === Number(currentUserId)
        );
        setMyTrips(mine);
        if (mine.length > 0) {
          setManageTripId((prev) => prev || String(mine[0].id));
        }
      }

      setLoading(false);
    };

    loadInitialData();
    return () => {
      cancelled = true;
    };
  }, [isTraveler, currentUserId]);

  // Execute search whenever URL ?tag= changes
  useEffect(() => {
    setSearchInput(urlTag ? `#${urlTag}` : '');

    if (!urlTag) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;

    const runSearch = async () => {
      setSearching(true);
      setError('');
      try {
        const res = await searchTripsByTag(urlTag, urlExact);
        if (cancelled) return;
        setSearchResults(extractArray(res));
      } catch (err) {
        if (cancelled) return;
        setSearchResults([]);
        setError(extractErrorMessage(err, 'Failed to search trips by tag.'));
      } finally {
        if (!cancelled) setSearching(false);
      }
    };

    runSearch();
    return () => {
      cancelled = true;
    };
  }, [urlTag, urlExact]);

  const refreshTags = async () => {
    const [allRes, uniqueRes] = await Promise.allSettled([
      getAllTags(),
      getUniqueTags(),
    ]);

    if (allRes.status === 'fulfilled') {
      setAllTagEntries(extractArray(allRes.value));
    }
    if (uniqueRes.status === 'fulfilled') {
      setUniqueTags(extractArray(uniqueRes.value));
    }
    if (urlTag) {
      try {
        const searchRes = await searchTripsByTag(urlTag, urlExact);
        setSearchResults(extractArray(searchRes));
      } catch {
        setSearchResults([]);
      }
    }
  };

  // Group all tags by tripId so each trip card displays all of its tags
  const tagsByTripId = useMemo(() => {
    const map = {};
    for (const entry of allTagEntries) {
      const tId = Number(entry.trip?.id);
      if (!tId) continue;
      if (!map[tId]) map[tId] = [];
      map[tId].push(entry);
    }
    return map;
  }, [allTagEntries]);

  // Deduplicate displayed trips
  const displayedTrips = useMemo(() => {
    const source = urlTag ? searchResults : allTagEntries;
    const seen = new Map();

    for (const entry of source) {
      const trip = entry.trip;
      const tId = Number(trip?.id);
      if (!tId || seen.has(tId)) continue;
      seen.set(tId, {
        trip,
        tags: tagsByTripId[tId] || [entry],
      });
    }

    return Array.from(seen.values());
  }, [urlTag, searchResults, allTagEntries, tagsByTripId]);

  const selectedManageTags = manageTripId
    ? tagsByTripId[Number(manageTripId)] || []
    : [];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSuccess('');
    const cleaned = normalizeTag(searchInput);
    if (!cleaned) {
      setSearchParams({});
      return;
    }
    setSearchParams({ tag: cleaned });
  };

  const handleChipClick = (tagName) => {
    setSuccess('');
    const cleaned = normalizeTag(tagName);
    if (!cleaned) return;
    if (urlTag === cleaned && urlExact) {
      setSearchParams({});
    } else {
      setSearchParams({ tag: cleaned, exact: 'true' });
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const handleAddTag = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const cleaned = normalizeTag(newTagInput);
    if (!manageTripId) {
      setError('Select one of your trips first.');
      return;
    }
    if (!cleaned) {
      setError('Enter a tag name (for example: #mysore).');
      return;
    }

    try {
      setSavingTag(true);
      await addTag(manageTripId, cleaned);
      setNewTagInput('');
      setSuccess(`Added tag #${cleaned}.`);
      await refreshTags();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add tag.'));
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteTag = async (tagEntry) => {
    if (!window.confirm(`Remove tag #${tagEntry.tagName}?`)) return;
    setError('');
    setSuccess('');

    try {
      await deleteTag(tagEntry.id);
      setSuccess(`Removed tag #${tagEntry.tagName}.`);
      await refreshTags();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete tag.'));
    }
  };

  return (
    <div className="tags-page">
      {isTraveler && <TravelerNavbar />}

      <div className="tags-container">
        <div className="tags-top-bar">
          <Link
            to={isTraveler ? '/traveler/dashboard' : '/'}
            className="tags-back-link"
          >
            &larr; {isTraveler ? 'Back to Dashboard' : 'Back Home'}
          </Link>
        </div>

        <div className="tags-header">
          <h1>Explore Trips by Tag</h1>
          <p className="tags-subtitle">
            Search using a hashtag like <strong>#mysore</strong>, <strong>#coorg</strong>, or click any tag below.
          </p>
        </div>

        {error && <div className="tags-alert error">{error}</div>}
        {success && <div className="tags-alert success">{success}</div>}

        {/* Search & Popular Tag Chips */}
        <div className="tags-card">
          <form className="tags-search-form" onSubmit={handleSearchSubmit}>
            <input
              type="text"
              className="tags-search-input"
              placeholder="Search tag (e.g. #mysore, weekend, bike)"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <button type="submit" className="btn-tag-primary">
              Search
            </button>
            {(urlTag || searchInput) && (
              <button
                type="button"
                className="btn-tag-secondary"
                onClick={handleClearSearch}
              >
                Clear
              </button>
            )}
          </form>

          {uniqueTags.length > 0 && (
            <div className="tags-chip-section">
              <span className="tags-chip-label">Available tags:</span>
              <div className="tags-chip-list">
                {uniqueTags.map((tagName) => {
                  const active = urlTag === normalizeTag(tagName);
                  return (
                    <button
                      key={tagName}
                      type="button"
                      className={`tag-chip ${active ? 'active' : ''}`}
                      onClick={() => handleChipClick(tagName)}
                    >
                      #{tagName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Traveler-only Tag Manager */}
        {isTraveler && myTrips.length > 0 && (
          <div className="tags-card tags-manager-card">
            <h2>Manage Tags for Your Trips</h2>
            <form className="tags-manager-form" onSubmit={handleAddTag}>
              <select
                className="tags-select"
                value={manageTripId}
                onChange={(e) => setManageTripId(e.target.value)}
              >
                {myTrips.map((trip) => (
                  <option key={trip.id} value={String(trip.id)}>
                    {trip.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                className="tags-search-input"
                placeholder="New tag (e.g. #mysore)"
                maxLength={51}
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
              />
              <button
                type="submit"
                className="btn-tag-primary"
                disabled={savingTag}
              >
                {savingTag ? 'Adding...' : 'Add Tag'}
              </button>
            </form>

            {selectedManageTags.length > 0 ? (
              <div className="tags-chip-list manage-list">
                {selectedManageTags.map((entry) => (
                  <span key={entry.id} className="tag-chip-removable">
                    #{entry.tagName}
                    <button
                      type="button"
                      aria-label={`Remove #${entry.tagName}`}
                      onClick={() => handleDeleteTag(entry)}
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="tags-muted">No tags added to this trip yet.</p>
            )}
          </div>
        )}

        {/* Results */}
        <div className="tags-results-header">
          <h2>
            {urlTag
              ? `Trips matching #${urlTag} (${displayedTrips.length})`
              : `All Tagged Trips (${displayedTrips.length})`}
          </h2>
        </div>

        {loading || searching ? (
          <div className="tags-card tags-empty">Loading trips...</div>
        ) : displayedTrips.length === 0 ? (
          <div className="tags-card tags-empty">
            {urlTag
              ? `No trips found with tag #${urlTag}. Try another tag or clear your search.`
              : 'No trips have been tagged yet.'}
          </div>
        ) : (
          <div className="tags-trips-grid">
            {displayedTrips.map(({ trip, tags }) => (
              <div key={trip.id} className="tags-trip-card">
                <div className="tags-trip-image">
                  <img
                    src={trip.coverImageUrl || FALLBACK_IMAGE}
                    alt={trip.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }}
                  />
                </div>

                <div className="tags-trip-body">
                  <h3>{trip.title}</h3>
                  <p className="tags-trip-route">
                    {trip.startLocation} &rarr; {trip.endLocation}
                  </p>

                  <div className="tags-trip-meta">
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

                  <div className="tags-chip-list card-tags">
                    {tags.map((entry) => {
                      const matched =
                        urlTag &&
                        (urlExact
                          ? normalizeTag(entry.tagName) === urlTag
                          : normalizeTag(entry.tagName).includes(urlTag));
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          className={`tag-chip small ${matched ? 'active' : ''}`}
                          onClick={() => handleChipClick(entry.tagName)}
                        >
                          #{entry.tagName}
                        </button>
                      );
                    })}
                  </div>

                  <div className="tags-trip-footer">
                    <Link to={`/trips/${trip.id}`} className="btn-tag-primary small">
                      View Details
                    </Link>
                    <Link
                      to={`/trips/${trip.id}/reviews`}
                      className="btn-tag-secondary small"
                    >
                      Reviews
                    </Link>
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
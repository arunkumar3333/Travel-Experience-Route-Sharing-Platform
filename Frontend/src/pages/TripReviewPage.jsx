import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';
import UserNavbar from '../components/UserNavbar';
import { getAllTrips, getTripById } from '../services/tripService';
import {
  addReview,
  deleteReview,
  getReviewByTripAndUser,
  getReviewsByTripId,
  getReviewsByUserId,
  updateReview,
} from '../services/tripReviewService';
import './TripReviewPage.css';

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

const extractEntity = (res) => {
  const raw = res?.data?.data ?? res?.data ?? null;
  return raw && typeof raw === 'object' && raw.id != null ? raw : null;
};

const extractErrorMessage = (err, fallback) => {
  if (typeof err?.response?.data === 'string' && err.response.data.trim()) {
    return err.response.data;
  }
  return err?.response?.data?.message || fallback;
};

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

const renderStars = (value, size = '1rem') => {
  const filled = Math.max(0, Math.min(5, Math.round(Number(value) || 0)));
  return (
    <span
      className="review-stars-display"
      aria-label={`${filled} out of 5 stars`}
      style={{ fontSize: size }}
    >
      <span className="star-filled">{'★'.repeat(filled)}</span>
      <span className="star-empty">{'☆'.repeat(5 - filled)}</span>
    </span>
  );
};

export default function TripReviewPage() {
  const { tripId: routeTripId } = useParams();
  const navigate = useNavigate();

  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id ?? null;
  const currentUserRole = String(currentUser?.role || '').toUpperCase();
  const isRegularUser =
    Boolean(currentUserId) &&
    ['ROLE_USER', 'ROLE_USERS', 'USER', 'USERS'].includes(currentUserRole);
  const isTraveler = currentUserRole === 'ROLE_TRAVELER';

  const getTripDetailsPath = (tId) =>
    isRegularUser ? `/user/trips/${tId}` : `/trips/${tId}`;

  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState(routeTripId || '');
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [activeTab, setActiveTab] = useState('trip'); // 'trip' | 'mine'

  const [reviews, setReviews] = useState([]);
  const [myReview, setMyReview] = useState(null);
  const [myReviews, setMyReviews] = useState([]);

  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  const [loadingTrips, setLoadingTrips] = useState(true);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [loadingMyReviews, setLoadingMyReviews] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Preserves an edit request when switching trips from the "My Reviews" tab
  const pendingEditRef = useRef(null);

  // Sync URL param into selectedTripId when route changes
  useEffect(() => {
    if (routeTripId) {
      setSelectedTripId(String(routeTripId));
      setActiveTab('trip');
    }
  }, [routeTripId]);

  // 1. Load trips list for dropdown (and pre-select first trip on /trip-reviews)
  useEffect(() => {
    let cancelled = false;

    const loadTrips = async () => {
      setLoadingTrips(true);
      try {
        const res = await getAllTrips();
        if (cancelled) return;
        const list = extractArray(res);
        setTrips(list);

        if (!routeTripId && list.length > 0) {
          setSelectedTripId((prev) => prev || String(list[0].id));
        }
      } catch (err) {
        if (cancelled) return;
        setError(
          extractErrorMessage(
            err,
            'Failed to load trips. Check that your Spring Boot backend is running.'
          )
        );
      } finally {
        if (!cancelled) setLoadingTrips(false);
      }
    };

    loadTrips();
    return () => {
      cancelled = true;
    };
  }, [routeTripId]);

  // 2. Load selected trip details, its reviews, and current user's review on it
  useEffect(() => {
    if (!selectedTripId) {
      setSelectedTrip(null);
      setReviews([]);
      setMyReview(null);
      return;
    }

    let cancelled = false;

    const loadTripAndReviews = async () => {
      setLoadingReviews(true);
      setError('');
      setSuccess('');

      const pendingEdit = pendingEditRef.current;
      const applyingPendingEdit =
        pendingEdit &&
        Number(pendingEdit.trip?.id ?? pendingEdit.tripId) ===
          Number(selectedTripId);

      if (!applyingPendingEdit) {
        setIsEditing(false);
        setRating(0);
        setHoverRating(0);
        setReviewText('');
      }

      const [tripRes, reviewsRes, myReviewRes] = await Promise.allSettled([
        getTripById(selectedTripId),
        getReviewsByTripId(selectedTripId),
        isRegularUser
          ? getReviewByTripAndUser(selectedTripId, currentUserId)
          : Promise.resolve(null),
      ]);

      if (cancelled) return;

      if (tripRes.status === 'fulfilled') {
        setSelectedTrip(extractEntity(tripRes.value));
      } else {
        setSelectedTrip(
          trips.find((t) => Number(t.id) === Number(selectedTripId)) || null
        );
      }

      let tripReviews = [];
      if (reviewsRes.status === 'fulfilled') {
        tripReviews = extractArray(reviewsRes.value).sort(
          (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );
        setReviews(tripReviews);
      } else {
        setReviews([]);
        setError(
          extractErrorMessage(reviewsRes.reason, 'Failed to load trip reviews.')
        );
      }

      if (isRegularUser) {
        let foundMine =
          myReviewRes.status === 'fulfilled'
            ? extractEntity(myReviewRes.value)
            : null;

        if (!foundMine && tripReviews.length > 0) {
          foundMine =
            tripReviews.find(
              (r) => Number(r.users?.id ?? r.userId) === Number(currentUserId)
            ) || null;
        }
        setMyReview(foundMine);

        if (applyingPendingEdit) {
          const target = foundMine || pendingEdit;
          setRating(Number(target.rating) || 0);
          setHoverRating(0);
          setReviewText(target.reviewText || '');
          setIsEditing(true);
          pendingEditRef.current = null;
        }
      } else {
        setMyReview(null);
      }

      setLoadingReviews(false);
    };

    loadTripAndReviews();
    return () => {
      cancelled = true;
    };
  }, [selectedTripId, currentUserId, isRegularUser]);

  // 3. Load all reviews authored by the logged-in user
  const loadMyReviews = async () => {
    if (!isRegularUser) return;
    setLoadingMyReviews(true);
    try {
      const res = await getReviewsByUserId(currentUserId);
      const list = extractArray(res).sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );
      setMyReviews(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load your reviews.'));
    } finally {
      setLoadingMyReviews(false);
    }
  };

  useEffect(() => {
    if (isRegularUser) {
      loadMyReviews();
    }
  }, [isRegularUser, currentUserId]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    return (sum / reviews.length).toFixed(1);
  }, [reviews]);

  const refreshCurrentTripReviews = async (tripIdToRefresh) => {
    const res = await getReviewsByTripId(tripIdToRefresh);
    const list = extractArray(res).sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
    setReviews(list);
  };

  const handleTripSelectChange = (e) => {
    const nextId = e.target.value;
    setSelectedTripId(nextId);
    if (routeTripId && nextId) {
      navigate(`/trips/${nextId}/reviews`, { replace: true });
    }
  };

  const handleStartEdit = (review) => {
    setError('');
    setSuccess('');
    setRating(Number(review.rating) || 0);
    setHoverRating(0);
    setReviewText(review.reviewText || '');
    setMyReview(review);
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditFromMyReviews = (review) => {
    const tId = review.trip?.id ?? review.tripId;
    if (!tId) return;

    setError('');
    setSuccess('');

    if (String(tId) === String(selectedTripId)) {
      setActiveTab('trip');
      handleStartEdit(review);
    } else {
      pendingEditRef.current = review;
      setActiveTab('trip');
      setSelectedTripId(String(tId));
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setRating(0);
    setHoverRating(0);
    setReviewText('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!isRegularUser) {
      setError('Only logged-in user accounts can submit reviews.');
      return;
    }

    if (!selectedTripId) {
      setError('Please select a trip to review.');
      return;
    }

    if (rating < 1 || rating > 5) {
      setError('Please select a rating from 1 to 5 stars.');
      return;
    }

    const payload = {
      rating: Number(rating),
      reviewText: reviewText.trim(),
    };

    try {
      setSubmitting(true);

      if (isEditing && myReview?.id) {
        const res = await updateReview(myReview.id, currentUserId, payload);
        const updated = extractEntity(res) || { ...myReview, ...payload };
        setMyReview(updated);
        setIsEditing(false);
        setSuccess('Your review has been updated.');
      } else {
        const res = await addReview(selectedTripId, currentUserId, payload);
        const created = extractEntity(res);
        if (created) setMyReview(created);
        setSuccess('Thank you! Your review has been submitted.');
      }

      setRating(0);
      setHoverRating(0);
      setReviewText('');
      await Promise.all([
        refreshCurrentTripReviews(selectedTripId),
        loadMyReviews(),
      ]);
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          'Could not save review. You may have already reviewed this trip.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (reviewId, reviewTripId = selectedTripId) => {
    if (!window.confirm('Delete this review?')) return;
    setError('');
    setSuccess('');

    try {
      await deleteReview(reviewId, currentUserId);
      setMyReviews((prev) =>
        prev.filter((r) => Number(r.id) !== Number(reviewId))
      );

      if (Number(reviewTripId) === Number(selectedTripId)) {
        setReviews((prev) =>
          prev.filter((r) => Number(r.id) !== Number(reviewId))
        );
        if (Number(myReview?.id) === Number(reviewId)) {
          setMyReview(null);
          setIsEditing(false);
          setRating(0);
          setHoverRating(0);
          setReviewText('');
        }
      }
      setSuccess('Review deleted successfully.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete review.'));
    }
  };

  const showForm =
    isRegularUser && Boolean(selectedTripId) && (!myReview || isEditing);

  const backPath = isTraveler
    ? '/traveler/dashboard'
    : selectedTripId
    ? getTripDetailsPath(selectedTripId)
    : isRegularUser
    ? '/user/dashboard'
    : '/';

  const backLabel = isTraveler
    ? 'Back to Dashboard'
    : selectedTripId
    ? 'Back to Trip'
    : isRegularUser
    ? 'Back to Dashboard'
    : 'Back Home';

  return (
    <div className="review-page">
      {isTraveler ? <TravelerNavbar /> : isRegularUser ? <UserNavbar /> : null}

      <div className="review-container">
        <div className="review-top-bar">
          <Link to={backPath} className="review-back-link">
            &larr; {backLabel}
          </Link>

          {selectedTripId && (
            <Link
              to={getTripDetailsPath(selectedTripId)}
              className="review-secondary-btn"
            >
              View Trip Details
            </Link>
          )}
        </div>

        <div className="review-header">
          <div>
            <h1>Trip Reviews &amp; Ratings</h1>
            <p className="review-subtitle">
              {isRegularUser
                ? 'Share your experience and rate trips from 1 to 5 stars.'
                : 'Browse ratings and feedback submitted by users.'}
            </p>
          </div>

          {isRegularUser && (
            <div className="review-tabs">
              <button
                type="button"
                className={`review-tab ${activeTab === 'trip' ? 'active' : ''}`}
                onClick={() => setActiveTab('trip')}
              >
                Trip Reviews
              </button>
              <button
                type="button"
                className={`review-tab ${activeTab === 'mine' ? 'active' : ''}`}
                onClick={() => setActiveTab('mine')}
              >
                My Reviews ({myReviews.length})
              </button>
            </div>
          )}
        </div>

        {error && <div className="review-alert error">{error}</div>}
        {success && <div className="review-alert success">{success}</div>}

        {activeTab === 'mine' && isRegularUser ? (
          <div className="review-card">
            <h2>My Reviews</h2>
            {loadingMyReviews ? (
              <p className="review-muted">Loading your reviews...</p>
            ) : myReviews.length === 0 ? (
              <p className="review-muted">
                You haven&apos;t reviewed any trips yet. Switch to Trip Reviews
                to post your first rating.
              </p>
            ) : (
              <div className="review-list">
                {myReviews.map((review) => {
                  const tId = review.trip?.id ?? review.tripId;
                  const tTitle = review.trip?.title || `Trip #${tId}`;
                  return (
                    <div key={review.id} className="review-item mine">
                      <div className="review-item-header">
                        <div className="review-item-meta">
                          {tId ? (
                            <Link
                              to={getTripDetailsPath(tId)}
                              className="review-trip-link"
                            >
                              {tTitle}
                            </Link>
                          ) : (
                            <strong>{tTitle}</strong>
                          )}
                          {renderStars(review.rating, '1rem')}
                          <span className="review-rating-pill">
                            {review.rating} / 5
                          </span>
                        </div>
                        {review.createdAt && (
                          <small className="review-muted">
                            {formatDate(review.createdAt)}
                          </small>
                        )}
                      </div>

                      {review.reviewText ? (
                        <p className="review-item-text">{review.reviewText}</p>
                      ) : (
                        <p className="review-item-empty">
                          Rated without written feedback.
                        </p>
                      )}

                      <div className="review-item-actions">
                        <button
                          type="button"
                          className="btn-review-edit"
                          onClick={() => handleEditFromMyReviews(review)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-review-delete"
                          onClick={() => handleDelete(review.id, tId)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Trip Selector & Summary */}
            <div className="review-card review-selector-card">
              <div className="review-selector-group">
                <label htmlFor="tripSelect">Select Trip</label>
                {loadingTrips ? (
                  <p className="review-muted">Loading trips...</p>
                ) : trips.length === 0 ? (
                  <p className="review-muted">No trips available yet.</p>
                ) : (
                  <select
                    id="tripSelect"
                    value={selectedTripId}
                    onChange={handleTripSelectChange}
                    className="review-select"
                  >
                    <option value="">-- Choose a trip --</option>
                    {trips.map((trip) => (
                      <option key={trip.id} value={String(trip.id)}>
                        {trip.title} ({trip.startLocation} → {trip.endLocation})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {selectedTrip && (
                <div className="review-summary-box">
                  {averageRating !== null ? (
                    <>
                      <div className="review-avg-score">{averageRating}</div>
                      <div>
                        {renderStars(averageRating, '1.1rem')}
                        <div className="review-muted">
                          {reviews.length}{' '}
                          {reviews.length === 1 ? 'review' : 'reviews'}
                        </div>
                      </div>
                    </>
                  ) : (
                    <span className="review-muted">No ratings yet</span>
                  )}
                </div>
              )}
            </div>

            {/* Already-reviewed banner for regular users */}
            {isRegularUser && selectedTripId && myReview && !isEditing && (
              <div className="review-notice-banner">
                <span>You have already reviewed this trip.</span>
                <button
                  type="button"
                  className="btn-review-primary-outline"
                  onClick={() => handleStartEdit(myReview)}
                >
                  Edit My Review
                </button>
              </div>
            )}

            {/* Create / Edit Review Form (user accounts only) */}
            {showForm && (
              <form className="review-card review-form" onSubmit={handleSubmit}>
                <h2>{isEditing ? 'Edit Your Review' : 'Write a Review'}</h2>

                <div className="form-field">
                  <span className="form-label">Your Rating *</span>
                  <div
                    className="star-picker"
                    onMouseLeave={() => setHoverRating(0)}
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverRating || rating);
                      return (
                        <button
                          key={star}
                          type="button"
                          className={`star-btn ${active ? 'active' : ''}`}
                          aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                        >
                          ★
                        </button>
                      );
                    })}
                    {rating > 0 && (
                      <span className="star-picker-text">{rating} / 5</span>
                    )}
                  </div>
                </div>

                <div className="form-field">
                  <label htmlFor="reviewText" className="form-label">
                    Review (optional)
                  </label>
                  <textarea
                    id="reviewText"
                    rows={4}
                    className="review-textarea"
                    placeholder="Share route conditions, highlights, budget tips, or advice for other travelers..."
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                  />
                </div>

                <div className="review-form-actions">
                  <button
                    type="submit"
                    className="btn-review-submit"
                    disabled={submitting}
                  >
                    {submitting
                      ? 'Saving...'
                      : isEditing
                      ? 'Update Review'
                      : 'Submit Review'}
                  </button>
                  {isEditing && (
                    <button
                      type="button"
                      className="btn-review-cancel"
                      onClick={handleCancelEdit}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}

            {/* Read-only notice for non-user visitors */}
            {!isRegularUser && selectedTripId && (
              <div className="review-readonly-note">
                {currentUserId
                  ? 'Viewing trip feedback (only user accounts can post reviews).'
                  : 'Log in with a user account to rate and review this trip.'}
                {!currentUserId && (
                  <Link to="/login" className="review-login-link">
                    Log In
                  </Link>
                )}
              </div>
            )}

            {/* Reviews List */}
            {selectedTripId && (
              <div className="review-card">
                <h2>
                  Reviews for {selectedTrip?.title || 'this trip'} (
                  {reviews.length})
                </h2>

                {loadingReviews ? (
                  <p className="review-muted">Loading reviews...</p>
                ) : reviews.length === 0 ? (
                  <p className="review-muted">
                    No reviews yet. Be the first to rate this trip!
                  </p>
                ) : (
                  <div className="review-list">
                    {reviews.map((review) => {
                      const isMine =
                        Boolean(currentUserId) &&
                        ((myReview &&
                          Number(review.id) === Number(myReview.id)) ||
                          Number(review.users?.id ?? review.userId) ===
                            Number(currentUserId));

                      const reviewerName = isMine
                        ? currentUser?.fullName ||
                          review.users?.fullName ||
                          'You'
                        : review.users?.fullName || 'User';

                      return (
                        <div
                          key={review.id}
                          className={`review-item ${isMine ? 'mine' : ''}`}
                        >
                          <div className="review-item-header">
                            <div className="review-item-meta">
                              <strong>{reviewerName}</strong>
                              {isMine && (
                                <span className="review-you-badge">
                                  Your review
                                </span>
                              )}
                              {renderStars(review.rating, '1rem')}
                            </div>
                            {review.createdAt && (
                              <small className="review-muted">
                                {formatDate(review.createdAt)}
                              </small>
                            )}
                          </div>

                          {review.reviewText ? (
                            <p className="review-item-text">
                              {review.reviewText}
                            </p>
                          ) : (
                            <p className="review-item-empty">
                              Rated without written feedback.
                            </p>
                          )}

                          {isMine && (
                            <div className="review-item-actions">
                              <button
                                type="button"
                                className="btn-review-edit"
                                onClick={() => handleStartEdit(review)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn-review-delete"
                                onClick={() =>
                                  handleDelete(review.id, selectedTripId)
                                }
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
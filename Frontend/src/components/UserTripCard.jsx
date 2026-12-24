import { Link } from 'react-router-dom';

const FALLBACK_IMAGE = 'https://placehold.co/600x340?text=Travel+Route';

export default function UserTripCard({
  trip,
  likeCount = 0,
  isLiked = false,
  isSaved = false,
  likeBusy = false,
  saveBusy = false,
  onToggleLike,
  onToggleSave,
}) {
  return (
    <div className="trip-card">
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
          <p className="trip-card-author">By {trip.users.fullName}</p>
        )}

        <div className="trip-card-footer">
          <Link to={`/user/trips/${trip.id}`} className="btn-view-trip">
            View Details
          </Link>

          <button
            type="button"
            className={`btn-like-trip${isLiked ? ' liked' : ''}`}
            onClick={() => onToggleLike(trip.id)}
            disabled={likeBusy}
            aria-pressed={isLiked}
            title={isLiked ? 'Unlike this trip' : 'Like this trip'}
          >
            <svg
              className="trip-card-btn-icon"
              viewBox="0 0 24 24"
              fill={isLiked ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            <span>{likeCount}</span>
          </button>

          <button
            type="button"
            className={`btn-save-trip${isSaved ? ' saved' : ''}`}
            onClick={() => onToggleSave(trip.id)}
            disabled={saveBusy}
            aria-pressed={isSaved}
            title={isSaved ? 'Remove from saved trips' : 'Save this trip'}
          >
            <svg
              className="trip-card-btn-icon"
              viewBox="0 0 24 24"
              fill={isSaved ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <Link to={`/trips/${trip.id}/reviews`} className="btn-review-trip">
            Review
          </Link>
        </div>
      </div>
    </div>
  );
}
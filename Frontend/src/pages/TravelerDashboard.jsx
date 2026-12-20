import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';
import { getAllTrips, deleteTrip } from '../services/tripService';
import './TravelerDashboard.css';

export default function TravelerDashboard() {
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');

  const [trips, setTrips] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTrips = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getAllTrips();

      // Handle plain array OR wrapped response from Spring Boot
      const data = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];

      setTrips(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load trips. Check that your Spring Boot backend is running.'
      );
      setTrips([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrips();
  }, []);

  const handleDelete = async (tripId) => {
    if (!window.confirm('Are you sure you want to delete this trip?')) return;

    try {
      await deleteTrip(tripId);
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete trip.');
    }
  };

  const filteredTrips = trips.filter((trip) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (trip.title || '').toLowerCase().includes(q) ||
      (trip.startLocation || '').toLowerCase().includes(q) ||
      (trip.endLocation || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="dashboard-page">
      <TravelerNavbar />

      <div className="dashboard-container">
        <div className="dashboard-header">
          <div>
            <h1>Traveler Dashboard</h1>
            <p className="trip-count">
              Showing {filteredTrips.length}{' '}
              {filteredTrips.length === 1 ? 'trip' : 'trips'}
            </p>
          </div>

          <div className="dashboard-actions">
            <input
              type="text"
              className="dashboard-search"
              placeholder="Search title, start, or destination"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <Link to="/trips/new" className="btn-create-trip">
              + Create Trip
            </Link>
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
            {trips.length === 0 && (
              <Link to="/trips/new" className="btn-first-trip">
                Create Your First Trip
              </Link>
            )}
          </div>
        ) : (
          <div className="trips-grid">
            {filteredTrips.map((trip) => {
              const isOwner =
                currentUser?.id && trip.users?.id === currentUser.id;

              return (
                <div key={trip.id} className="trip-card">
                  <div className="trip-card-image">
                    <img
                      src={
                        trip.coverImageUrl
                          ? trip.coverImageUrl
                          : 'https://placehold.co/600x340?text=Travel+Route'
                      }
                      alt={trip.title}
                      onError={(e) => {
                        e.target.src =
                          'https://placehold.co/600x340?text=Travel+Route';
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
                      {trip.totalDistanceKm && (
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
                        to={`/trips/${trip.id}`}
                        className="btn-view-trip"
                      >
                        View Details
                      </Link>
                      <Link
                        to={`/trips/edit/${trip.id}`}
                        className="btn-edit-trip"
                      >
                        Edit
                      </Link>
                      <Link
                        to={`/trips/${trip.id}/cost`}
                        className="btn-create-trip"
                      >
                        Create Cost
                      </Link>
                      {isOwner && (
                        <button
                          type="button"
                          className="btn-delete-trip"
                          onClick={() => handleDelete(trip.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
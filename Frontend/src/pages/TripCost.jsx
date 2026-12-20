import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';
import { getAllTrips } from '../services/tripService';
import {
  createTripCost,
  getAllTripCosts,
  updateTripCost,
} from '../services/tripCostService';
import './TravelerDashboard.css';

const BUDGET_TYPES = ['BUDGET', 'MID_RANGE', 'LUXURY', 'BACKPACKING'];

export default function TripCost() {
  const { tripId: paramTripId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTripId = paramTripId || searchParams.get('tripId') || '';

  const [trips, setTrips] = useState([]);
  const [existingCostId, setExistingCostId] = useState(null);
  const [form, setForm] = useState({
    tripId: initialTripId,
    budgetType: 'BUDGET',
    estimatedCost: '',
    actualCost: '',
    currency: 'INR',
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const [tripsRes, costsRes] = await Promise.all([
          getAllTrips(),
          getAllTripCosts(),
        ]);

        const tripList = Array.isArray(tripsRes.data)
          ? tripsRes.data
          : Array.isArray(tripsRes.data?.data)
          ? tripsRes.data.data
          : [];

        const costList = Array.isArray(costsRes.data)
          ? costsRes.data
          : Array.isArray(costsRes.data?.data)
          ? costsRes.data.data
          : [];

        setTrips(tripList);

        const targetTripId =
          initialTripId || (tripList[0]?.id ? String(tripList[0].id) : '');
        const matchedCost = costList.find(
          (c) => String(c.trip?.id ?? c.tripId) === String(targetTripId)
        );

        if (matchedCost) {
          setExistingCostId(matchedCost.id);
          setForm({
            tripId: String(targetTripId),
            budgetType: matchedCost.budgetType || 'BUDGET',
            estimatedCost:
              matchedCost.estimatedCost !== null &&
              matchedCost.estimatedCost !== undefined
                ? String(matchedCost.estimatedCost)
                : '',
            actualCost:
              matchedCost.actualCost !== null &&
              matchedCost.actualCost !== undefined
                ? String(matchedCost.actualCost)
                : '',
            currency: matchedCost.currency || 'INR',
          });
        } else {
          setExistingCostId(null);
          setForm((prev) => ({ ...prev, tripId: String(targetTripId) }));
        }
      } catch (err) {
        setError(
          err.response?.data?.message ||
            'Failed to load trips or existing trip costs.'
        );
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [initialTripId]);

  const handleTripChange = async (nextTripId) => {
    setError('');
    setSuccess('');
    setForm((prev) => ({ ...prev, tripId: nextTripId }));

    try {
      const res = await getAllTripCosts();
      const costList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];

      const matchedCost = costList.find(
        (c) => String(c.trip?.id ?? c.tripId) === String(nextTripId)
      );

      if (matchedCost) {
        setExistingCostId(matchedCost.id);
        setForm({
          tripId: String(nextTripId),
          budgetType: matchedCost.budgetType || 'BUDGET',
          estimatedCost: matchedCost.estimatedCost ?? '',
          actualCost: matchedCost.actualCost ?? '',
          currency: matchedCost.currency || 'INR',
        });
      } else {
        setExistingCostId(null);
        setForm((prev) => ({
          ...prev,
          tripId: String(nextTripId),
          estimatedCost: '',
          actualCost: '',
          currency: 'INR',
        }));
      }
    } catch {
      setExistingCostId(null);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.tripId) {
      setError('Please select a trip.');
      return;
    }
    if (form.actualCost === '' || Number(form.actualCost) < 0) {
      setError('Actual cost is required and must be 0 or greater.');
      return;
    }

    const payload = {
      trip: { id: Number(form.tripId) },
      budgetType: form.budgetType.trim(),
      estimatedCost:
        form.estimatedCost === '' ? null : Number(form.estimatedCost),
      actualCost: Number(form.actualCost),
      currency: (form.currency || 'INR').trim().toUpperCase(),
    };

    try {
      setSubmitting(true);
      if (existingCostId) {
        await updateTripCost(existingCostId, payload);
        setSuccess('Trip cost updated.');
      } else {
        const res = await createTripCost(payload);
        if (res.data?.id) setExistingCostId(res.data.id);
        setSuccess('Trip cost created.');
      }
      navigate('/traveler/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to save trip cost. Check backend validation and unique trip_id constraint.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-page">
      <TravelerNavbar />

      <div className="dashboard-container">
        <div className="dashboard-header">
          <div>
            <h1>{existingCostId ? 'Update Trip Cost' : 'Create Trip Cost'}</h1>
            <p className="trip-count">
              {existingCostId
                ? `Editing existing cost record #${existingCostId}`
                : 'Add budget and actual spend for a trip'}
            </p>
          </div>

          <Link to="/traveler/dashboard" className="btn-view-trip">
            Back to Dashboard
          </Link>
        </div>

        {error && <div className="dashboard-error">{error}</div>}
        {success && <div className="dashboard-empty">{success}</div>}

        {loading ? (
          <div className="dashboard-empty">
            <p>Loading trip cost form...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="trip-cost-form">
            <div className="form-group">
              <label htmlFor="tripId">Trip</label>
              <select
                id="tripId"
                name="tripId"
                value={form.tripId}
                onChange={(e) => handleTripChange(e.target.value)}
                required
              >
                <option value="">Select a trip</option>
                {trips.map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.title} ({trip.startLocation} → {trip.endLocation})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="budgetType">Budget Type</label>
              <select
                id="budgetType"
                name="budgetType"
                value={form.budgetType}
                onChange={handleChange}
                required
              >
                {BUDGET_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="estimatedCost">Estimated Cost</label>
              <input
                id="estimatedCost"
                name="estimatedCost"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 15000.00"
                value={form.estimatedCost}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="actualCost">Actual Cost *</label>
              <input
                id="actualCost"
                name="actualCost"
                type="number"
                step="0.01"
                min="0"
                required
                placeholder="e.g. 16500.00"
                value={form.actualCost}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="currency">Currency</label>
              <input
                id="currency"
                name="currency"
                type="text"
                maxLength={10}
                value={form.currency}
                onChange={handleChange}
              />
            </div>

            <div className="trip-card-footer">
              <button
                type="submit"
                className="btn-create-trip"
                disabled={submitting}
              >
                {submitting
                  ? 'Saving...'
                  : existingCostId
                  ? 'Update Cost'
                  : 'Create Cost'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
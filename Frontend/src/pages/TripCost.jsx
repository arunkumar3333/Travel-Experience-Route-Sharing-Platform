
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';

import { getAllTrips } from '../services/tripService';

import {
  createTripCost,
  getAllTripCosts,
  updateTripCost,
  deleteTripCost,
} from '../services/tripCostService';

import './TravelerDashboard.css';

const BUDGET_TYPES = [
  'BUDGET',
  'MID_RANGE',
  'LUXURY',
  'BACKPACKING',
];

const unwrapList = (res) => {
  const payload = res?.data ?? res;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;

  return [];
};

const toNumberOrNull = (val) => {
  if (val === '' || val === null || val === undefined) {
    return null;
  }

  const num = Number(val);
  return Number.isNaN(num) ? null : num;
};

export default function TripCost() {
  const { tripId: paramTripId } = useParams();
  const [searchParams] = useSearchParams();

  const initialTripId =
    paramTripId || searchParams.get('tripId') || '';

  const [trips, setTrips] = useState([]);
  const [tripCosts, setTripCosts] = useState([]);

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

  // Format currency
  const formatAmount = (value, currency = 'INR') =>
    `${currency} ${Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // Load all trip costs
  const refreshTripCosts = async () => {
    const res = await getAllTripCosts();
    const costList = unwrapList(res);

    setTripCosts(costList);

    return costList;
  };

  // Apply existing trip cost to form
  const applyCostToForm = (tripIdStr, matchedCost) => {
    if (matchedCost) {
      setExistingCostId(matchedCost.id);

      setForm({
        tripId: tripIdStr,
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

      setForm({
        tripId: tripIdStr,
        budgetType: 'BUDGET',
        estimatedCost: '',
        actualCost: '',
        currency: 'INR',
      });
    }
  };

  // Load trips and trip costs
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError('');

        const [tripsRes, costsRes] = await Promise.all([
          getAllTrips(),
          getAllTripCosts(),
        ]);

        const tripList = unwrapList(tripsRes);
        const costList = unwrapList(costsRes);

        setTrips(tripList);
        setTripCosts(costList);

        const targetTripId =
          initialTripId ||
          (tripList[0]?.id ? String(tripList[0].id) : '');

        const matchedCost = costList.find(
          (c) =>
            String(c.trip?.id ?? c.tripId) ===
            String(targetTripId)
        );

        applyCostToForm(String(targetTripId), matchedCost);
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

  // Calculate overall summary
  const summary = useMemo(() => {
    const totalEstimated = tripCosts.reduce(
      (sum, tc) => sum + Number(tc.estimatedCost || 0),
      0
    );

    const totalActual = tripCosts.reduce(
      (sum, tc) => sum + Number(tc.actualCost || 0),
      0
    );

    return {
      totalEstimated,
      totalActual,
      variance: totalActual - totalEstimated,
    };
  }, [tripCosts]);

  // Select trip
  const handleTripChange = async (nextTripId) => {
    setError('');
    setSuccess('');

    if (!nextTripId) {
      applyCostToForm('', null);
      return;
    }

    try {
      setForm((prev) => ({
        ...prev,
        tripId: nextTripId,
      }));

      const costList = await refreshTripCosts();

      const matchedCost = costList.find(
        (c) =>
          String(c.trip?.id ?? c.tripId) ===
          String(nextTripId)
      );

      applyCostToForm(String(nextTripId), matchedCost);
    } catch {
      setError('Failed to load selected trip cost.');
    }
  };

  // Handle form changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Create or update trip cost
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError('');
    setSuccess('');

    if (!form.tripId) {
      setError('Please select a trip.');
      return;
    }

    const actualNum = Number(form.actualCost);

    if (
      form.actualCost === '' ||
      Number.isNaN(actualNum) ||
      actualNum < 0
    ) {
      setError('Actual cost is required and must be 0 or greater.');
      return;
    }

    const estimatedNum = toNumberOrNull(form.estimatedCost);

    if (
      form.estimatedCost !== '' &&
      (estimatedNum === null || estimatedNum < 0)
    ) {
      setError('Estimated cost must be 0 or greater.');
      return;
    }

    const payload = {
      trip: {
        id: Number(form.tripId),
      },
      budgetType: form.budgetType.trim(),
      estimatedCost: estimatedNum,
      actualCost: actualNum,
      currency: (form.currency || 'INR').trim().toUpperCase(),
    };

    try {
      setSubmitting(true);

      if (existingCostId) {
        await updateTripCost(existingCostId, payload);
        setSuccess('Trip cost updated successfully.');
      } else {
        await createTripCost(payload);
        setSuccess('Trip cost created successfully.');
      }

      // Refresh summary without changing page
      const updatedCosts = await refreshTripCosts();

      const matchedCost = updatedCosts.find(
        (c) =>
          String(c.trip?.id ?? c.tripId) ===
          String(form.tripId)
      );

      if (matchedCost) {
        setExistingCostId(matchedCost.id);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Failed to save trip cost. Check backend validation and unique trip_id constraint.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Delete trip cost
  const handleDelete = async (id) => {
    if (
      !window.confirm(
        'Are you sure you want to delete this trip cost?'
      )
    ) {
      return;
    }

    try {
      setError('');
      setSuccess('');

      await deleteTripCost(id);

      const updatedCosts = await refreshTripCosts();

      const currentCostStillExists = updatedCosts.find(
        (tc) => Number(tc.id) === Number(existingCostId)
      );

      if (!currentCostStillExists && Number(existingCostId) === Number(id)) {
        setExistingCostId(null);

        setForm((prev) => ({
          ...prev,
          budgetType: 'BUDGET',
          estimatedCost: '',
          actualCost: '',
          currency: 'INR',
        }));
      }

      setSuccess('Trip cost deleted successfully.');
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Failed to delete trip cost.'
      );
    }
  };

  const defaultCurrency = tripCosts[0]?.currency || 'INR';

  return (
    <div className="dashboard-page">
      <TravelerNavbar />

      <div className="dashboard-container">

        {/* Page Heading */}
        <div className="dashboard-header">
          <div>
            <h1>
              {existingCostId
                ? 'Update Trip Cost'
                : 'Create Trip Cost'}
            </h1>

            <p className="trip-count">
              {existingCostId
                ? `Editing existing cost record #${existingCostId}`
                : 'Add budget and actual spend for a trip'}
            </p>
          </div>

          <div className="dashboard-actions">
            <Link
              to="/trip-costs/breakdown"
              className="btn-view-trip"
            >
              View Cost Breakdowns
            </Link>

            <Link
              to="/traveler/dashboard"
              className="btn-view-trip"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>

        {error && (
          <div className="dashboard-error">
            {error}
          </div>
        )}

        {success && (
          <div className="dashboard-empty">
            {success}
          </div>
        )}

        {/* Trip Cost Form */}
        {loading ? (
          <div className="dashboard-empty">
            <p>Loading trip cost form...</p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="trip-cost-form"
          >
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
              <label htmlFor="estimatedCost">
                Estimated Cost
              </label>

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
              <label htmlFor="actualCost">
                Actual Cost *
              </label>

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

        {/* Trip Cost Summary */}
        <div className="mt-5">

          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h2 className="fw-bold mb-1">
                Trip Cost Summary
              </h2>

              <p className="text-muted mb-0">
                Track your estimated budget and actual travel expenses.
              </p>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="row g-3 mb-4">

            <div className="col-md-4">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body p-3">
                  <p className="text-muted mb-2">
                    Total Estimated
                  </p>

                  <h4 className="fw-bold text-primary mb-0">
                    {formatAmount(
                      summary.totalEstimated,
                      defaultCurrency
                    )}
                  </h4>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body p-3">
                  <p className="text-muted mb-2">
                    Total Actual Spend
                  </p>

                  <h4 className="fw-bold text-success mb-0">
                    {formatAmount(
                      summary.totalActual,
                      defaultCurrency
                    )}
                  </h4>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body p-3">
                  <p className="text-muted mb-2">
                    Overall Variance
                  </p>

                  <h4
                    className={`fw-bold mb-1 ${
                      summary.variance > 0
                        ? 'text-danger'
                        : 'text-success'
                    }`}
                  >
                    {formatAmount(
                      summary.variance,
                      defaultCurrency
                    )}
                  </h4>

                  <small className="text-muted">
                    {summary.variance > 0
                      ? 'Over budget'
                      : summary.variance < 0
                        ? 'Under budget'
                        : 'On budget'}
                  </small>
                </div>
              </div>
            </div>

          </div>

          {/* Trip-wise Cost Summary Table */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body p-3">

              <h5 className="fw-bold mb-3">
                Trip-wise Cost Summary
              </h5>

              {tripCosts.length === 0 ? (
                <p className="text-muted mb-0">
                  No trip cost records found. Add a trip cost to see the summary.
                </p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">

                    <thead className="table-dark">
                      <tr>
                        <th>Trip</th>
                        <th>Budget Type</th>
                        <th>Estimated</th>
                        <th>Actual</th>
                        <th>Difference</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {tripCosts.map((tc) => {
                        const estimated = Number(tc.estimatedCost || 0);
                        const actual = Number(tc.actualCost || 0);
                        const difference = actual - estimated;
                        const currency = tc.currency || 'INR';

                        return (
                          <tr key={tc.id}>

                            <td className="fw-semibold">
                              {tc.trip?.title || `Trip Cost #${tc.id}`}
                            </td>

                            <td>
                              <span className="badge bg-secondary">
                                {tc.budgetType || 'BUDGET'}
                              </span>
                            </td>

                            <td>
                              {formatAmount(estimated, currency)}
                            </td>

                            <td>
                              {formatAmount(actual, currency)}
                            </td>

                            <td
                              className={`fw-semibold ${
                                difference > 0
                                  ? 'text-danger'
                                  : 'text-success'
                              }`}
                            >
                              {formatAmount(difference, currency)}
                            </td>

                            <td>
                              {difference > 0 ? (
                                <span className="badge bg-danger">
                                  Over Budget
                                </span>
                              ) : difference < 0 ? (
                                <span className="badge bg-success">
                                  Under Budget
                                </span>
                              ) : (
                                <span className="badge bg-primary">
                                  On Budget
                                </span>
                              )}
                            </td>

                            <td>
                              <div className="d-flex gap-2">

                                <Link
                                  to={`/trip-costs/new?tripId=${tc.trip?.id || ''}`}
                                  className="btn btn-sm btn-outline-primary"
                                >
                                  Edit
                                </Link>

                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleDelete(tc.id)}
                                >
                                  Delete
                                </button>

                              </div>
                            </td>

                          </tr>
                        );
                      })}
                    </tbody>

                  </table>
                </div>
              )}

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

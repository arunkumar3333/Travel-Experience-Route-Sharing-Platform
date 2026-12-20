import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';
import { getAllTripCosts } from '../services/tripCostService';

export default function CostBreakdown() {
  const [costs, setCosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchCosts = async () => {
      try {
        setLoading(true);
        const res = await getAllTripCosts();
        const payload = res?.data ?? res;
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.data)
            ? payload.data
            : [];
        setCosts(list);
      } catch (err) {
        setError('Failed to load trip cost breakdowns.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchCosts();
  }, []);

  const totalEstimated = costs.reduce(
    (sum, item) => sum + Number(item.estimatedCost || 0),
    0
  );
  const totalActual = costs.reduce(
    (sum, item) => sum + Number(item.actualCost || 0),
    0
  );
  const totalDiff = totalActual - totalEstimated;

  const formatAmount = (value, currency = 'INR') =>
    `${currency} ${Number(value || 0).toLocaleString('en-IN')}`;

  return (
    <div className="min-vh-100 bg-light">
      <TravelerNavbar />

      <div className="container py-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
          <div>
            <h2 className="fw-bold mb-1">Cost Breakdown</h2>
            <p className="text-muted mb-0">
              Compare estimated budgets against actual spend across trips
            </p>
          </div>
          <div className="d-flex gap-2">
            <Link to="/trip-costs/new" className="btn btn-success">
              + Add / Update Cost
            </Link>
            <Link to="/traveler/dashboard" className="btn btn-primary">
              Back to Dashboard
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="text-muted small">Total Estimated</div>
                <h4 className="fw-bold mb-0 mt-1">
                  {formatAmount(totalEstimated)}
                </h4>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="text-muted small">Total Actual Spend</div>
                <h4 className="fw-bold mb-0 mt-1">
                  {formatAmount(totalActual)}
                </h4>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-body">
                <div className="text-muted small">Overall Variance</div>
                <h4
                  className={`fw-bold mb-0 mt-1 ${
                    totalDiff > 0 ? 'text-danger' : 'text-success'
                  }`}
                >
                  {totalDiff > 0 ? '+' : ''}
                  {formatAmount(totalDiff)}
                </h4>
              </div>
            </div>
          </div>
        </div>

        {loading && (
          <div className="alert alert-info">Loading cost breakdown...</div>
        )}

        {error && <div className="alert alert-danger">{error}</div>}

        {!loading && !error && costs.length === 0 && (
          <div className="card border-0 shadow-sm p-4 text-center">
            <p className="text-muted mb-3">
              No trip cost records found yet.
            </p>
            <Link to="/trip-costs/new" className="btn btn-success mx-auto">
              Create Your First Trip Cost
            </Link>
          </div>
        )}

        {!loading && !error && costs.length > 0 && (
          <div className="card border-0 shadow-sm">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-dark">
                  <tr>
                    <th>#</th>
                    <th>Trip</th>
                    <th>Budget Type</th>
                    <th>Estimated</th>
                    <th>Actual</th>
                    <th>Difference</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {costs.map((item) => {
                    const est = Number(item.estimatedCost || 0);
                    const act = Number(item.actualCost || 0);
                    const diff = act - est;
                    const currency = item.currency || 'INR';
                    const tripId = item.trip?.id || item.tripId;
                    const tripLabel = item.trip
                      ? `${item.trip.title || 'Trip'} (${item.trip.startLocation || ''} → ${item.trip.endLocation || ''})`
                      : `Trip #${tripId ?? item.id}`;

                    return (
                      <tr key={item.id}>
                        <td>{item.id}</td>
                        <td className="fw-semibold">{tripLabel}</td>
                        <td>
                          <span className="badge bg-secondary">
                            {item.budgetType || 'BUDGET'}
                          </span>
                        </td>
                        <td>{formatAmount(est, currency)}</td>
                        <td>{formatAmount(act, currency)}</td>
                        <td>
                          <span
                            className={`badge ${
                              diff > 0 ? 'bg-danger' : 'bg-success'
                            }`}
                          >
                            {diff > 0 ? 'Over: +' : 'Saved: '}
                            {formatAmount(Math.abs(diff), currency)}
                          </span>
                        </td>
                        <td className="text-end">
                          {tripId ? (
                            <Link
                              to={`/trips/${tripId}/cost`}
                              className="btn btn-sm btn-outline-primary"
                            >
                              Edit
                            </Link>
                          ) : (
                            <Link
                              to="/trip-costs/new"
                              className="btn btn-sm btn-outline-primary"
                            >
                              Edit
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';

import {
  getAllTripCosts,
} from '../services/tripCostService';

import {
  createCostBreakdown,
  deleteCostBreakdown,
  getAllCostBreakdowns,
  updateCostBreakdown,
} from '../services/costBreakdownService';

const CATEGORIES = [
  'FUEL',
  'ACCOMMODATION',
  'FOOD',
  'TOLLS',
  'ACTIVITIES',
  'TRANSPORT',
  'OTHER',
];

const unwrapList = (res) => {
  const payload = res?.data ?? res;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;

  return [];
};

const EMPTY_FORM = {
  tripCostId: '',
  category: 'FUEL',
  amount: '',
  itemDescription: '',
  receiptImageUrl: '',
};

export default function CostBreakdown() {
  const [breakdowns, setBreakdowns] = useState([]);
  const [tripCosts, setTripCosts] = useState([]);

  const [selectedTripCostFilter, setSelectedTripCostFilter] =
    useState('ALL');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create Trip Cost Map
  const tripCostMap = useMemo(() => {
    const map = new Map();

    tripCosts.forEach((tc) => map.set(Number(tc.id), tc));

    return map;
  }, [tripCosts]);

  // Load all data
  const loadAll = async () => {
    try {
      setLoading(true);
      setError('');

      const [bdRes, tcRes] = await Promise.all([
        getAllCostBreakdowns(),
        getAllTripCosts(),
      ]);

      const bdList = unwrapList(bdRes);
      const tcList = unwrapList(tcRes);

      setBreakdowns(bdList);
      setTripCosts(tcList);

      setForm((prev) => ({
        ...prev,
        tripCostId:
          prev.tripCostId ||
          (tcList[0]?.id ? String(tcList[0].id) : ''),
      }));
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Failed to load cost breakdowns.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Filter expense breakdowns
  const visibleBreakdowns = useMemo(() => {
    if (selectedTripCostFilter === 'ALL') {
      return breakdowns;
    }

    return breakdowns.filter((item) => {
      const tcId = item.tripCost?.id ?? item.tripCostId;

      return String(tcId) === String(selectedTripCostFilter);
    });
  }, [breakdowns, selectedTripCostFilter]);

  // Calculate filtered total
  const totalAmount = useMemo(
    () =>
      visibleBreakdowns.reduce(
        (sum, item) => sum + Number(item.amount || 0),
        0
      ),
    [visibleBreakdowns]
  );

  // Format Trip Cost Label
  const formatTripCostLabel = (tc) => {
    if (!tc) return 'Trip Cost';

    const trip = tc.trip;

    const title = trip
      ? `${trip.title || 'Untitled Trip'} (${trip.startLocation || ''} → ${trip.endLocation || ''})`
      : `TripCost #${tc.id}`;

    return `${title} — ${tc.budgetType || 'BUDGET'}`;
  };

  // Format Amount
  const formatAmount = (value, currency = 'INR') =>
    `${currency} ${Number(value || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Edit Expense
  const handleEdit = (item) => {
    setError('');
    setSuccess('');
    setEditingId(item.id);

    setForm({
      tripCostId: String(
        item.tripCost?.id ?? item.tripCostId ?? ''
      ),
      category: item.category || 'OTHER',
      amount:
        item.amount !== undefined && item.amount !== null
          ? String(item.amount)
          : '',
      itemDescription: item.itemDescription || '',
      receiptImageUrl: item.receiptImageUrl || '',
    });

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  // Cancel Edit
  const handleCancelEdit = () => {
    setEditingId(null);

    setForm((prev) => ({
      ...EMPTY_FORM,
      tripCostId: tripCosts[0]?.id
        ? String(tripCosts[0].id)
        : prev.tripCostId,
    }));
  };

  // Add or Update Expense
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError('');
    setSuccess('');

    if (!form.tripCostId) {
      setError('Please select a Trip Cost record first.');
      return;
    }

    const amt = Number(form.amount);

    if (
      form.amount === '' ||
      Number.isNaN(amt) ||
      amt < 0
    ) {
      setError('Amount must be 0 or greater.');
      return;
    }

    const payload = {
      tripCost: {
        id: Number(form.tripCostId),
      },
      category: form.category.trim(),
      amount: amt,
      itemDescription: form.itemDescription.trim() || null,
      receiptImageUrl: form.receiptImageUrl.trim() || null,
    };

    try {
      setSaving(true);

      if (editingId) {
        await updateCostBreakdown(editingId, payload);
        setSuccess(`Updated breakdown #${editingId}.`);
      } else {
        await createCostBreakdown(payload);
        setSuccess('Added cost breakdown item.');
      }

      setEditingId(null);

      setForm((prev) => ({
        ...EMPTY_FORM,
        tripCostId: prev.tripCostId,
      }));

      await loadAll();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Failed to save cost breakdown.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Delete Expense
  const handleDelete = async (id) => {
    if (!window.confirm(`Delete cost breakdown #${id}?`)) {
      return;
    }

    setError('');
    setSuccess('');

    try {
      await deleteCostBreakdown(id);

      setBreakdowns((prev) =>
        prev.filter((item) => item.id !== id)
      );

      if (editingId === id) {
        handleCancelEdit();
      }

      setSuccess(`Deleted breakdown #${id}.`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Failed to delete cost breakdown.'
      );
    }
  };

  return (
    <div className="min-vh-100 bg-light">
      <TravelerNavbar />

      <div className="container py-4">

        {/* Page Heading */}
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">

          <div>
            <h2 className="fw-bold mb-1">
              Cost Breakdowns
            </h2>

            <p className="text-muted mb-0">
              Manage and track individual expenses for your trips.
            </p>
          </div>

          <div className="d-flex gap-2">

            <Link
              to="/trip-costs/new"
              className="btn btn-outline-primary"
            >
              View Trip Cost
            </Link>

            <Link
              to="/traveler/dashboard"
              className="btn btn-primary"
            >
              Back to Dashboard
            </Link>

          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="alert alert-danger">
            {error}
          </div>
        )}

        {/* Success Message */}
        {success && (
          <div className="alert alert-success">
            {success}
          </div>
        )}

        {/* Add / Edit Expense Form */}
        <div className="card border-0 shadow-sm mb-4">

          <div className="card-body">

            <h5 className="fw-semibold mb-3">
              {editingId
                ? `Edit Expense #${editingId}`
                : 'Add Expense Item'}
            </h5>

            <form onSubmit={handleSubmit} className="row g-3">

              {/* Trip Cost */}
              <div className="col-md-6">

                <label
                  className="form-label"
                  htmlFor="tripCostId"
                >
                  Trip Cost *
                </label>

                <select
                  id="tripCostId"
                  name="tripCostId"
                  className="form-select"
                  value={form.tripCostId}
                  onChange={handleChange}
                  required
                >

                  <option value="">
                    Select Trip Cost
                  </option>

                  {tripCosts.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      #{tc.id} — {formatTripCostLabel(tc)}
                    </option>
                  ))}

                </select>

              </div>

              {/* Category */}
              <div className="col-md-3">

                <label
                  className="form-label"
                  htmlFor="category"
                >
                  Category *
                </label>

                <select
                  id="category"
                  name="category"
                  className="form-select"
                  value={form.category}
                  onChange={handleChange}
                  required
                >

                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}

                </select>

              </div>

              {/* Amount */}
              <div className="col-md-3">

                <label
                  className="form-label"
                  htmlFor="amount"
                >
                  Amount *
                </label>

                <input
                  id="amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  className="form-control"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* Description */}
              <div className="col-md-6">

                <label
                  className="form-label"
                  htmlFor="itemDescription"
                >
                  Description
                </label>

                <input
                  id="itemDescription"
                  name="itemDescription"
                  type="text"
                  maxLength={255}
                  className="form-control"
                  placeholder="e.g. Diesel refill at Tumkur"
                  value={form.itemDescription}
                  onChange={handleChange}
                />

              </div>

              {/* Receipt Image URL */}
              <div className="col-md-6">

                <label
                  className="form-label"
                  htmlFor="receiptImageUrl"
                >
                  Receipt Image URL
                </label>

                <input
                  id="receiptImageUrl"
                  name="receiptImageUrl"
                  type="url"
                  maxLength={500}
                  className="form-control"
                  placeholder="https://..."
                  value={form.receiptImageUrl}
                  onChange={handleChange}
                />

              </div>

              {/* Buttons */}
              <div className="col-12 d-flex gap-2">

                <button
                  type="submit"
                  className="btn btn-success"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Expense'
                      : 'Add Expense'}
                </button>

                {editingId && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={handleCancelEdit}
                  >
                    Cancel
                  </button>
                )}

              </div>

            </form>

          </div>
        </div>

        {/* Filter and Itemized Expense Summary */}
        <div className="row g-3 mb-4 align-items-center">

          {/* Filter by Trip Cost */}
          <div className="col-md-6">

            <label className="form-label small text-muted mb-1">
              Filter by Trip Cost
            </label>

            <select
              className="form-select"
              value={selectedTripCostFilter}
              onChange={(e) =>
                setSelectedTripCostFilter(e.target.value)
              }
            >

              <option value="ALL">
                All Trip Costs ({breakdowns.length})
              </option>

              {tripCosts.map((tc) => (
                <option key={tc.id} value={tc.id}>
                  #{tc.id} — {formatTripCostLabel(tc)}
                </option>
              ))}

            </select>

          </div>

          {/* Filtered Total */}
          <div className="col-md-6">

            <div className="card border-0 shadow-sm">

              <div className="card-body py-2 px-3 d-flex justify-content-between align-items-center">

                <span className="text-muted small">
                  Filtered Total ({visibleBreakdowns.length} items)
                </span>

                <span className="fw-bold fs-5">
                  {formatAmount(totalAmount)}
                </span>

              </div>

            </div>

          </div>

        </div>

        {/* Itemized Expense Table */}
        {loading ? (

          <div className="alert alert-info">
            Loading cost breakdowns...
          </div>

        ) : visibleBreakdowns.length === 0 ? (

          <div className="card border-0 shadow-sm p-4 text-center text-muted">
            No itemized cost breakdowns found for this selection.
          </div>

        ) : (

          <div className="card border-0 shadow-sm">

            <div className="table-responsive">

              <table className="table table-hover align-middle mb-0">

                <thead className="table-dark">
                  <tr>
                    <th>#</th>
                    <th>Trip Cost</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Receipt</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>

                <tbody>

                  {visibleBreakdowns.map((item) => {
                    const tcId =
                      item.tripCost?.id ?? item.tripCostId;

                    const tc =
                      item.tripCost ||
                      tripCostMap.get(Number(tcId));

                    const currency = tc?.currency || 'INR';

                    return (
                      <tr key={item.id}>

                        <td>{item.id}</td>

                        <td className="fw-semibold">
                          {tc
                            ? `#${tc.id} — ${formatTripCostLabel(tc)}`
                            : `TripCost #${tcId}`}
                        </td>

                        <td>
                          <span className="badge bg-secondary">
                            {item.category}
                          </span>
                        </td>

                        <td>
                          {item.itemDescription || '—'}
                        </td>

                        <td>
                          {item.receiptImageUrl ? (
                            <a
                              href={item.receiptImageUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              View
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>

                        <td className="text-end fw-semibold">
                          {formatAmount(item.amount, currency)}
                        </td>

                        <td className="text-end">

                          <div className="d-inline-flex gap-2">

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleEdit(item)}
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDelete(item.id)}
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

          </div>

        )}

      </div>
    </div>
  );
}

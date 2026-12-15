import { useState, useEffect } from 'react';
import {
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
} from '../services/userService';

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    passwordHash: '',
    bio: '',
    profileImageUrl: '',
    role: 'ROLE_USER',
  });
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await getAllUsers();
      setUsers(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load users. Ensure Spring Boot is running on port 8080.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // User picks a file from mobile/PC -> uploaded automatically to Cloudinary
  const handlePhotoSelect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setError('');

    const data = new FormData();
    data.append('file', file);
    data.append('upload_preset', 'YOUR_UPLOAD_PRESET'); // <-- Replace with your preset name

    try {
      const res = await fetch(
        'https://api.cloudinary.com/v1_1/YOUR_CLOUD_NAME/image/upload', // <-- Replace with your Cloud Name
        { method: 'POST', body: data }
      );
      const result = await res.json();
      if (result.secure_url) {
        setFormData((prev) => ({ ...prev, profileImageUrl: result.secure_url }));
      } else {
        setError('Could not upload photo. Check your Cloudinary Cloud Name and Preset.');
      }
    } catch (err) {
      setError('Photo upload failed. Check your internet connection.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (uploading) return; // Wait until photo finishes uploading

    try {
      const payload = { ...formData };
      if (editingId && !payload.passwordHash) {
        delete payload.passwordHash;
      }

      if (editingId) {
        await updateUser(editingId, payload);
      } else {
        await createUser(payload);
      }
      resetForm();
      fetchUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed. Check required fields or duplicate email.');
    }
  };

  const handleEdit = (user) => {
    setEditingId(user.id);
    setFormData({
      fullName: user.fullName || '',
      email: user.email || '',
      passwordHash: '',
      bio: user.bio || '',
      profileImageUrl: user.profileImageUrl || '',
      role: user.role || 'ROLE_USER',
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this user?')) return;
    try {
      await deleteUser(id);
      fetchUsers();
    } catch (err) {
      setError('Failed to delete user.');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      fullName: '',
      email: '',
      passwordHash: '',
      bio: '',
      profileImageUrl: '',
      role: 'ROLE_USER',
    });
    setError('');
  };

  return (
    <div className="container mt-4">
      <h2 className="mb-4">User Management</h2>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Create / Edit Form */}
      <div className="card mb-4 shadow-sm">
        <div className="card-header fw-semibold">
          {editingId ? `Edit User #${editingId}` : 'Register New User'}
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  name="fullName"
                  maxLength={100}
                  className="form-control"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">Email *</label>
                <input
                  type="email"
                  name="email"
                  maxLength={150}
                  className="form-control"
                  value={formData.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">Password {editingId ? '' : '*'}</label>
                <input
                  type="password"
                  name="passwordHash"
                  className="form-control"
                  value={formData.passwordHash}
                  onChange={handleChange}
                  placeholder={editingId ? 'Leave blank to keep current' : ''}
                  required={!editingId}
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">Role *</label>
                <select
                  name="role"
                  className="form-select"
                  value={formData.role}
                  onChange={handleChange}
                  required
                >
                  <option value="ROLE_USER">ROLE_USER</option>
                  <option value="ROLE_TRAVELER">ROLE_TRAVELER</option>
                </select>
              </div>

              {/* File Picker Only — User picks a photo from phone or PC */}
              <div className="col-md-8">
                <label className="form-label">Upload Profile Photo</label>
                <div className="d-flex align-items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    className="form-control"
                    onChange={handlePhotoSelect}
                    disabled={uploading}
                  />
                  {uploading && (
                    <span className="text-primary small text-nowrap">Uploading...</span>
                  )}
                  {!uploading && formData.profileImageUrl && (
                    <img
                      src={formData.profileImageUrl}
                      alt="Preview"
                      width="42"
                      height="42"
                      className="rounded-circle object-fit-cover border"
                    />
                  )}
                </div>
              </div>

              <div className="col-12">
                <label className="form-label">Bio</label>
                <textarea
                  name="bio"
                  rows="2"
                  className="form-control"
                  value={formData.bio}
                  onChange={handleChange}
                  placeholder="Travel interests, favorite destinations..."
                />
              </div>
            </div>

            <div className="mt-3 d-flex gap-2">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={uploading}
              >
                {uploading ? 'Uploading Photo...' : editingId ? 'Update User' : 'Add User'}
              </button>
              {editingId && (
                <button type="button" className="btn btn-secondary" onClick={resetForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {/* Users Table */}
      <div className="card shadow-sm">
        <div className="card-header fw-semibold">Registered Users</div>
        <div className="table-responsive">
          <table className="table table-striped table-hover mb-0 align-middle">
            <thead className="table-dark">
              <tr>
                <th>ID</th>
                <th>Photo</th>
                <th>Full Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Bio</th>
                <th>Created At</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-3">Loading users...</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-3 text-muted">No users found.</td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id}>
                    <td>{user.id}</td>
                    <td>
                      {user.profileImageUrl ? (
                        <img
                          src={user.profileImageUrl}
                          alt={user.fullName}
                          width="36"
                          height="36"
                          className="rounded-circle object-fit-cover"
                        />
                      ) : (
                        <span className="text-muted small">—</span>
                      )}
                    </td>
                    <td>{user.fullName}</td>
                    <td>{user.email}</td>
                    <td>
                      <span
                        className={`badge ${
                          user.role === 'ROLE_TRAVELER' ? 'bg-success' : 'bg-secondary'
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td>{user.bio || '—'}</td>
                    <td className="small text-muted">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="text-end text-nowrap">
                      <button
                        className="btn btn-sm btn-outline-warning me-2"
                        onClick={() => handleEdit(user)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleDelete(user.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
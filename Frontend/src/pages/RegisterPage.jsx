import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUser } from '../services/userService';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    passwordHash: '',
    bio: '',
    profileImageUrl: '',
    role: 'ROLE_USER',
  });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setError('');
    const data = new FormData();
    data.append('file', file);

    try {
      const res = await fetch('http://localhost:8080/api/upload', {
        method: 'POST',
        body: data,
      });
      const result = await res.json();
      if (result.url) {
        setFormData((prev) => ({ ...prev, profileImageUrl: result.url }));
      } else {
        setError('Could not upload photo.');
      }
    } catch {
      setError('Photo upload failed. Ensure Spring Boot is running.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (uploading) return;
    setError('');
    try {
      await createUser(formData);
      navigate('/login');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Registration failed. Email may already be registered.'
      );
    }
  };

  return (
    <div className="bg-light min-vh-100 d-flex align-items-center py-5">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-md-7 col-lg-6">
            <div className="card shadow-sm border-0">
              <div className="card-body p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h3 className="fw-bold mb-0">Create Account</h3>
                  <Link to="/" className="text-decoration-none small">
                    &larr; Home
                  </Link>
                </div>

                {error && <div className="alert alert-danger">{error}</div>}

                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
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

                  <div className="mb-3">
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

                  <div className="mb-3">
                    <label className="form-label">Password *</label>
                    <input
                      type="password"
                      name="passwordHash"
                      className="form-control"
                      value={formData.passwordHash}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Account Role *</label>
                    <select
                      name="role"
                      className="form-select"
                      value={formData.role}
                      onChange={handleChange}
                    >
                      <option value="ROLE_USER">User (Explore &amp; Review)</option>
                      <option value="ROLE_TRAVELER">
                        Traveler (Share Routes &amp; Trips)
                      </option>
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Profile Photo</label>
                    <div className="d-flex align-items-center gap-3">
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control"
                        onChange={handlePhotoSelect}
                        disabled={uploading}
                      />
                      {formData.profileImageUrl && (
                        <img
                          src={formData.profileImageUrl}
                          alt="Preview"
                          width="44"
                          height="44"
                          className="rounded-circle object-fit-cover border"
                        />
                      )}
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Bio</label>
                    <textarea
                      name="bio"
                      rows="2"
                      className="form-control"
                      value={formData.bio}
                      onChange={handleChange}
                      placeholder="Tell us about your travel style..."
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary w-100"
                    disabled={uploading}
                  >
                    {uploading ? 'Uploading Photo...' : 'Register'}
                  </button>
                </form>

                <p className="text-center text-muted mt-3 mb-0 small">
                  Already have an account?{' '}
                  <Link to="/login" className="fw-semibold">
                    Login here
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
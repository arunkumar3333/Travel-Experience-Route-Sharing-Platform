import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import TravelerNavbar from '../components/TravelerNavbar';
import { getUserById, updateUser } from '../services/userService';
import api from '../services/api';
import './ProfilePage.css';

export default function ProfilePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const storedUser = JSON.parse(localStorage.getItem('currentUser') || 'null');

  const [user, setUser] = useState(storedUser);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    bio: '',
    profileImageUrl: '',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');

  const [isEditing, setIsEditing] = useState(
    searchParams.get('edit') === 'true'
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Keep edit mode in sync when clicking "Show Details" vs "Edit Profile" in navbar
  useEffect(() => {
    setIsEditing(searchParams.get('edit') === 'true');
    setSuccess('');
  }, [searchParams]);

  useEffect(() => {
    const loadProfile = async () => {
      if (!storedUser?.id) {
        setLoading(false);
        setError('Please log in to view your profile.');
        return;
      }

      try {
        setLoading(true);
        const res = await getUserById(storedUser.id);
        const data = res.data;
        setUser(data);
        setFormData({
          fullName: data.fullName || '',
          email: data.email || '',
          phone: data.phone || '',
          bio: data.bio || '',
          profileImageUrl: data.profileImageUrl || data.photoUrl || '',
        });
        setPhotoPreview(data.profileImageUrl || data.photoUrl || '');
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load profile.');
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [storedUser?.id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const uploadImage = async (file) => {
    const imgData = new FormData();
    imgData.append('file', file);
    const res = await api.post('/upload', imgData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.url || null;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      setSaving(true);
      let finalPhotoUrl = formData.profileImageUrl;

      if (photoFile) {
        finalPhotoUrl = await uploadImage(photoFile);
      }

      const payload = {
        ...user,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        bio: formData.bio.trim(),
        profileImageUrl: finalPhotoUrl,
      };

      const res = await updateUser(user.id, payload);
      const updated = res.data || payload;

      setUser(updated);
      localStorage.setItem('currentUser', JSON.stringify(updated));
      setPhotoFile(null);
      setSearchParams({}); // switch back to Show Details view
      setIsEditing(false);
      setSuccess('Profile updated successfully!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const avatarFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.fullName || 'User'
  )}&background=2563eb&color=fff&size=150`;

  return (
    <div className="profile-page">
      <TravelerNavbar />

      <div className="profile-container">
        <div className="profile-top-bar">
          <h2>{isEditing ? 'Edit Profile' : 'Profile Details'}</h2>
          <Link to="/traveler/dashboard" className="btn-back-profile">
            &larr; Back to Dashboard
          </Link>
        </div>

        <div className="profile-card">
          {error && <div className="profile-alert-error">{error}</div>}
          {success && <div className="profile-alert-success">{success}</div>}

          {loading ? (
            <p>Loading profile...</p>
          ) : (
            <>
              <div className="profile-header">
                <img
                  src={photoPreview || avatarFallback}
                  alt={user?.fullName || 'Profile'}
                  className="profile-avatar-large"
                  onError={(e) => {
                    e.target.src = avatarFallback;
                  }}
                />
                <div className="profile-header-info">
                  <h3>{user?.fullName || 'Traveler'}</h3>
                  <p>{user?.email}</p>
                  {user?.role && (
                    <span className="profile-role-badge">{user.role}</span>
                  )}
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    className="btn-edit-profile"
                    onClick={() => {
                      setSearchParams({ edit: 'true' });
                      setIsEditing(true);
                      setSuccess('');
                    }}
                  >
                    Edit Profile
                  </button>
                )}
              </div>

              {!isEditing ? (
                <div className="profile-details-grid">
                  <div className="profile-detail-item">
                    <span className="detail-label">Full Name</span>
                    <span className="detail-value">{user?.fullName || '—'}</span>
                  </div>
                  <div className="profile-detail-item">
                    <span className="detail-label">Email</span>
                    <span className="detail-value">{user?.email || '—'}</span>
                  </div>
                  <div className="profile-detail-item">
                    <span className="detail-label">Phone</span>
                    <span className="detail-value">{user?.phone || '—'}</span>
                  </div>
                  <div className="profile-detail-item">
                    <span className="detail-label">Role</span>
                    <span className="detail-value">{user?.role || '—'}</span>
                  </div>
                  <div className="profile-detail-item full-width">
                    <span className="detail-label">Bio</span>
                    <span className="detail-value">
                      {user?.bio || 'No bio added yet.'}
                    </span>
                  </div>
                </div>
              ) : (
                <form className="profile-form" onSubmit={handleSave}>
                  <div className="form-group">
                    <label htmlFor="profilePhoto">Profile Photo</label>
                    <input
                      id="profilePhoto"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="fullName">Full Name</label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      value={formData.fullName}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="email">Email</label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="phone">Phone</label>
                    <input
                      id="phone"
                      name="phone"
                      type="text"
                      value={formData.phone}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="bio">Bio</label>
                    <textarea
                      id="bio"
                      name="bio"
                      rows={3}
                      value={formData.bio}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="profile-form-actions">
                    <button
                      type="button"
                      className="btn-cancel-profile"
                      onClick={() => {
                        setSearchParams({});
                        setIsEditing(false);
                        setPhotoFile(null);
                        setPhotoPreview(
                          user?.profileImageUrl || user?.photoUrl || ''
                        );
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn-save-profile"
                      disabled={saving}
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
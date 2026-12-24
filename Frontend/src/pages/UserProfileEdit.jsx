import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import UserNavbar from '../components/UserNavbar';
import api from '../services/api';
import './UserProfileEdit.css';

const BACKEND_BASE_URL = 'http://localhost:8080';
const USERS_BASE = '/user';
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
  } catch {
    return null;
  }
};

const extractUser = (res) => {
  const raw = res?.data?.data ?? res?.data ?? res;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  return null;
};

const extractRawImage = (user) =>
  user?.profileImageUrl ||
  user?.profileImage ||
  user?.imageUrl ||
  user?.profilePicture ||
  user?.avatar ||
  '';

function resolveProfileImg(path) {
  if (!path) return '';
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:')
  ) {
    return path;
  }
  return path.startsWith('/')
    ? `${BACKEND_BASE_URL}${path}`
    : `${BACKEND_BASE_URL}/uploads/${path}`;
}

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read the selected image.'));
    reader.readAsDataURL(file);
  });

const formatJoinedDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export default function UserProfileEdit() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const serverUserRef = useRef(null);

  const storedUser = getCurrentUser();
  const userId = storedUser?.id ?? null;

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    bio: '',
    profileImageUrl: '',
  });
  const [originalImageUrl, setOriginalImageUrl] = useState('');
  const [userMeta, setUserMeta] = useState({ role: '', createdAt: '' });

  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState('');
  const [imgError, setImgError] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fetchWarning, setFetchWarning] = useState('');

  // Load latest user record from backend (falls back to localStorage)
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    const hydrateFromUser = (u) => {
      const rawImg = extractRawImage(u);
      serverUserRef.current = u;
      setForm({
        fullName: u?.fullName || u?.name || u?.username || '',
        email: u?.email || '',
        bio: u?.bio || '',
        profileImageUrl: rawImg,
      });
      setOriginalImageUrl(rawImg);
      setUserMeta({
        role: u?.role || 'USER',
        createdAt: u?.createdAt || '',
      });
      setImgError(false);
    };

    const loadProfile = async () => {
      setLoading(true);
      setFetchWarning('');

      // Show saved localStorage data immediately while refreshing from backend
      hydrateFromUser(storedUser);

      try {
        const res = await api.get(`${USERS_BASE}/fetch/${userId}`);
        if (cancelled) return;
        const fresh = extractUser(res);
        if (fresh?.id != null) {
          hydrateFromUser({ ...storedUser, ...fresh });
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to fetch latest profile:', err);
        setFetchWarning(
          'Showing saved profile data because the latest account details could not be loaded.'
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProfile();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Clean up object URLs created for local file preview
  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  const displayedImg = filePreviewUrl || resolveProfileImg(form.profileImageUrl);
  const initial = (form.fullName || 'U').trim().charAt(0).toUpperCase() || 'U';
  const hasUploadedNewFile = Boolean(selectedFile);
  const isDataUrlValue =
    typeof form.profileImageUrl === 'string' &&
    form.profileImageUrl.startsWith('data:');

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setError('');
    setSuccess('');

    if (name === 'profileImageUrl') {
      // Typing a URL replaces any pending local file selection
      if (selectedFile) setSelectedFile(null);
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
        setFilePreviewUrl('');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
      setImgError(false);
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setSuccess('');

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, WEBP, etc.).');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setError('Please choose an image smaller than 2 MB.');
      e.target.value = '';
      return;
    }

    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setSelectedFile(file);
    setFilePreviewUrl(URL.createObjectURL(file));
    setImgError(false);
  };

  const handleRemovePhoto = () => {
    setError('');
    setSuccess('');
    setSelectedFile(null);
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl('');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    setForm((prev) => ({ ...prev, profileImageUrl: '' }));
    setImgError(false);
  };

  const handleResetToOriginalPhoto = () => {
    setError('');
    setSuccess('');
    setSelectedFile(null);
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl('');
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    setForm((prev) => ({ ...prev, profileImageUrl: originalImageUrl }));
    setImgError(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = form.fullName.trim();
    const trimmedEmail = form.email.trim();
    const trimmedBio = form.bio.trim();

    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    if (!trimmedEmail) {
      setError('Email address is required.');
      return;
    }

    try {
      setSaving(true);

      let finalProfileImageUrl = form.profileImageUrl.trim();

      // If a new file was picked, convert to data URL for saving
      // (If your backend has a dedicated multipart upload endpoint, call it here instead
      //  and assign its returned path/URL to finalProfileImageUrl.)
      if (selectedFile) {
        finalProfileImageUrl = await fileToDataUrl(selectedFile);
      }

      const baseUser = serverUserRef.current || storedUser || {};
      const payload = {
        ...baseUser,
        id: userId,
        fullName: trimmedName,
        email: trimmedEmail,
        bio: trimmedBio,
        profileImageUrl: finalProfileImageUrl || null,
        role: baseUser.role || userMeta.role || 'USER',
      };

      const res = await api.put(`${USERS_BASE}/update/${userId}`, payload);
      const serverUpdated = extractUser(res);

      // Update localStorage without storing passwordHash in the browser
      const updatedUser = {
        ...storedUser,
        fullName: trimmedName,
        email: trimmedEmail,
        bio: trimmedBio,
        profileImageUrl: finalProfileImageUrl || '',
        role: payload.role,
        ...(serverUpdated || {}),
      };
      delete updatedUser.passwordHash;

      localStorage.setItem('currentUser', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('routeshare-user-updated'));

      serverUserRef.current = { ...baseUser, ...(serverUpdated || updatedUser) };
      setForm({
        fullName: updatedUser.fullName || '',
        email: updatedUser.email || '',
        bio: updatedUser.bio || '',
        profileImageUrl: extractRawImage(updatedUser),
      });
      setOriginalImageUrl(extractRawImage(updatedUser));
      setSelectedFile(null);
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
        setFilePreviewUrl('');
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
      setImgError(false);
      setSuccess('Profile updated successfully.');
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (typeof err.response?.data === 'string' ? err.response.data : '') ||
        err.message ||
        'Failed to update profile.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  if (!userId) {
    return (
      <div className="upe-page">
        <UserNavbar />
        <main className="upe-container">
          <div className="upe-card upe-empty">
            <h2>Please log in to edit your profile</h2>
            <p>You need an active account session to view or update your details.</p>
            <Link to="/login" className="upe-btn upe-btn-primary">
              Go to Login
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="upe-page">
      <UserNavbar />

      <main className="upe-container">
        <div className="upe-top-bar">
          <Link to="/user/dashboard" className="upe-back-link">
            &larr; Back to Dashboard
          </Link>
        </div>

        <section className="upe-card">
          <div className="upe-banner">
            <div className="upe-banner-text">
              <h1>Edit Profile</h1>
              <p>View your account photo and keep your profile details up to date.</p>
            </div>
            {userMeta.role && (
              <span className="upe-role-chip">{userMeta.role}</span>
            )}
          </div>

          {loading ? (
            <div className="upe-loading">Loading your profile...</div>
          ) : (
            <form className="upe-form" onSubmit={handleSubmit}>
              {fetchWarning && (
                <div className="upe-alert upe-alert-info">{fetchWarning}</div>
              )}
              {error && <div className="upe-alert upe-alert-error">{error}</div>}
              {success && (
                <div className="upe-alert upe-alert-success">{success}</div>
              )}

              {/* Profile Photo Section */}
              <div className="upe-avatar-section">
                <div className="upe-avatar-wrap">
                  {displayedImg && !imgError ? (
                    <img
                      src={displayedImg}
                      alt={form.fullName || 'Profile photo'}
                      className="upe-avatar-img"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <div className="upe-avatar-fallback" aria-label="Default avatar">
                      {initial}
                    </div>
                  )}
                </div>

                <div className="upe-avatar-info">
                  <h3>Profile Photo</h3>
                  <p className="upe-avatar-hint">
                    {hasUploadedNewFile
                      ? `New photo selected: ${selectedFile.name}`
                      : originalImageUrl
                      ? 'Showing the profile image uploaded with your account.'
                      : 'No profile photo uploaded yet.'}
                  </p>

                  <div className="upe-avatar-actions">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="upe-file-input"
                      onChange={handleFileChange}
                    />
                    <button
                      type="button"
                      className="upe-btn upe-btn-outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {displayedImg && !imgError ? 'Change Photo' : 'Upload Photo'}
                    </button>

                    {(hasUploadedNewFile ||
                      form.profileImageUrl !== originalImageUrl) && (
                      <button
                        type="button"
                        className="upe-btn upe-btn-ghost"
                        onClick={handleResetToOriginalPhoto}
                      >
                        Reset
                      </button>
                    )}

                    {(displayedImg || form.profileImageUrl) && (
                      <button
                        type="button"
                        className="upe-btn upe-btn-danger-outline"
                        onClick={handleRemovePhoto}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Fields */}
              <div className="upe-grid">
                <div className="upe-field">
                  <label htmlFor="fullName">Full Name</label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    value={form.fullName}
                    onChange={handleInputChange}
                    placeholder="Enter your full name"
                    required
                  />
                </div>

                <div className="upe-field">
                  <label htmlFor="email">Email Address</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleInputChange}
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </div>

              <div className="upe-field">
                <label htmlFor="profileImageUrl">
                  Profile Image URL <span className="upe-optional">(optional)</span>
                </label>
                <input
                  id="profileImageUrl"
                  name="profileImageUrl"
                  type="text"
                  value={isDataUrlValue ? '' : form.profileImageUrl}
                  onChange={handleInputChange}
                  placeholder={
                    isDataUrlValue
                      ? 'Embedded image saved — paste an https:// URL to replace it'
                      : 'https://example.com/photo.jpg or uploaded filename'
                  }
                />
              </div>

              <div className="upe-field">
                <label htmlFor="bio">
                  Bio <span className="upe-optional">(optional)</span>
                </label>
                <textarea
                  id="bio"
                  name="bio"
                  rows={4}
                  value={form.bio}
                  onChange={handleInputChange}
                  placeholder="Tell fellow explorers a little about yourself..."
                />
              </div>

              {userMeta.createdAt && (
                <p className="upe-meta-note">
                  Member since {formatJoinedDate(userMeta.createdAt)}
                </p>
              )}

              <div className="upe-form-actions">
                <button
                  type="button"
                  className="upe-btn upe-btn-ghost"
                  onClick={() => navigate('/user/dashboard')}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="upe-btn upe-btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import './UserNavbar.css';

const BACKEND_BASE_URL = 'http://localhost:8080';

const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
  } catch {
    return null;
  }
};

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

export default function UserNavbar({ searchTerm, onSearchChange }) {
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);
  const mobileMenuRef = useRef(null);

  const [currentUser, setCurrentUser] = useState(getCurrentUser);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [localSearch, setLocalSearch] = useState('');

  const isControlled = typeof onSearchChange === 'function';
  const currentSearch = isControlled ? searchTerm ?? '' : localSearch;

  const userName =
    currentUser?.fullName || currentUser?.name || currentUser?.username || 'User';
  const firstName = userName.trim().split(/\s+/)[0] || 'User';
  const userEmail = currentUser?.email || '';
  const rawImg =
    currentUser?.profileImageUrl ||
    currentUser?.profileImage ||
    currentUser?.imageUrl ||
    currentUser?.profilePicture ||
    currentUser?.avatar ||
    '';
  const profileImg = resolveProfileImg(rawImg);
  const initial = userName.trim().charAt(0).toUpperCase() || 'U';

  // Keep user info synced after editing profile or logging in on another tab
  useEffect(() => {
    const syncUser = () => setCurrentUser(getCurrentUser());
    syncUser();
    window.addEventListener('storage', syncUser);
    window.addEventListener('routeshare-user-updated', syncUser);
    return () => {
      window.removeEventListener('storage', syncUser);
      window.removeEventListener('routeshare-user-updated', syncUser);
    };
  }, [location.pathname]);

  // Close menus on route change
  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  // Retry avatar image if the URL changes
  useEffect(() => {
    setImgError(false);
  }, [profileImg]);

  // Outside click and Escape key handlers
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target)) {
        setMobileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSearchInput = (e) => {
    const value = e.target.value;
    if (isControlled) {
      onSearchChange(value);
    } else {
      setLocalSearch(value);
    }
  };

  const handleClearSearch = () => {
    if (isControlled) {
      onSearchChange('');
    } else {
      setLocalSearch('');
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = currentSearch.trim();
    if (!isControlled) {
      navigate(
        q ? `/user/dashboard?q=${encodeURIComponent(q)}` : '/user/dashboard'
      );
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('token');
    setCurrentUser(null);
    setMenuOpen(false);
    setMobileOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `user-nav-link${isActive ? ' active' : ''}`;

  return (
    <header className="user-navbar" ref={mobileMenuRef}>
      <nav className="user-navbar-inner" aria-label="Primary navigation">
        {/* Brand */}
        <Link to="/user/dashboard" className="user-nav-brand">
          <span className="user-brand-mark" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="6" cy="18" r="2.5" />
              <circle cx="18" cy="6" r="2.5" />
              <path d="M8.5 18h2a3.5 3.5 0 0 0 3.5-3.5v-5A3.5 3.5 0 0 1 15.5 6" />
            </svg>
          </span>
          <span className="user-brand-text">RouteShare</span>
          <span className="user-role-badge">User</span>
        </Link>

        {/* Search */}
        <form
          className="user-nav-search"
          onSubmit={handleSearchSubmit}
          role="search"
        >
          <svg
            className="user-nav-search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>

          <input
            type="text"
            className="user-nav-search-input"
            placeholder="Search title, place, description, or tag..."
            value={currentSearch}
            onChange={handleSearchInput}
            aria-label="Search trips"
          />

          {currentSearch && (
            <button
              type="button"
              className="user-nav-search-clear"
              onClick={handleClearSearch}
              aria-label="Clear search"
            >
              &times;
            </button>
          )}
        </form>

        {/* Right Controls */}
        <div className="user-nav-right">
          <div className={`user-nav-links${mobileOpen ? ' mobile-open' : ''}`}>
            <NavLink to="/user/dashboard" end className={navLinkClass}>
              <svg
                className="user-nav-link-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
              </svg>
              <span>Dashboard</span>
            </NavLink>

            <NavLink to="/support" className={navLinkClass}>
              <svg
                className="user-nav-link-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span>Support</span>
            </NavLink>

            <NavLink to="/about" className={navLinkClass}>
              <svg
                className="user-nav-link-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>About</span>
            </NavLink>

            <NavLink to="/user/saved" className={navLinkClass}>
              <svg
                className="user-nav-link-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              <span>Saved</span>
            </NavLink>
          </div>

          <span className="user-nav-divider" aria-hidden="true" />

          {/* Profile Dropdown */}
          <div className="user-profile-menu" ref={dropdownRef}>
            <button
              type="button"
              className={`user-profile-btn${menuOpen ? ' open' : ''}`}
              onClick={() => {
                setMobileOpen(false);
                setMenuOpen((prev) => !prev);
              }}
              aria-label="Open profile menu"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              title={userName}
            >
              {profileImg && !imgError ? (
                <img
                  src={profileImg}
                  alt={userName}
                  className="user-avatar-img"
                  onError={() => setImgError(true)}
                />
              ) : (
                <span className="user-avatar-fallback">{initial}</span>
              )}
              <span className="user-profile-name">{firstName}</span>
              <svg
                className="user-profile-chevron"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {menuOpen && (
              <div className="user-profile-dropdown" role="menu">
                <div className="user-dropdown-header">
                  {profileImg && !imgError ? (
                    <img
                      src={profileImg}
                      alt=""
                      className="user-dropdown-avatar"
                    />
                  ) : (
                    <span className="user-dropdown-avatar fallback">
                      {initial}
                    </span>
                  )}
                  <div className="user-dropdown-user-meta">
                    <span className="user-dropdown-name">{userName}</span>
                    <span className="user-dropdown-email">
                      {userEmail || 'Explorer Account'}
                    </span>
                  </div>
                </div>

                <div className="user-dropdown-divider" />

                <button
                  type="button"
                  role="menuitem"
                  className="user-dropdown-item"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/user/profile/edit');
                  }}
                >
                  <svg
                    className="user-dropdown-item-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                  <span>Edit Profile</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="user-dropdown-item user-dropdown-logout"
                  onClick={handleLogout}
                >
                  <svg
                    className="user-dropdown-item-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            className={`user-mobile-toggle${mobileOpen ? ' open' : ''}`}
            onClick={() => {
              setMenuOpen(false);
              setMobileOpen((prev) => !prev);
            }}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            )}
          </button>
        </div>
      </nav>
    </header>
  );
}
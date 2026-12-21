import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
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
  const dropdownRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [localSearch, setLocalSearch] = useState('');

  const isControlled = typeof onSearchChange === 'function';
  const currentSearch = isControlled ? searchTerm ?? '' : localSearch;

  const currentUser = getCurrentUser();
  const userName =
    currentUser?.fullName || currentUser?.name || currentUser?.username || 'User';
  const rawImg =
    currentUser?.profileImage ||
    currentUser?.imageUrl ||
    currentUser?.profilePicture ||
    currentUser?.avatar ||
    '';
  const profileImg = resolveProfileImg(rawImg);
  const initial = userName.charAt(0).toUpperCase();

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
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
      navigate(q ? `/user/dashboard?q=${encodeURIComponent(q)}` : '/user/dashboard');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('token');
    setMenuOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `user-nav-link${isActive ? ' active' : ''}`;

  return (
    <nav className="user-navbar" aria-label="Primary navigation">
      <Link to="/user/dashboard" className="user-nav-brand">
        <span className="user-brand-text">RouteShare</span>
        <span className="user-role-badge">User</span>
      </Link>

      <form className="user-nav-search" onSubmit={handleSearchSubmit} role="search">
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

      <div className="user-nav-links">
        <NavLink to="/support" className={navLinkClass}>
          Support
        </NavLink>
        <NavLink to="/about" className={navLinkClass}>
          About
        </NavLink>

        {/* TODO (Other Dev): Build Saved Trips page at /user/saved */}
        <NavLink to="/user/saved" className={navLinkClass}>
          Saved
        </NavLink>

        <div className="user-profile-menu" ref={dropdownRef}>
          <button
            type="button"
            className={`user-profile-btn${menuOpen ? ' open' : ''}`}
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Open profile menu"
            aria-expanded={menuOpen}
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
          </button>

          {menuOpen && (
            <div className="user-profile-dropdown" role="menu">
              <div className="user-dropdown-header">
                <span className="user-dropdown-name">{userName}</span>
                <span className="user-dropdown-role">Explorer Account</span>
              </div>
              <button
                type="button"
                role="menuitem"
                className="user-dropdown-item"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/user/profile/edit');
                }}
              >
                Edit Profile
              </button>
              <button
                type="button"
                role="menuitem"
                className="user-dropdown-item user-dropdown-logout"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
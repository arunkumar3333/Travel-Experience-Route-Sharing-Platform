import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import './TravelerNavbar.css';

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

function getPageTitle(pathname) {
  if (pathname.startsWith('/traveler/dashboard')) return 'Dashboard';
  if (pathname.startsWith('/trips/new')) return 'Create Trip';
  if (pathname.startsWith('/trips/edit')) return 'Edit Trip';
  if (pathname.startsWith('/trips/')) return 'Trip Details';
  if (pathname.startsWith('/route-segments')) return 'Route Segments';
  if (pathname.startsWith('/waypoints')) return 'Waypoints';
  if (pathname.startsWith('/trip-costs/breakdown')) return 'Cost Breakdown';
  if (pathname.startsWith('/trip-costs')) return 'Trip Cost';
  if (pathname.startsWith('/trip-tags')) return 'Trip Tags';
  if (pathname.startsWith('/profile')) return 'My Profile';
  if (pathname.startsWith('/about')) return 'About';
  if (pathname.startsWith('/support')) return 'Support';
  return 'Traveler Workspace';
}

export default function TravelerNavbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef(null);

  const isRouteActive =
    location.pathname.startsWith('/route-segments') ||
    location.pathname.startsWith('/waypoints');
  const isCostActive = location.pathname.startsWith('/trip-costs');

  const [currentUser, setCurrentUser] = useState(getCurrentUser);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({
    route: isRouteActive,
    cost: isCostActive,
  });

  const fullName =
    currentUser?.fullName || currentUser?.name || currentUser?.username || 'Traveler';
  const firstName = fullName.trim().split(/\s+/)[0] || 'Traveler';
  const userEmail = currentUser?.email || '';
  const rawImg =
    currentUser?.profileImageUrl ||
    currentUser?.photoUrl ||
    currentUser?.profileImage ||
    currentUser?.imageUrl ||
    '';
  const profileImg = resolveProfileImg(rawImg);
  const initial = fullName.trim().charAt(0).toUpperCase() || 'T';
  const pageTitle = getPageTitle(location.pathname);

  // Add shell offset padding to body while a Traveler page is mounted
  useLayoutEffect(() => {
    document.body.classList.add('trv-shell-active');
    return () => {
      document.body.classList.remove('trv-shell-active');
      document.body.classList.remove('trv-mobile-lock');
    };
  }, []);

  // Lock background scroll while mobile sidebar drawer is open
  useEffect(() => {
    document.body.classList.toggle('trv-mobile-lock', mobileOpen);
  }, [mobileOpen]);

  // Keep user info synced after profile updates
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

  // Auto-expand active sidebar group and close overlays on route change
  useEffect(() => {
    setProfileOpen(false);
    setMobileOpen(false);
    if (isRouteActive) {
      setExpandedGroups((prev) => ({ ...prev, route: true }));
    }
    if (isCostActive) {
      setExpandedGroups((prev) => ({ ...prev, cost: true }));
    }
  }, [location.pathname, isRouteActive, isCostActive]);

  // Retry avatar image if URL changes
  useEffect(() => {
    setImgError(false);
  }, [profileImg]);

  // Outside click and Escape key handling
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setProfileOpen(false);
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

  const toggleGroup = (group) => {
    setExpandedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const closeAll = () => {
    setProfileOpen(false);
    setMobileOpen(false);
  };

  const handleLogout = () => {
    closeAll();
    localStorage.removeItem('currentUser');
    localStorage.removeItem('token');
    setCurrentUser(null);
    navigate('/login');
  };

  const sideLinkClass = ({ isActive }) =>
    `trv-sb-link${isActive ? ' active' : ''}`;

  const subLinkClass = ({ isActive }) =>
    `trv-sb-sublink${isActive ? ' active' : ''}`;

  const topLinkClass = ({ isActive }) =>
    `trv-tb-link${isActive ? ' active' : ''}`;

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="trv-sb-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`trv-sidebar${mobileOpen ? ' open' : ''}`}
        aria-label="Traveler sidebar navigation"
      >
        <div className="trv-sb-brand-row">
          <Link
            to="/traveler/dashboard"
            className="trv-sb-brand"
            onClick={closeAll}
          >
            <span className="trv-sb-logo-mark" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="6" cy="18" r="2.5" />
                <circle cx="18" cy="6" r="2.5" />
                <path d="M8.5 18h2a3.5 3.5 0 0 0 3.5-3.5v-5A3.5 3.5 0 0 1 15.5 6" />
              </svg>
            </span>
            <span className="trv-sb-brand-text">RouteShare</span>
          </Link>

          <button
            type="button"
            className="trv-sb-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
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
          </button>
        </div>

        <nav className="trv-sb-nav">
          <div className="trv-sb-section-label">Menu</div>

          <NavLink
            to="/traveler/dashboard"
            end
            className={sideLinkClass}
            onClick={closeAll}
          >
            <svg
              className="trv-sb-icon"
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

          <NavLink
            to="/trips/new"
            className={sideLinkClass}
            onClick={closeAll}
          >
            <svg
              className="trv-sb-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
            <span>Create Trip</span>
          </NavLink>

          {/* Route Segment Accordion */}
          <div className="trv-sb-group">
            <button
              type="button"
              className={`trv-sb-link trv-sb-group-btn${
                isRouteActive ? ' parent-active' : ''
              }`}
              onClick={() => toggleGroup('route')}
              aria-expanded={expandedGroups.route}
              aria-controls="trv-sub-route"
            >
              <svg
                className="trv-sb-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
                <line x1="9" y1="3" x2="9" y2="18" />
                <line x1="15" y1="6" x2="15" y2="21" />
              </svg>
              <span>Route Segment</span>
              <svg
                className={`trv-sb-chevron${expandedGroups.route ? ' rotated' : ''}`}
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

            {expandedGroups.route && (
              <div id="trv-sub-route" className="trv-sb-submenu">
                <NavLink
                  to="/route-segments/new"
                  className={subLinkClass}
                  onClick={closeAll}
                >
                  Create Route Segment
                </NavLink>
                <NavLink
                  to="/waypoints"
                  className={subLinkClass}
                  onClick={closeAll}
                >
                  Waypoint
                </NavLink>
              </div>
            )}
          </div>

          {/* Trip Cost Accordion */}
          <div className="trv-sb-group">
            <button
              type="button"
              className={`trv-sb-link trv-sb-group-btn${
                isCostActive ? ' parent-active' : ''
              }`}
              onClick={() => toggleGroup('cost')}
              aria-expanded={expandedGroups.cost}
              aria-controls="trv-sub-cost"
            >
              <svg
                className="trv-sb-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 7H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
                <path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2" />
                <circle cx="16" cy="13" r="1.25" />
              </svg>
              <span>Trip Cost</span>
              <svg
                className={`trv-sb-chevron${expandedGroups.cost ? ' rotated' : ''}`}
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

            {expandedGroups.cost && (
              <div id="trv-sub-cost" className="trv-sb-submenu">
                <NavLink
                  to="/trip-costs/new"
                  className={subLinkClass}
                  onClick={closeAll}
                >
                  Create Trip Cost
                </NavLink>
                <NavLink
                  to="/trip-costs/breakdown"
                  className={subLinkClass}
                  onClick={closeAll}
                >
                  Cost Breakdown
                </NavLink>
              </div>
            )}
          </div>

          <NavLink
            to="/trip-tags"
            className={sideLinkClass}
            onClick={closeAll}
          >
            <svg
              className="trv-sb-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            <span>Trip Tags</span>
          </NavLink>
        </nav>

        {/* Bottom Sidebar Footer */}
        <div className="trv-sb-footer">
          <button
            type="button"
            className="trv-sb-logout"
            onClick={handleLogout}
          >
            <svg
              className="trv-sb-icon"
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
      </aside>

      {/* Top Bar */}
      <header className="trv-topbar">
        <div className="trv-tb-left">
          <button
            type="button"
            className="trv-tb-menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
          >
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
          </button>

          <div className="trv-tb-title-wrap">
            <span className="trv-tb-role-pill">Traveler</span>
            <span className="trv-tb-sep" aria-hidden="true">/</span>
            <span className="trv-tb-page-title">{pageTitle}</span>
          </div>
        </div>

        <nav className="trv-tb-right" aria-label="Secondary navigation">
          <NavLink to="/about" className={topLinkClass} onClick={closeAll}>
            <svg
              className="trv-tb-icon"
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

          <NavLink to="/support" className={topLinkClass} onClick={closeAll}>
            <svg
              className="trv-tb-icon"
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

          <span className="trv-tb-divider" aria-hidden="true" />

          {/* Profile Menu */}
          <div className="trv-tb-profile" ref={profileRef}>
            <button
              type="button"
              className={`trv-tb-profile-btn${profileOpen ? ' open' : ''}`}
              onClick={() => setProfileOpen((prev) => !prev)}
              aria-label="Open profile menu"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              title={fullName}
            >
              {profileImg && !imgError ? (
                <img
                  src={profileImg}
                  alt={fullName}
                  className="trv-tb-avatar"
                  onError={() => setImgError(true)}
                />
              ) : (
                <span className="trv-tb-avatar fallback">{initial}</span>
              )}
              <span className="trv-tb-profile-name">{firstName}</span>
              <svg
                className={`trv-tb-chevron${profileOpen ? ' rotated' : ''}`}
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

            {profileOpen && (
              <div className="trv-tb-dropdown" role="menu">
                <div className="trv-tb-dd-header">
                  {profileImg && !imgError ? (
                    <img
                      src={profileImg}
                      alt=""
                      className="trv-tb-dd-avatar"
                    />
                  ) : (
                    <span className="trv-tb-dd-avatar fallback">
                      {initial}
                    </span>
                  )}
                  <div className="trv-tb-dd-meta">
                    <span className="trv-tb-dd-name">{fullName}</span>
                    <span className="trv-tb-dd-email">
                      {userEmail || 'Traveler Account'}
                    </span>
                  </div>
                </div>

                <div className="trv-tb-dd-divider" />

                <Link
                  to="/profile"
                  className="trv-tb-dd-item"
                  role="menuitem"
                  onClick={closeAll}
                >
                  <svg
                    className="trv-tb-dd-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20a8 8 0 0 1 16 0" />
                  </svg>
                  <span>Show Details</span>
                </Link>

                <Link
                  to="/profile?edit=true"
                  className="trv-tb-dd-item"
                  role="menuitem"
                  onClick={closeAll}
                >
                  <svg
                    className="trv-tb-dd-icon"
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
                </Link>

                <div className="trv-tb-dd-divider" />

                <button
                  type="button"
                  role="menuitem"
                  className="trv-tb-dd-item logout"
                  onClick={handleLogout}
                >
                  <svg
                    className="trv-tb-dd-icon"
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
        </nav>
      </header>
    </>
  );
}
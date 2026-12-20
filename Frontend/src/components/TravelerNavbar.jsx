import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './TravelerNavbar.css';

export default function TravelerNavbar() {
  const navigate = useNavigate();
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
  const [openMenu, setOpenMenu] = useState(null);
  const navRef = useRef(null);

  const toggleMenu = (menu) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  const closeMenus = () => setOpenMenu(null);

  // Close any open dropdown when clicking outside the navbar
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        closeMenus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    closeMenus();
    localStorage.removeItem('currentUser');
    navigate('/login');
  };

  const avatarFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    currentUser?.fullName || 'User'
  )}&background=2563eb&color=fff`;

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark shadow-sm" ref={navRef}>
      <div className="container">
        <Link
          className="navbar-brand fw-bold"
          to="/traveler/dashboard"
          onClick={closeMenus}
        >
          RouteShare <span className="badge bg-info text-dark ms-1">Traveler</span>
        </Link>

        <div className="d-flex flex-wrap align-items-center gap-3">
          <Link
            className="nav-link text-light"
            to="/traveler/dashboard"
            onClick={closeMenus}
          >
            Dashboard
          </Link>

          <Link
            className="btn btn-sm btn-success"
            to="/trips/new"
            onClick={closeMenus}
          >
            + Create Trip
          </Link>

          {/* Route Segment Dropdown */}
          <div className="position-relative">
            <button
              type="button"
              className="btn btn-sm btn-outline-light dropdown-toggle"
              onClick={() => toggleMenu('route')}
            >
              Route Segment
            </button>
            {openMenu === 'route' && (
              <div
                className="dropdown-menu dropdown-menu-end show mt-1 shadow"
                style={{ position: 'absolute', right: 0, zIndex: 1050 }}
              >
                <Link
                  className="dropdown-item"
                  to="/route-segments/new"
                  onClick={closeMenus}
                >
                  Create Route Segment
                </Link>
                <Link
                  className="dropdown-item"
                  to="/waypoints"
                  onClick={closeMenus}
                >
                  Waypoint
                </Link>
              </div>
            )}
          </div>

          {/* Trip Cost Dropdown */}
          <div className="position-relative">
            <button
              type="button"
              className="btn btn-sm btn-outline-light dropdown-toggle"
              onClick={() => toggleMenu('cost')}
            >
              Trip Cost
            </button>
            {openMenu === 'cost' && (
              <div
                className="dropdown-menu dropdown-menu-end show mt-1 shadow"
                style={{ position: 'absolute', right: 0, zIndex: 1050 }}
              >
                <Link
                  className="dropdown-item"
                  to="/trip-costs/new"
                  onClick={closeMenus}
                >
                  Create Trip Cost
                </Link>
                <Link
                  className="dropdown-item"
                  to="/trip-costs/breakdown"
                  onClick={closeMenus}
                >
                  Cost Breakdown
                </Link>
              </div>
            )}
          </div>

          <Link
            className="nav-link text-light"
            to="/trip-tags"
            onClick={closeMenus}
          >
            Trip Tag
          </Link>

          {/* Profile Photo Dropdown */}
          <div className="position-relative">
            <button
              type="button"
              className="nav-profile-btn"
              onClick={() => toggleMenu('profile')}
              title={currentUser?.fullName || 'Profile'}
            >
              <img
                src={
                  currentUser?.profileImageUrl ||
                  currentUser?.photoUrl ||
                  avatarFallback
                }
                alt="Profile"
                className="nav-profile-avatar"
                onError={(e) => {
                  e.target.src = avatarFallback;
                }}
              />
            </button>

            {openMenu === 'profile' && (
              <div
                className="dropdown-menu dropdown-menu-end show mt-2 shadow"
                style={{ position: 'absolute', right: 0, zIndex: 1050, minWidth: '190px' }}
              >
                <div className="px-3 py-2 border-bottom">
                  <div className="fw-semibold text-dark small">
                    {currentUser?.fullName || 'Traveler'}
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>
                    {currentUser?.email || ''}
                  </div>
                </div>

                <Link
                  className="dropdown-item"
                  to="/profile"
                  onClick={closeMenus}
                >
                  Show Details
                </Link>

                <Link
                  className="dropdown-item"
                  to="/profile?edit=true"
                  onClick={closeMenus}
                >
                  Edit Profile
                </Link>

                <div className="dropdown-divider" />

                <button
                  type="button"
                  className="dropdown-item text-danger"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
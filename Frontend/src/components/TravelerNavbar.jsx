import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

export default function TravelerNavbar() {
  const navigate = useNavigate();
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
  const [openMenu, setOpenMenu] = useState(null);

  const toggleMenu = (menu) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  const closeMenus = () => setOpenMenu(null);

  const handleLogout = () => {
    closeMenus();
    localStorage.removeItem('currentUser');
    navigate('/login');
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark shadow-sm">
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
                  to="/waypoints/new"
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

          {currentUser && (
            <span className="badge bg-secondary">{currentUser.fullName}</span>
          )}

          <button
            type="button"
            onClick={handleLogout}
            className="btn btn-sm btn-outline-danger"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
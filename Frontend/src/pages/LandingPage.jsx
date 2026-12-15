import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="bg-light min-vh-100 d-flex flex-column">
      {/* Top Navbar */}
      <nav className="navbar navbar-dark bg-dark px-4 py-3">
        <span className="navbar-brand fw-bold fs-4">
          Travel Experience &amp; Route Sharing
        </span>
        <div className="d-flex gap-2">
          <Link to="/login" className="btn btn-outline-light">
            Login
          </Link>
          <Link to="/register" className="btn btn-primary">
            Register
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="container my-auto py-5 text-center">
        <div className="row justify-content-center">
          <div className="col-lg-8">
            <h1 className="display-4 fw-bold mb-3">
              Discover Real Routes &amp; Share Your Journeys
            </h1>
            <p className="lead text-muted mb-4">
              Explore curated travel itineraries, hidden gems, and authentic
              experiences shared by fellow travelers—or document your own trips.
            </p>
            <div className="d-flex justify-content-center gap-3">
              <Link to="/register" className="btn btn-primary btn-lg px-4">
                Get Started — Register
              </Link>
              <Link to="/login" className="btn btn-outline-dark btn-lg px-4">
                Login
              </Link>
            </div>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="row g-4 mt-5 text-start">
          <div className="col-md-4">
            <div className="card h-100 shadow-sm border-0 p-3">
              <div className="card-body">
                <h5 className="card-title fw-bold">Plan &amp; Share Routes</h5>
                <p className="card-text text-muted">
                  Map out stops, budget tips, and road conditions for fellow
                  explorers.
                </p>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card h-100 shadow-sm border-0 p-3">
              <div className="card-body">
                <h5 className="card-title fw-bold">Authentic Experiences</h5>
                <p className="card-text text-muted">
                  Read honest trip stories and reviews before booking your next
                  adventure.
                </p>
              </div>
            </div>
          </div>
          <div className="col-md-4">
            <div className="card h-100 shadow-sm border-0 p-3">
              <div className="card-body">
                <h5 className="card-title fw-bold">Traveler Community</h5>
                <p className="card-text text-muted">
                  Join as a Traveler to publish routes or as a User to bookmark
                  and explore.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
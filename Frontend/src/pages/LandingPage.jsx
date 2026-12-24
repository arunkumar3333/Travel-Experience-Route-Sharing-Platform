import { Link } from 'react-router-dom';
import PublicNavbar from '../components/PublicNavbar';
import '../styles/PublicTheme.css';

const FEATURES = [
  {
    tone: 'emerald',
    title: 'Plan & Share Routes',
    desc: 'Build multi-stop itineraries with route segments, waypoints, and clear cost breakdowns.',
    icon: <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />,
  },
  {
    tone: 'teal',
    title: 'Authentic Experiences',
    desc: 'Explore real journeys, verified travel budgets, and honest tips from fellow road-trippers.',
    icon: <><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></>,
  },
  {
    tone: 'cyan',
    title: 'Traveler Community',
    desc: 'Save inspiring trips, tag favorite landscapes, and connect with explorers who love the open road.',
    icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20a7 7 0 0 1 14 0M16 11.5a3 3 0 1 0-1-5.8M22 20a6 6 0 0 0-4-5.6" /></>,
  },
];

export default function LandingPage() {
  return (
    <>
      <PublicNavbar />
      <main className="rs-shell">
        <div className="rs-container rs-grid">
          <section>
            <h1 className="rs-title">
              Discover Real Routes &amp;
              <span className="rs-accent">Share Your Journeys</span>
            </h1>
            <p className="rs-subtitle">
              Map scenic drives, track real trip budgets, and share every memorable stop with a
              community of explorers who travel beyond the usual guidebooks.
            </p>
            <div className="rs-actions">
              <Link to="/register" className="rs-btn rs-btn-primary">
                <svg className="rs-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
                Get Started
              </Link>
              <Link to="/about" className="rs-btn rs-btn-glass">
                <svg className="rs-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" />
                </svg>
                Learn More
              </Link>
            </div>
          </section>

          <section className="rs-stack" aria-label="Platform highlights">
            {FEATURES.map(({ tone, title, desc, icon }) => (
              <article key={title} className="rs-card">
                <span className={`rs-badge ${tone}`}>
                  <svg className="rs-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {icon}
                  </svg>
                </span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </section>
        </div>
      </main>
    </>
  );
}
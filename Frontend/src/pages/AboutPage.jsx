import { Link } from 'react-router-dom';
import PublicNavbar from '../components/PublicNavbar';
import '../styles/PublicTheme.css';

const PILLARS = [
  {
    tone: 'emerald',
    title: 'Our Mission',
    desc: 'Make real, crowd-tested routes and honest trip budgets accessible to every traveler.',
    icon: <><circle cx="12" cy="12" r="9" /><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" /></>,
  },
  {
    tone: 'teal',
    title: 'Built for Explorers',
    desc: 'Whether you are a Creator publishing detailed trips or a User saving ideas, every tool stays simple.',
    icon: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 10v10" /></>,
  },
  {
    tone: 'cyan',
    title: 'Transparent Trip Costs',
    desc: 'Estimated vs. actual expenses broken down by category help you plan smarter before you leave.',
    icon: <><path d="M20 7H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2" /><circle cx="16" cy="13" r="1.2" /></>,
  },
];

const STEPS = [
  ['1', 'Create an Account', 'Join as a Traveler to publish routes or as a User to browse, search, and bookmark journeys.'],
  ['2', 'Add Routes & Stops', 'Attach route segments, waypoints, scenic tags, and itemized cost breakdowns to each trip.'],
  ['3', 'Explore & Save', 'Discover practical real-world guides from other travelers and build your next road trip.'],
];

export default function AboutPage() {
  return (
    <>
      <PublicNavbar />
      <main className="rs-shell">
        <div className="rs-container">
          <div className="rs-grid">
            <section>
              <h1 className="rs-title">
                About
                <span className="rs-accent">RouteShare</span>
              </h1>
              <p className="rs-subtitle">
                RouteShare is a community-driven travel route platform built to replace vague
                itineraries with real roads, waypoints, and practical cost insights shared directly
                by travelers who completed the journey.
              </p>
              <div className="rs-actions">
                <Link to="/register" className="rs-btn rs-btn-primary">Join RouteShare</Link>
                <Link to="/support" className="rs-btn rs-btn-glass">Contact Support</Link>
              </div>
            </section>

            <section className="rs-stack" aria-label="About RouteShare">
              {PILLARS.map(({ tone, title, desc, icon }) => (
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

          <section className="rs-sub-section" aria-label="How it works">
            <h2 className="rs-sub-heading">How It Works</h2>
            <div className="rs-steps">
              {STEPS.map(([num, title, desc]) => (
                <article key={num} className="rs-card">
                  <span className="rs-step-num">{num}</span>
                  <h3>{title}</h3>
                  <p>{desc}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
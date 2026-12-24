import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import '../styles/PublicTheme.css';

const ICONS = {
  compass: <><circle cx="12" cy="12" r="9" /><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" /></>,
  home: <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" />,
  explore: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>,
  about: <><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></>,
  support: <><circle cx="12" cy="12" r="9" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4M12 17h.01" /></>,
  register: <><circle cx="9" cy="8" r="4" /><path d="M2 20a7 7 0 0 1 14 0M19 8v6M16 11h6" /></>,
  login: <><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M18 6L6 18M6 6l12 12" />,
};

export const RsIcon = ({ name }) => (
  <svg className="rs-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

// Update /user/dashboard or /register if your App.jsx uses different paths
const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/about', label: 'About', icon: 'about' },
  { to: '/support', label: 'Support', icon: 'support' },
  { to: '/register', label: 'Register', icon: 'register' },
  { to: '/login', label: 'Login', icon: 'login' },
];

export default function PublicNavbar() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const navRef = useRef(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onDown = (e) => { if (navRef.current && !navRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <header className="rs-nav" ref={navRef}>
      <nav className="rs-nav-in" aria-label="Main navigation">
        <Link to="/" className="rs-brand">
          <span className="rs-brand-ico"><RsIcon name="compass" /></span>
          <span>RouteShare</span>
        </Link>

        <button
          type="button"
          className="rs-menu-btn"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <RsIcon name={open ? 'close' : 'menu'} />
        </button>

        <div className={`rs-links${open ? ' open' : ''}`}>
          {NAV_ITEMS.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `rs-link${isActive ? ' active' : ''}`}
            >
              <RsIcon name={icon} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  );
}
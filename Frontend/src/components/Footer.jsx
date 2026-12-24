import { Link } from 'react-router-dom';
import './Footer.css';

const ICONS = {
  compass: <><circle cx="12" cy="12" r="9" /><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.2 18a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8 10a16 16 0 0 0 6 6l1.4-1.4a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z" />,
  pin: <><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></>,
  fb: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  ig: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" /></>,
  tw: <path d="M22 5.8a8.2 8.2 0 0 1-2.3.6 4.1 4.1 0 0 0 1.8-2.2 8 8 0 0 1-2.6 1 4.1 4.1 0 0 0-7 3.7A11.6 11.6 0 0 1 3.4 4.6a4.1 4.1 0 0 0 1.3 5.5 4 4 0 0 1-1.9-.5v.1a4.1 4.1 0 0 0 3.3 4 4 4 0 0 1-1.8.1 4.1 4.1 0 0 0 3.8 2.8A8.2 8.2 0 0 1 2 18.4 11.6 11.6 0 0 0 8.3 20.2c7.5 0 11.7-6.2 11.7-11.7v-.5A8.3 8.3 0 0 0 22 5.8z" />,
};

const SOCIALS = [
  ['fb', 'Facebook', 'https://facebook.com'],
  ['ig', 'Instagram', 'https://instagram.com'],
  ['tw', 'Twitter', 'https://x.com'],
];

const Icon = ({ name, className = 'rsf-ico' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

const getRole = () => {
  try {
    return (JSON.parse(localStorage.getItem('currentUser') || 'null')?.role || '').toUpperCase();
  } catch {
    return '';
  }
};

export default function Footer({ variant }) {
  const isTraveler = variant
    ? variant === 'traveler'
    : getRole().includes('TRAVELER');

  const quickLinks = isTraveler
    ? [
        ['Home', '/'],
        ['Dashboard', '/traveler/dashboard'],
        ['Create Trip', '/trips/new'],
        ['About', '/about'],
      ]
    : [
        ['Home', '/'],
        ['Dashboard', '/user/dashboard'],
        ['Saved Trips', '/user/saved'],
        ['About', '/about'],
      ];

  const accountLinks = isTraveler
    ? [
        ['My Profile', '/profile'],
        ['Edit Profile', '/profile?edit=true'],
        ['Cost Breakdown', '/trip-costs/breakdown'],
        ['Trip Tags', '/trip-tags'],
        ['Waypoints', '/waypoints'],
      ]
    : [
        ['Edit Profile', '/user/profile/edit'],
        ['Saved Trips', '/user/saved'],
        ['Support', '/support'],
      ];

  return (
    <footer className="rsf">
      <div className="rsf-in">
        <div className="rsf-grid">
          <div>
            <Link to={isTraveler ? '/traveler/dashboard' : '/user/dashboard'} className="rsf-brand">
              <span className="rsf-logo"><Icon name="compass" /></span>
              <span>RouteShare</span>
            </Link>
            <p className="rsf-desc">
              Plan scenic journeys, track real trip budgets, and share authentic routes with fellow travelers across every destination.
            </p>
            <div className="rsf-socials">
              {SOCIALS.map(([icon, label, href]) => (
                <a key={icon} href={href} target="_blank" rel="noreferrer" className="rsf-soc" aria-label={label}>
                  <Icon name={icon} />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4 className="rsf-head">Quick Links</h4>
            <ul className="rsf-list">
              {quickLinks.map(([label, to]) => (
                <li key={label}><Link to={to} className="rsf-link">{label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="rsf-head">My Account</h4>
            <ul className="rsf-list">
              {accountLinks.map(([label, to]) => (
                <li key={label}><Link to={to} className="rsf-link">{label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="rsf-head">Contact Information</h4>
            <ul className="rsf-list rsf-contact">
              <li>
                <Icon name="mail" className="rsf-c-ico" />
                <a href="mailto:support@routeshare.com" className="rsf-link">support@routeshare.com</a>
              </li>
              <li>
                <Icon name="phone" className="rsf-c-ico" />
                <Link to="/support" className="rsf-link">Contact Support</Link>
              </li>
              <li>
                <Icon name="pin" className="rsf-c-ico" />
                <span>Travel Route Sharing Platform</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="rsf-bottom">
          <span>&copy; {new Date().getFullYear()} RouteShare. All rights reserved.</span>
          <span className="rsf-tagline">Explore More. Share Every Route.</span>
        </div>
      </div>
    </footer>
  );
}
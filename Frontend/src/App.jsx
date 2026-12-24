import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import UserManagement from './components/UserManagement';
import TravelerDashboard from './pages/TravelerDashboard';
import EditTripPage from './pages/EditTripPage';
import CreateTripPage from './pages/CreateTripPage';

import TripDetailsPage from './pages/TripDetailsPage';
import ProfilePage from './pages/ProfilePage';
import RouteSegmentsPage from './pages/RouteSegmentsPage';
import WayPointsPage from './pages/WayPointsPage';

import TripCost from './pages/TripCost';
import CostBreakdown from './pages/CostBreakdown';
import TripReviewPage from './pages/TripReviewPage';
import TripTagsPage from './pages/TripTagsPage';
import UserDashboard from './pages/UserDashboard';
import UserTripDetailsPage from './pages/UserTripDetailsPage';
import SavedTripsPage from './pages/SavedTripsPage';
import UserProfileEdit from './pages/UserProfileEdit';
import AboutPage from './pages/AboutPage';

// Inside <Routes>
<Route path="/about" element={<AboutPage />} />
const getCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem('currentUser') || 'null');
  } catch {
    return null;
  }
};


function TravelerRoute({ children }) {
  const currentUser = getCurrentUser();
  return currentUser?.role === 'ROLE_TRAVELER' ? (
    children
  ) : (
    <Navigate to="/login" replace />
  );
}

function AdminRoute({ children }) {
  const currentUser = getCurrentUser();
  return currentUser?.role === 'ROLE_ADMIN' ? (
    children
  ) : (
    <Navigate to="/login" replace />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Shared / Trip pages */}
        <Route path="/trips/:id" element={<TripDetailsPage />} />
        <Route path="/trips/edit/:id" element={<EditTripPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/route-segments/new" element={<RouteSegmentsPage />} />
        <Route path="/waypoints" element={<WayPointsPage />} />

        <Route path="/trip-tags" element={<TripTagsPage />} />
        <Route path="/trip-reviews" element={<TripReviewPage />} />
        <Route path="/trips/:tripId/reviews" element={<TripReviewPage />} />
        {/*user navigation*/}
        <Route path="/user/dashboard" element={<UserDashboard />} />
        <Route path="/user/trips/:id" element={<UserTripDetailsPage />} />
        <Route path="/trips/:tripId/reviews" element={<TripReviewPage />} />
        <Route path="/user/saved" element={<SavedTripsPage />} />
        <Route path="/user/profile/edit" element={<UserProfileEdit />} />
        <Route path="/about" element={<AboutPage />} />
        {/* Traveler Dashboard */}
        <Route
          path="/traveler/dashboard"
          element={
            <TravelerRoute>
              <TravelerDashboard />
            </TravelerRoute>
          }
        />

        <Route
          path="/trips/new"
          element={
            <TravelerRoute>
              <CreateTripPage />
            </TravelerRoute>
          }
        />

        {/* Trip Cost */}
        <Route
          path="/trip-costs"
          element={
            <TravelerRoute>
              <Navigate to="/trip-costs/breakdown" replace />
            </TravelerRoute>
          }
        />
        <Route
          path="/trips/:tripId/cost"
          element={
            <TravelerRoute>
              <TripCost />
            </TravelerRoute>
          }
        />
        <Route
          path="/trip-costs/new"
          element={
            <TravelerRoute>
              <TripCost />
            </TravelerRoute>
          }
        />

        {/* Cost Breakdowns */}
        <Route
          path="/trip-costs/breakdown"
          element={
            <TravelerRoute>
              <CostBreakdown />
            </TravelerRoute>
          }
        />
        <Route
          path="/cost-breakdowns"
          element={
            <TravelerRoute>
              <CostBreakdown />
            </TravelerRoute>
          }
        />

        {/* Trips */}
        <Route
          path="/trips/new"
          element={
            <TravelerRoute>
              <CreateTripPage />
            </TravelerRoute>
          }
        />

        {/* Admin Dashboard */}
        <Route
          path="/users"
          element={
            <AdminRoute>
              <UserManagement />
            </AdminRoute>
          }
        />


        {/* Fallback */}

        {/* Fallback for unknown URLs */}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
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

function TravelerRoute({ children }) {
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
  return currentUser?.role === 'ROLE_TRAVELER' ? (
    children
  ) : (
    <Navigate to="/login" replace />
  );
}

function AdminRoute({ children }) {
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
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
        <Route path="/trips/edit/:id" element={<EditTripPage />} />
        <Route path="/trips/:id" element={<TripDetailsPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/route-segments/new" element={<RouteSegmentsPage />} />
        <Route path="/waypoints" element={<WayPointsPage />} />

        {/* Traveler Dashboard */}
        <Route
          path="/traveler/dashboard"
          element={
            <TravelerRoute>
              <TravelerDashboard />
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
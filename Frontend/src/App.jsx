import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import UserManagement from './components/UserManagement';

function AdminRoute({ children }) {
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
  if (!currentUser || currentUser.role !== 'ROLE_ADMIN') {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PlaceholderDashboard() {
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
  return (
    <div className="container py-5">
      <h3>Welcome, {currentUser?.fullName || 'Traveler'}!</h3>
      <p className="text-muted">Role: {currentUser?.role}</p>
      <p>Trip &amp; Route features will live here next.</p>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<PlaceholderDashboard />} />
        <Route
          path="/users"
          element={
            <AdminRoute>
              <UserManagement />
            </AdminRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
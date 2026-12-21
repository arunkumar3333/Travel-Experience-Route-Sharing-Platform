import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginUser } from '../services/userService';

export default function LoginPage() {
  const navigate = useNavigate();
  const [credentials, setCredentials] = useState({
    email: '',
    passwordHash: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setCredentials({ ...credentials, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
      e.preventDefault();
      setLoading(true);
      setError('');
      try {
        const response = await loginUser(credentials);
        const user = response.data;

        // Save logged-in user
        localStorage.setItem('currentUser', JSON.stringify(user));

        // Redirect based on role
        const role = user.role;

       if (role === 'ROLE_ADMIN') {
         navigate('/users');
       } else if (role === 'ROLE_TRAVELER') {
         navigate('/traveler/dashboard');
       } else if (role === 'ROLE_USERS') {
         navigate('/user/dashboard');
       } else {
         navigate('/user/dashboard');
       }
      } catch (err) {
        setError(
          err.response?.data?.message || 'Invalid email or password.'
        );
      } finally {
        setLoading(false);
      }
    };

  return (
    <div className="bg-light min-vh-100 d-flex align-items-center py-5">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-md-5 col-lg-4">
            <div className="card shadow-sm border-0">
              <div className="card-body p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h3 className="fw-bold mb-0">Login</h3>
                  <Link to="/" className="text-decoration-none small">
                    &larr; Home
                  </Link>
                </div>

                {error && <div className="alert alert-danger">{error}</div>}

                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      name="email"
                      className="form-control"
                      value={credentials.email}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Password</label>
                    <input
                      type="password"
                      name="passwordHash"
                      className="form-control"
                      value={credentials.passwordHash}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary w-100"
                    disabled={loading}
                  >
                    {loading ? 'Logging in...' : 'Login'}
                  </button>
                </form>

                <p className="text-center text-muted mt-3 mb-0 small">
                  Don&apos;t have an account?{' '}
                  <Link to="/register" className="fw-semibold">
                    Register
                  </Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
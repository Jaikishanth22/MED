import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Eye, EyeOff, Loader2 } from 'lucide-react';
import api from '../api';

export default function Login() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState(''); // username or email
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Determine if email or username was typed
      const payload: { username?: string; email?: string; password?: string } = { password };
      if (identifier.includes('@')) {
        payload.email = identifier.trim();
      } else {
        payload.username = identifier.trim();
      }

      const res = await api.post('/auth/login', payload);
      const { token, user } = res.data;

      // Store in storage
      localStorage.setItem('medflow_token', token);
      localStorage.setItem('medflow_user', JSON.stringify(user));

      // Redirect depending on user role
      switch (user.role) {
        case 'ADMIN':
          navigate('/');
          break;
        case 'DOCTOR':
          navigate('/doctor');
          break;
        case 'NURSE':
          navigate('/nurse');
          break;
        case 'RECEPTIONIST':
          navigate('/reception');
          break;
        case 'LAB_TECH':
          navigate('/lab');
          break;
        case 'PHARMACIST':
          navigate('/pharmacy');
          break;
        case 'PATIENT':
          navigate('/patient-portal');
          break;
        default:
          navigate('/');
      }
    } catch (err: any) {
      console.error(err);
      setError(
        err.response?.data?.error || 
        'Login failed. Please check your credentials and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-md py-xl font-sans">
      <div className="w-full max-w-[420px] space-y-lg">
        {/* Header Branding */}
        <div className="flex flex-col items-center text-center space-y-xs">
          <div className="bg-primary text-white p-sm rounded-lg shadow-sm">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-text-primary tracking-tight">MedFlow Enterprise</h1>
          <p className="text-sm text-text-secondary">Hospital Management System</p>
        </div>

        {/* Login Card */}
        <div className="bg-surface border border-border rounded-lg shadow-sm p-xl space-y-md">
          {error && (
            <div className="bg-error-light text-error border border-error/20 px-md py-xs rounded-md text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-md">
            <div>
              <label htmlFor="identifier" className="block text-xs font-bold text-text-primary tracking-wide uppercase mb-xs">
                Username or Email
              </label>
              <input
                id="identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-md py-xs border border-border rounded-md text-sm text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-background/50 font-medium"
                placeholder="Enter username or email"
                disabled={loading}
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-xs">
                <label htmlFor="password" className="block text-xs font-bold text-text-primary tracking-wide uppercase">
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-md pr-xl py-xs border border-border rounded-md text-sm text-text-primary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-background/50 font-medium"
                  placeholder="••••••••"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-md top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-xs bg-primary hover:bg-primary-hover text-white text-sm font-semibold py-xs px-md rounded-md transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Logging in...</span>
                </>
              ) : (
                <span>Log In</span>
              )}
            </button>
          </form>
        </div>

        {/* Footer Links */}
        <div className="text-center text-xs text-text-secondary space-y-2xs">
          <p>
            Are you a patient?{' '}
            <Link to="/register" className="text-primary hover:underline font-semibold">
              Create an account
            </Link>
          </p>
          <p className="text-[10px] text-text-secondary/60">
            For staff credentials, please contact your Hospital System Administrator.
          </p>
        </div>
      </div>
    </div>
  );
}

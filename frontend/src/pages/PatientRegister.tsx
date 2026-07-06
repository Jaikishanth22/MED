import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Loader2, CheckCircle2 } from 'lucide-react';
import api from '../api';

export default function PatientRegister() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    phone: '',
    dateOfBirth: '',
    gender: 'Male',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [mrn, setMrn] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/auth/register-patient', formData);
      setMrn(res.data.patientUid);
      setSuccess(true);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-md py-xl font-sans">
        <div className="w-full max-w-[480px] bg-surface border border-border rounded-lg shadow-sm p-xl text-center space-y-md">
          <div className="flex justify-center">
            <CheckCircle2 className="w-12 h-12 text-success" />
          </div>
          <h2 className="text-xl font-bold text-text-primary tracking-tight">Account Created Successfully!</h2>
          <p className="text-sm text-text-secondary">
            Your Medical Record Number (MRN) has been generated. Use this for hospital identification.
          </p>
          <div className="bg-background border border-border p-md rounded-md">
            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider block">Your MRN</span>
            <span className="text-lg font-mono font-bold text-primary">{mrn}</span>
          </div>
          <p className="text-xs text-text-secondary">
            You can now log in using your email and password.
          </p>
          <Link
            to="/login"
            className="w-full inline-block bg-primary hover:bg-primary-hover text-white text-sm font-semibold py-xs px-md rounded-md transition-colors"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-md py-xl font-sans">
      <div className="w-full max-w-[640px] space-y-lg">
        {/* Header branding */}
        <div className="flex flex-col items-center text-center space-y-2xs">
          <div className="bg-primary text-white p-2xs rounded-md shadow-sm">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-text-primary tracking-tight">MedFlow Registration</h1>
          <p className="text-xs text-text-secondary">Patient Portal Account Creation</p>
        </div>

        {/* Form Card */}
        <div className="bg-surface border border-border rounded-lg shadow-sm p-xl space-y-md">
          {error && (
            <div className="bg-error-light text-error border border-error/25 px-md py-xs rounded-md text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-md">
            <h3 className="text-xs font-bold text-primary uppercase tracking-wider border-b border-border pb-2xs">
              Account Credentials
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div>
                <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Email Address *</label>
                <input
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  placeholder="jane.smith@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Password *</label>
                <input
                  type="password"
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <h3 className="text-xs font-bold text-primary uppercase tracking-wider border-b border-border pb-2xs pt-xs">
              Personal Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div>
                <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">First Name *</label>
                <input
                  type="text"
                  name="firstName"
                  required
                  value={formData.firstName}
                  onChange={handleChange}
                  className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  placeholder="Jane"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Last Name *</label>
                <input
                  type="text"
                  name="lastName"
                  required
                  value={formData.lastName}
                  onChange={handleChange}
                  className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  placeholder="Smith"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Phone Number *</label>
                <input
                  type="text"
                  name="phone"
                  required
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  placeholder="555-0199"
                />
              </div>
              <div className="grid grid-cols-2 gap-xs">
                <div>
                  <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Date of Birth *</label>
                  <input
                    type="date"
                    name="dateOfBirth"
                    required
                    value={formData.dateOfBirth}
                    onChange={handleChange}
                    className="w-full px-xs py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Gender *</label>
                  <select
                    name="gender"
                    value={formData.gender}
                    onChange={handleChange}
                    className="w-full px-xs py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Residential Address</label>
              <textarea
                name="address"
                rows={2}
                value={formData.address}
                onChange={handleChange}
                className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                placeholder="Street address, city, state, zip"
              />
            </div>

            <h3 className="text-xs font-bold text-primary uppercase tracking-wider border-b border-border pb-2xs pt-xs">
              Emergency Contact
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div>
                <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Contact Person Name</label>
                <input
                  type="text"
                  name="emergencyContactName"
                  value={formData.emergencyContactName}
                  onChange={handleChange}
                  className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  placeholder="Contact person's full name"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-text-primary uppercase mb-2xs">Contact Phone Number</label>
                <input
                  type="text"
                  name="emergencyContactPhone"
                  value={formData.emergencyContactPhone}
                  onChange={handleChange}
                  className="w-full px-md py-xs border border-border rounded-md text-sm bg-background/50 focus:outline-none focus:border-primary"
                  placeholder="Contact person's phone"
                />
              </div>
            </div>

            <div className="pt-md border-t border-border flex items-center justify-between gap-md">
              <Link to="/login" className="text-xs font-semibold text-text-secondary hover:text-text-primary">
                Already registered? Sign In
              </Link>
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-xs bg-primary hover:bg-primary-hover text-white text-sm font-semibold py-xs px-lg rounded-md transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Registering...</span>
                  </>
                ) : (
                  <span>Register Patient</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

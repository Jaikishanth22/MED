import React, { useEffect, useState } from 'react';
import { 
  Users, Calendar, FileText, FlaskConical, 
  CreditCard, Loader2, Plus, Clock, ClipboardCheck,
  LogOut, Shield, Bell
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

interface PatientProfile {
  id: string;
  patientUid: string;
  dateOfBirth: string;
  gender: string;
  bloodType: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  allergies: string | null;
  medicalHistory: string | null;
  user: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
  };
  appointments: Array<{
    id: string;
    appointmentDate: string;
    status: string;
    symptoms: string | null;
    vitals: string | null;
    diagnosis: string | null;
    treatmentPlan: string | null;
    doctor: {
      user: {
        firstName: string;
        lastName: string;
      }
    }
  }>;
  prescriptions: Array<{
    id: string;
    notes: string | null;
    status: string;
    createdAt: string;
    doctor: {
      user: {
        firstName: string;
        lastName: string;
      }
    };
    items: Array<{
      id: string;
      dosage: string;
      frequency: string;
      duration: string;
      medicine: {
        name: string;
      }
    }>;
  }>;
  labTests: Array<{
    id: string;
    testName: string;
    category: string;
    status: string;
    resultDetails: string | null;
    requestedAt: string;
    completedAt: string | null;
  }>;
  billings: Array<{
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    amountPaid: number;
    balance: number;
    status: string;
    billingDate: string;
    items: string;
  }>;
}

interface Doctor {
  id: string;
  specialty: string;
  user: {
    firstName: string;
    lastName: string;
  }
}

export default function PatientPortal() {
  const navigate = useNavigate();
  
  const handleLogout = () => {
    localStorage.removeItem('medflow_token');
    localStorage.removeItem('medflow_user');
    navigate('/login');
  };

  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'appointments' | 'medical' | 'billing'>('appointments');

  // Booking states
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookForm, setBookForm] = useState({
    doctorId: '',
    appointmentDate: '',
    symptoms: ''
  });
  const [submitLoading, setSubmitLoading] = useState(false);

  const loadData = async () => {
    try {
      const userString = localStorage.getItem('medflow_user');
      if (!userString) return;
      const user = JSON.parse(userString);
      
      const [profileRes, doctorsRes] = await Promise.all([
        api.get(`/patients/${user.patientProfile.id}`),
        api.get('/appointments/doctors')
      ]);
      
      setProfile(profileRes.data);
      setDoctors(doctorsRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const userString = localStorage.getItem('medflow_user');
    const user = userString ? JSON.parse(userString) : null;
    if (!user || user.role !== 'PATIENT' || !user.patientProfile) {
      navigate('/login');
      return;
    }

    async function init() {
      setLoading(true);
      await loadData();
      setLoading(false);
    }
    init();
  }, []);

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookForm.doctorId || !bookForm.appointmentDate) return;
    setSubmitLoading(true);

    try {
      await api.post('/appointments', {
        doctorId: bookForm.doctorId,
        appointmentDate: bookForm.appointmentDate,
        symptoms: bookForm.symptoms
      });
      setShowBookModal(false);
      setBookForm({ doctorId: '', appointmentDate: '', symptoms: '' });
      alert('Appointment request submitted successfully. Awaiting receptionist confirmation.');
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Failed to book appointment');
    } finally {
      setSubmitLoading(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      {/* Patient Portal Standalone Custom Header */}
      <header className="h-16 bg-surface border-b border-border flex items-center justify-between px-lg z-20">
        <div className="flex items-center gap-md">
          <div className="bg-primary text-white p-2xs rounded-md">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-sm text-text-primary tracking-tight">MedFlow – Patient Portal</h1>
            <p className="text-[10px] text-text-secondary">
              Personal Medical Records Access & Care booking
            </p>
          </div>
        </div>

        <div className="flex items-center gap-md">
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2xs text-text-secondary hover:text-error py-[4px] px-sm border border-border hover:border-error/20 hover:bg-error-light/10 rounded font-bold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Scrollable Container */}
      <main className="flex-1 p-lg overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          <div className="space-y-lg text-xs">
      {/* Portal Greeting */}
      <div className="bg-surface border border-border rounded-lg p-md flex flex-wrap justify-between items-center gap-md shadow-sm">
        <div className="space-y-2xs">
          <span className="font-bold text-primary uppercase tracking-wider text-[10px]">Patient Self-Service Portal</span>
          <h1 className="text-sm font-bold text-text-primary">
            Welcome back, {profile.user.firstName} {profile.user.lastName}
          </h1>
          <p className="text-[10px] text-text-secondary">
            Manage your hospital bookings, view prescription instructions, and settle outstanding balances.
          </p>
        </div>
        <div className="bg-background border border-border px-md py-2xs rounded text-center">
          <span className="text-[8px] font-bold text-text-secondary uppercase tracking-wider block">Medical Record Number</span>
          <span className="text-sm font-mono font-bold text-primary">{profile.patientUid}</span>
        </div>
      </div>

      {/* Patient Vitals Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
        
        {/* Personal info card */}
        <div className="bg-surface border border-border rounded-lg p-md space-y-sm shadow-sm">
          <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs">
            Demographic details
          </h3>
          <div className="space-y-2xs font-medium text-text-secondary">
            <p>Email: <strong className="text-text-primary">{profile.user.email}</strong></p>
            <p>Phone: <strong className="text-text-primary">{profile.user.phone || 'N/A'}</strong></p>
            <p>DOB: <strong className="text-text-primary">{new Date(profile.dateOfBirth).toLocaleDateString()}</strong></p>
            <p>Gender: <strong className="text-text-primary">{profile.gender}</strong></p>
            <p>Blood Group: <strong className="text-primary font-bold">{profile.bloodType || 'Unknown'}</strong></p>
            <p>Address: <strong className="text-text-primary">{profile.address || 'N/A'}</strong></p>
          </div>
        </div>

        {/* Emergency contact info card */}
        <div className="bg-surface border border-border rounded-lg p-md space-y-sm shadow-sm">
          <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs">
            Emergency Contacts
          </h3>
          <div className="space-y-2xs font-medium text-text-secondary">
            <p>Contact Person: <strong className="text-text-primary">{profile.emergencyContactName || 'None logged'}</strong></p>
            <p>Contact Phone: <strong className="text-text-primary">{profile.emergencyContactPhone || 'None logged'}</strong></p>
          </div>
        </div>

        {/* Clinical alerts card */}
        <div className="bg-surface border border-border rounded-lg p-md space-y-sm shadow-sm">
          <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs">
            Allergies & Medical Warnings
          </h3>
          <div className="space-y-2xs font-medium text-text-secondary">
            <div className="bg-error-light/30 border border-error/20 p-2xs rounded">
              <span className="text-[8px] font-bold text-error uppercase tracking-wider block">Allergic Reactions</span>
              <strong className="text-error font-bold">{profile.allergies || 'No documented allergies'}</strong>
            </div>
            <div className="bg-background border border-border p-2xs rounded mt-2xs">
              <span className="text-[8px] font-bold text-text-secondary uppercase tracking-wider block">Chronic Conditions</span>
              <p className="text-text-primary mt-[2px]">{profile.medicalHistory || 'No conditions logged.'}</p>
            </div>
          </div>
        </div>

      </div>

      {/* Main Tabs Navigation */}
      <div className="flex gap-xs border-b border-border pb-[2px]">
        <button
          onClick={() => setActiveSubTab('appointments')}
          className={`pb-xs px-sm font-bold uppercase tracking-wider transition-colors border-b-2 ${
            activeSubTab === 'appointments' ? 'border-primary text-primary' : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          My Consultations
        </button>
        <button
          onClick={() => setActiveSubTab('medical')}
          className={`pb-xs px-sm font-bold uppercase tracking-wider transition-colors border-b-2 ${
            activeSubTab === 'medical' ? 'border-primary text-primary' : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          Health Records & Labs
        </button>
        <button
          onClick={() => setActiveSubTab('billing')}
          className={`pb-xs px-sm font-bold uppercase tracking-wider transition-colors border-b-2 ${
            activeSubTab === 'billing' ? 'border-primary text-primary' : 'border-transparent text-text-secondary hover:text-text-primary'
          }`}
        >
          Billing Statements
        </button>
      </div>

      {/* SUBTAB 1: APPOINTMENTS */}
      {activeSubTab === 'appointments' && (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md shadow-sm">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Appointments History</h2>
              <p className="text-[10px] text-text-secondary">Self-booked and completed doctor consultations list</p>
            </div>
            <button
              onClick={() => setShowBookModal(true)}
              className="bg-primary hover:bg-primary-hover text-white py-2xs px-md rounded font-bold"
            >
              Book New Appointment
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                  <th className="py-xs px-md">Physician</th>
                  <th className="py-xs px-md">Consultation Date</th>
                  <th className="py-xs px-md">Symptoms Reported</th>
                  <th className="py-xs px-md">Vitals Recorded</th>
                  <th className="py-xs px-md">Diagnosis Details</th>
                  <th className="py-xs px-md">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {profile.appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-xl text-center text-text-secondary">
                      No appointments scheduled.
                    </td>
                  </tr>
                ) : (
                  profile.appointments.map(appt => (
                    <tr key={appt.id} className="hover:bg-background/25 font-medium">
                      <td className="py-xs px-md font-bold text-text-primary">Dr. {appt.doctor.user.firstName} {appt.doctor.user.lastName}</td>
                      <td className="py-xs px-md text-text-secondary">
                        {new Date(appt.appointmentDate).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="py-xs px-md text-text-secondary max-w-xs truncate">{appt.symptoms || 'General consult'}</td>
                      <td className="py-xs px-md text-text-secondary italic font-mono">{appt.vitals || 'Not measured'}</td>
                      <td className="py-xs px-md font-semibold text-primary max-w-xs truncate">{appt.diagnosis || 'Awaiting diagnosis'}</td>
                      <td className="py-xs px-md">
                        <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase ${
                          appt.status === 'COMPLETED' ? 'bg-success-light text-success' :
                          appt.status === 'CONFIRMED' ? 'bg-primary-light text-primary' : 'bg-warning-light text-warning'
                        }`}>
                          {appt.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 2: MEDICAL HISTORY & LABS */}
      {activeSubTab === 'medical' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-lg">
          
          {/* Prescriptions timeline list */}
          <div className="bg-surface border border-border rounded-lg p-md space-y-md shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide flex items-center gap-2xs">
                <FileText className="w-5 h-5 text-success" />
                <span>My Prescriptions</span>
              </h2>
              <p className="text-[10px] text-text-secondary">Active medication scripts ordered by clinical staff</p>
            </div>

            <div className="space-y-md max-h-96 overflow-y-auto pr-2xs">
              {profile.prescriptions.length === 0 ? (
                <p className="text-text-secondary text-center py-lg">No prescriptions written.</p>
              ) : (
                profile.prescriptions.map(presc => (
                  <div key={presc.id} className="border border-border p-md rounded-lg space-y-xs bg-background/25">
                    <div className="flex justify-between items-start border-b border-border pb-2xs">
                      <div>
                        <p className="font-bold text-text-primary">Doctor: Dr. {presc.doctor.user.firstName} {presc.doctor.user.lastName}</p>
                        <p className="text-[9px] text-text-secondary font-mono">Date: {new Date(presc.createdAt).toLocaleDateString()}</p>
                      </div>
                      <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase ${
                        presc.status === 'DISPENSED' ? 'bg-success-light text-success' : 'bg-warning-light text-warning'
                      }`}>
                        {presc.status}
                      </span>
                    </div>

                    <div className="space-y-2xs pt-2xs">
                      {presc.items.map(item => (
                        <div key={item.id} className="bg-surface p-2xs rounded border border-border/40 flex justify-between font-mono">
                          <div>
                            <p className="font-bold text-text-primary font-sans">{item.medicine.name}</p>
                            <p className="text-[9px] text-text-secondary">{item.dosage} - {item.frequency} ({item.duration})</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Diagnostic Lab Reports panel */}
          <div className="bg-surface border border-border rounded-lg p-md space-y-md shadow-sm">
            <div>
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide flex items-center gap-2xs">
                <FlaskConical className="w-5 h-5 text-accent" />
                <span>My Laboratory Reports</span>
              </h2>
              <p className="text-[10px] text-text-secondary">Diagnostic specimens outcomes published by technicians</p>
            </div>

            <div className="space-y-md max-h-96 overflow-y-auto pr-2xs">
              {profile.labTests.filter(t => t.status === 'COMPLETED').length === 0 ? (
                <p className="text-text-secondary text-center py-lg">No published lab reports found.</p>
              ) : (
                profile.labTests.filter(t => t.status === 'COMPLETED').map(test => (
                  <div key={test.id} className="border border-border p-md rounded-lg space-y-xs bg-background/25">
                    <div className="flex justify-between items-start border-b border-border pb-2xs">
                      <div>
                        <h4 className="font-bold text-text-primary">{test.testName}</h4>
                        <p className="text-[9px] text-text-secondary">Category: {test.category}</p>
                      </div>
                      <span className="bg-success-light text-success px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase tracking-wide">Published</span>
                    </div>
                    <div className="bg-surface p-xs border border-border/40 rounded font-mono text-text-primary">
                      {test.resultDetails}
                    </div>
                    <p className="text-[9px] text-text-secondary text-right">
                      Report Date: {test.completedAt ? new Date(test.completedAt).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      )}

      {/* SUBTAB 3: BILLS & STATEMENTS */}
      {activeSubTab === 'billing' && (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md shadow-sm">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Billing Ledger Invoices</h2>
            <p className="text-[10px] text-text-secondary">Outstanding liabilities and paid transaction invoices list</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                  <th className="py-xs px-md">Invoice No.</th>
                  <th className="py-xs px-md">Statement Date</th>
                  <th className="py-xs px-md">Invoice Total</th>
                  <th className="py-xs px-md">Settled Paid</th>
                  <th className="py-xs px-md">Balance Outstanding</th>
                  <th className="py-xs px-md">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {profile.billings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-xl text-center text-text-secondary">
                      No statement invoices logged.
                    </td>
                  </tr>
                ) : (
                  profile.billings.map(bill => (
                    <tr key={bill.id} className="hover:bg-background/25 font-medium font-mono text-[11px]">
                      <td className="py-xs px-md font-bold text-primary font-sans">{bill.invoiceNumber}</td>
                      <td className="py-xs px-md text-text-secondary font-sans">
                        {new Date(bill.billingDate).toLocaleDateString()}
                      </td>
                      <td className="py-xs px-md text-text-primary">${bill.totalAmount.toFixed(2)}</td>
                      <td className="py-xs px-md text-success">${bill.amountPaid.toFixed(2)}</td>
                      <td className={`py-xs px-md font-bold ${bill.balance > 0 ? 'text-error animate-pulse' : 'text-text-secondary'}`}>
                        ${bill.balance.toFixed(2)}
                      </td>
                      <td className="py-xs px-md font-sans">
                        <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase tracking-wide ${
                          bill.status === 'PAID' ? 'bg-success-light text-success' :
                          bill.status === 'PARTIALLY_PAID' ? 'bg-primary-light text-primary' : 'bg-error-light text-error'
                        }`}>
                          {bill.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BOOK APPOINTMENT MODAL */}
      {showBookModal && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-sm shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Request Appointment</h3>
              <button onClick={() => setShowBookModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleBookSubmit} className="space-y-md">
              <div>
                <label className="block font-bold mb-2xs">Select Doctor Specialist *</label>
                <select
                  required
                  value={bookForm.doctorId}
                  onChange={(e) => setBookForm({ ...bookForm, doctorId: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-bold"
                >
                  <option value="">-- Select Specialist --</option>
                  {doctors.map(d => (
                    <option key={d.id} value={d.id}>Dr. {d.user.firstName} {d.user.lastName} ({d.specialty})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Preferred Date & Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={bookForm.appointmentDate}
                  onChange={(e) => setBookForm({ ...bookForm, appointmentDate: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-bold font-mono"
                />
              </div>

              <div>
                <label className="block font-bold mb-2xs">Describe Symptoms / Brief Concerns</label>
                <textarea
                  rows={3}
                  value={bookForm.symptoms}
                  onChange={(e) => setBookForm({ ...bookForm, symptoms: e.target.value })}
                  placeholder="Record symptoms briefly here..."
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowBookModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Submit Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

          </div>
        </div>
      </main>
    </div>
  );
}

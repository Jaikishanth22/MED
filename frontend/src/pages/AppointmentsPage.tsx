import React, { useEffect, useState } from 'react';
import { 
  Calendar, Search, Loader2, Plus, 
  Trash2, AlertTriangle, CheckCircle2, ChevronRight
} from 'lucide-react';
import api from '../api';

interface Patient {
  patientUid: string;
  user: {
    firstName: string;
    lastName: string;
    phone: string | null;
  }
}

interface Doctor {
  specialty: string;
  user: {
    firstName: string;
    lastName: string;
  }
}

interface Appointment {
  id: string;
  appointmentDate: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  symptoms: string | null;
  patient: Patient;
  doctor: Doctor;
}

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchAppointments = async () => {
    try {
      const res = await api.get('/appointments');
      setAppointments(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      await fetchAppointments();
      setLoading(false);
    }
    load();
  }, []);

  const handleCancelAppointment = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this appointment booking?')) {
      return;
    }

    try {
      await api.put(`/appointments/${id}/status`, {
        status: 'CANCELLED'
      });
      await fetchAppointments();
    } catch (err) {
      console.error(err);
      alert('Failed to cancel appointment');
    }
  };

  const filteredAppointments = appointments.filter(appt => {
    const query = searchQuery.toLowerCase();
    const matchSearch = 
      appt.patient.user.firstName.toLowerCase().includes(query) ||
      appt.patient.user.lastName.toLowerCase().includes(query) ||
      appt.patient.patientUid.toLowerCase().includes(query) ||
      appt.doctor.user.firstName.toLowerCase().includes(query) ||
      appt.doctor.user.lastName.toLowerCase().includes(query) ||
      appt.doctor.specialty.toLowerCase().includes(query);

    const matchStatus = statusFilter ? appt.status === statusFilter : true;

    return matchSearch && matchStatus;
  });

  return (
    <div className="bg-surface border border-border rounded-lg p-md space-y-md font-sans text-xs">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-primary">Appointments Management Registry</h1>
        <p className="text-xs text-text-secondary">Track, confirm, or cancel patient outpatient consultation bookings</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-md justify-between items-stretch sm:items-center">
        <div className="flex flex-wrap items-center gap-xs flex-grow max-w-xl">
          <div className="relative flex-grow max-w-sm">
            <Search className="w-4 h-4 absolute left-md top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient, doctor, or specialty..."
              className="w-full pl-xl pr-md py-2xs text-xs border border-border rounded-md focus:outline-none focus:border-primary bg-background/50 font-medium"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-border p-2xs rounded bg-background/50 font-bold"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Grid List Table */}
      <div className="overflow-x-auto border border-border rounded-lg">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
              <th className="py-xs px-md">Patient Details (MRN)</th>
              <th className="py-xs px-md">Assigned Physician</th>
              <th className="py-xs px-md">Department / Specialty</th>
              <th className="py-xs px-md">Consult Date & Time</th>
              <th className="py-xs px-md">Status</th>
              <th className="py-xs px-md text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-xl text-center text-text-secondary">
                  Loading appointment logs...
                </td>
              </tr>
            ) : filteredAppointments.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-xl text-center text-text-secondary">
                  No appointments registered in schedule logs.
                </td>
              </tr>
            ) : (
              filteredAppointments.map(appt => (
                <tr key={appt.id} className="hover:bg-background/25">
                  <td className="py-xs px-md">
                    <div className="font-bold text-text-primary">{appt.patient.user.firstName} {appt.patient.user.lastName}</div>
                    <div className="text-[10px] text-text-secondary font-mono">{appt.patient.patientUid}</div>
                  </td>
                  <td className="py-xs px-md font-semibold text-text-primary">
                    Dr. {appt.doctor.user.firstName} {appt.doctor.user.lastName}
                  </td>
                  <td className="py-xs px-md text-text-secondary">{appt.doctor.specialty}</td>
                  <td className="py-xs px-md text-text-secondary">
                    {new Date(appt.appointmentDate).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                  <td className="py-xs px-md">
                    <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase tracking-wide ${
                      appt.status === 'COMPLETED' ? 'bg-success-light text-success' :
                      appt.status === 'CONFIRMED' ? 'bg-primary-light text-primary' :
                      appt.status === 'CANCELLED' ? 'bg-error-light text-error' : 'bg-warning-light text-warning'
                    }`}>
                      {appt.status}
                    </span>
                  </td>
                  <td className="py-xs px-md text-right">
                    {appt.status !== 'CANCELLED' && appt.status !== 'COMPLETED' && (
                      <button
                        onClick={() => handleCancelAppointment(appt.id)}
                        className="bg-error-light/20 hover:bg-error-light/50 text-error px-2xs py-[3px] border border-error/10 hover:border-error/25 rounded font-bold transition-colors"
                        title="Cancel Appointment"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

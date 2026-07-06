import React, { useEffect, useState } from 'react';
import { 
  Users, Calendar, Plus, Loader2, 
  Search, ClipboardList, CreditCard, ChevronRight, FileText, Trash2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

interface Patient {
  id: string;
  patientUid: string;
  user: {
    firstName: string;
    lastName: string;
    phone: string | null;
  }
}

interface Doctor {
  id: string;
  specialty: string;
  consultationFee: number;
  user: {
    firstName: string;
    lastName: string;
  }
}

interface Appointment {
  id: string;
  appointmentDate: string;
  status: string;
  symptoms: string | null;
  patient: Patient;
  doctor: Doctor;
}

export default function ReceptionPortal() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'schedule' | 'intake' | 'book'>('schedule');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  // Intake Form
  const [intakeForm, setIntakeForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    gender: 'Male',
    bloodType: 'A_POSITIVE',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: ''
  });

  // Appointment Form
  const [bookForm, setBookForm] = useState({
    patientId: '',
    doctorId: '',
    appointmentDate: '',
    symptoms: ''
  });

  // Billing Modal
  const [showBillModal, setShowBillModal] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [billItems, setBillItems] = useState<Array<{ description: string; quantity: number; unitPrice: number }>>([]);
  const [taxInput, setTaxInput] = useState('0');
  const [discountInput, setDiscountInput] = useState('0');

  const [submitLoading, setSubmitLoading] = useState(false);

  const loadData = async () => {
    try {
      const [patientsRes, doctorsRes, appointmentsRes] = await Promise.all([
        api.get('/patients'),
        api.get('/appointments/doctors'),
        api.get('/appointments')
      ]);
      setPatients(patientsRes.data);
      setDoctors(doctorsRes.data);
      setAppointments(appointmentsRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    async function init() {
      setLoading(true);
      await loadData();
      setLoading(false);
    }
    init();
  }, []);

  const handleIntakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitLoading(true);

    try {
      const res = await api.post('/patients/intake', intakeForm);
      const newPatient = res.data;
      alert(`Patient Intake Complete!\nName: ${newPatient.user.firstName} ${newPatient.user.lastName}\nMRN: ${newPatient.patientUid}`);
      
      // Reset form
      setIntakeForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        dateOfBirth: '',
        gender: 'Male',
        bloodType: 'A_POSITIVE',
        address: '',
        emergencyContactName: '',
        emergencyContactPhone: ''
      });

      await loadData();
      setActiveTab('schedule');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to complete patient intake');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookForm.patientId || !bookForm.doctorId || !bookForm.appointmentDate) return;
    setSubmitLoading(true);

    try {
      await api.post('/appointments', bookForm);
      setBookForm({ patientId: '', doctorId: '', appointmentDate: '', symptoms: '' });
      await loadData();
      setActiveTab('schedule');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to schedule appointment');
    } finally {
      setSubmitLoading(false);
    }
  };

  // Pre-populate Billing items when clicking Generate Invoice
  const handleOpenBilling = (appt: Appointment) => {
    setSelectedAppt(appt);
    setBillItems([
      { description: `Consultation Fee - Dr. ${appt.doctor.user.firstName} ${appt.doctor.user.lastName} (${appt.doctor.specialty})`, quantity: 1, unitPrice: appt.doctor.consultationFee },
      { description: 'Hospital Registration Fee', quantity: 1, unitPrice: 25.00 }
    ]);
    setTaxInput('5.00');
    setDiscountInput('0');
    setShowBillModal(true);
  };

  const handleAddBillItem = () => {
    setBillItems([...billItems, { description: '', quantity: 1, unitPrice: 0 }]);
  };

  const handleRemoveBillItem = (index: number) => {
    setBillItems(billItems.filter((_, idx) => idx !== index));
  };

  const handleBillItemChange = (index: number, field: string, value: any) => {
    setBillItems(billItems.map((item, idx) => {
      if (idx === index) {
        const val = field === 'description' ? value : parseFloat(value) || 0;
        return { ...item, [field]: val };
      }
      return item;
    }));
  };

  const handleCreateInvoiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) return;
    setSubmitLoading(true);

    const items = billItems.map(item => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      total: item.quantity * item.unitPrice
    }));

    const subtotal = items.reduce((acc, item) => acc + item.total, 0);

    try {
      const res = await api.post('/billing', {
        patientId: selectedAppt.patient.id,
        appointmentId: selectedAppt.id,
        totalAmount: subtotal,
        discount: parseFloat(discountInput) || 0,
        tax: parseFloat(taxInput) || 0,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        items: items
      });

      setShowBillModal(false);
      alert(`Invoice Generated successfully: ${res.data.invoiceNumber}`);
      navigate('/billing');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to generate invoice');
    } finally {
      setSubmitLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-lg font-sans text-xs">
      {/* Header Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Outpatient Reception Services</h1>
          <p className="text-xs text-text-secondary">Patient registration intake, schedule bookings, and billing creation</p>
        </div>
        <div className="flex items-center gap-xs">
          <button 
            onClick={() => setActiveTab('schedule')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'schedule' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Today's Schedule
          </button>
          <button 
            onClick={() => setActiveTab('book')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'book' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Schedule Consultation
          </button>
          <button 
            onClick={() => setActiveTab('intake')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'intake' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Patient Intake Form
          </button>
        </div>
      </div>

      {activeTab === 'schedule' && (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Daily Outpatient Schedule</h2>
            <p className="text-[10px] text-text-secondary">Today's booked consultations status registry</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                  <th className="py-xs px-md">Patient (MRN)</th>
                  <th className="py-xs px-md">Physician</th>
                  <th className="py-xs px-md">Specialty</th>
                  <th className="py-xs px-md">Date / Time</th>
                  <th className="py-xs px-md">Status</th>
                  <th className="py-xs px-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-xl text-center text-text-secondary">
                      No appointments registered.
                    </td>
                  </tr>
                ) : (
                  appointments.map(appt => (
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
                        <span className={`px-2xs py-[1px] rounded-full font-bold text-[9px] uppercase ${
                          appt.status === 'COMPLETED' ? 'bg-success-light text-success' :
                          appt.status === 'CONFIRMED' ? 'bg-primary-light text-primary' : 'bg-warning-light text-warning'
                        }`}>
                          {appt.status}
                        </span>
                      </td>
                      <td className="py-xs px-md text-right">
                        <button
                          onClick={() => handleOpenBilling(appt)}
                          className="bg-success text-white px-2xs py-[3px] rounded hover:bg-success/90 font-bold flex items-center gap-2xs ml-auto"
                          title="Generate Invoice Bill"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Generate Bill</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'book' && (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md max-w-xl mx-auto">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Schedule Consultation</h2>
            <p className="text-[10px] text-text-secondary">Assign registered patients to doctors and rooms</p>
          </div>

          <form onSubmit={handleBookSubmit} className="space-y-md">
            <div>
              <label className="block font-bold mb-2xs">Patient MRN *</label>
              <select
                required
                value={bookForm.patientId}
                onChange={(e) => setBookForm({ ...bookForm, patientId: e.target.value })}
                className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
              >
                <option value="">-- Select Patient --</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{p.user.firstName} {p.user.lastName} ({p.patientUid})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-2xs">Physician Specialist *</label>
              <select
                required
                value={bookForm.doctorId}
                onChange={(e) => setBookForm({ ...bookForm, doctorId: e.target.value })}
                className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
              >
                <option value="">-- Select Doctor --</option>
                {doctors.map(d => (
                  <option key={d.id} value={d.id}>Dr. {d.user.firstName} {d.user.lastName} ({d.specialty})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold mb-2xs">Appointment Date & Time *</label>
              <input
                type="datetime-local"
                required
                value={bookForm.appointmentDate}
                onChange={(e) => setBookForm({ ...bookForm, appointmentDate: e.target.value })}
                className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-medium"
              />
            </div>

            <div>
              <label className="block font-bold mb-2xs">Patient Chief Symptoms</label>
              <textarea
                rows={3}
                value={bookForm.symptoms}
                onChange={(e) => setBookForm({ ...bookForm, symptoms: e.target.value })}
                placeholder="Chief complaints details typed here..."
                className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
              />
            </div>

            <div className="pt-md border-t border-border flex justify-end gap-md">
              <button type="button" onClick={() => setActiveTab('schedule')} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
              <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Appointment</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'intake' && (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md max-w-2xl mx-auto">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Patient Registration Intake</h2>
            <p className="text-[10px] text-text-secondary">Register a new patient and create medical dossier ID</p>
          </div>

          <form onSubmit={handleIntakeSubmit} className="space-y-md">
            <div className="grid grid-cols-2 gap-md">
              <div>
                <label className="block font-bold mb-2xs">First Name *</label>
                <input type="text" required value={intakeForm.firstName} onChange={(e) => setIntakeForm({ ...intakeForm, firstName: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
              </div>
              <div>
                <label className="block font-bold mb-2xs">Last Name *</label>
                <input type="text" required value={intakeForm.lastName} onChange={(e) => setIntakeForm({ ...intakeForm, lastName: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
              </div>
              <div>
                <label className="block font-bold mb-2xs">Email (Optional)</label>
                <input type="email" value={intakeForm.email} onChange={(e) => setIntakeForm({ ...intakeForm, email: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" placeholder="auto-generated if empty" />
              </div>
              <div>
                <label className="block font-bold mb-2xs">Phone Number *</label>
                <input type="text" required value={intakeForm.phone} onChange={(e) => setIntakeForm({ ...intakeForm, phone: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
              </div>
              <div>
                <label className="block font-bold mb-2xs">Date of Birth *</label>
                <input type="date" required value={intakeForm.dateOfBirth} onChange={(e) => setIntakeForm({ ...intakeForm, dateOfBirth: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-medium" />
              </div>
              <div>
                <label className="block font-bold mb-2xs">Gender *</label>
                <select value={intakeForm.gender} onChange={(e) => setIntakeForm({ ...intakeForm, gender: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none">
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold mb-2xs">Residential Address</label>
              <input type="text" value={intakeForm.address} onChange={(e) => setIntakeForm({ ...intakeForm, address: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
            </div>

            <div className="grid grid-cols-2 gap-md border-t border-border pt-md">
              <div>
                <label className="block font-bold mb-2xs">Emergency Contact Person</label>
                <input type="text" value={intakeForm.emergencyContactName} onChange={(e) => setIntakeForm({ ...intakeForm, emergencyContactName: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
              </div>
              <div>
                <label className="block font-bold mb-2xs">Emergency Phone</label>
                <input type="text" value={intakeForm.emergencyContactPhone} onChange={(e) => setIntakeForm({ ...intakeForm, emergencyContactPhone: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
              </div>
            </div>

            <div className="pt-md border-t border-border flex justify-end gap-md">
              <button type="button" onClick={() => setActiveTab('schedule')} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
              <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Register Patient (Intake)</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* GENERATE BILL INVOICE MODAL */}
      {showBillModal && selectedAppt && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50 overflow-y-auto">
          <div className="bg-surface border border-border rounded-lg w-full max-w-xl shadow-xl p-lg space-y-md max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Generate Hospital Invoice</h3>
              <button onClick={() => setShowBillModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <div>
              <p className="font-bold text-text-primary">Patient: {selectedAppt.patient.user.firstName} {selectedAppt.patient.user.lastName}</p>
              <p className="text-[10px] text-text-secondary font-mono">MRN: {selectedAppt.patient.patientUid}</p>
            </div>

            <form onSubmit={handleCreateInvoiceSubmit} className="space-y-md">
              <div className="space-y-xs">
                <h4 className="font-bold text-[10px] text-primary uppercase border-b border-border pb-[2px]">Invoice Line Items</h4>
                {billItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-xs">
                    <input
                      type="text"
                      required
                      value={item.description}
                      onChange={(e) => handleBillItemChange(idx, 'description', e.target.value)}
                      placeholder="Line item description"
                      className="flex-grow border border-border p-2xs rounded bg-background/50 focus:outline-none"
                    />
                    <input
                      type="number"
                      required
                      min={1}
                      value={item.quantity}
                      onChange={(e) => handleBillItemChange(idx, 'quantity', e.target.value)}
                      className="w-16 border border-border p-2xs rounded bg-background/50 text-center"
                      title="Qty"
                    />
                    <input
                      type="number"
                      required
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(e) => handleBillItemChange(idx, 'unitPrice', e.target.value)}
                      className="w-24 border border-border p-2xs rounded bg-background/50 text-right"
                      title="Unit Price"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveBillItem(idx)}
                      className="text-text-secondary hover:text-error"
                      disabled={billItems.length === 1}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                
                <button
                  type="button"
                  onClick={handleAddBillItem}
                  className="flex items-center gap-2xs text-primary font-bold hover:underline py-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Custom Charge Item</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-md border-t border-border pt-md">
                <div>
                  <label className="block font-bold mb-2xs">Discount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    className="w-full border border-border p-2xs rounded bg-background/50 text-right"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Tax ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={taxInput}
                    onChange={(e) => setTaxInput(e.target.value)}
                    className="w-full border border-border p-2xs rounded bg-background/50 text-right"
                  />
                </div>
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowBillModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-success hover:bg-success/90 text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Generate invoice</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

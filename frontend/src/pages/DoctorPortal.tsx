import React, { useEffect, useState } from 'react';
import { 
  Users, Calendar, FileText, Plus, 
  Trash2, Loader2, Clipboard, ShieldAlert,
  FlaskConical, Pill, CheckCircle2, ChevronRight,
  LogOut, Shield, Bell, Stethoscope
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

interface Patient {
  id: string;
  patientUid: string;
  dateOfBirth: string;
  gender: string;
  bloodType: string | null;
  allergies: string | null;
  medicalHistory: string | null;
  user: {
    firstName: string;
    lastName: string;
    phone: string | null;
  };
}

interface Appointment {
  id: string;
  appointmentDate: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  symptoms: string | null;
  vitals: string | null;
  diagnosis: string | null;
  treatmentPlan: string | null;
  patient: Patient;
}

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
}

export default function DoctorPortal() {
  const navigate = useNavigate();
  const userString = localStorage.getItem('medflow_user');
  const user = userString ? JSON.parse(userString) : null;

  const handleLogout = () => {
    localStorage.removeItem('medflow_token');
    localStorage.removeItem('medflow_user');
    navigate('/login');
  };

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [medicines, setMedicines] = useState<InventoryItem[]>([]);
  const [patientHistory, setPatientHistory] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Form states
  const [vitalsInput, setVitalsInput] = useState('');
  const [diagnosisInput, setDiagnosisInput] = useState('');
  const [treatmentPlanInput, setTreatmentPlanInput] = useState('');

  // Lab test order state
  const [labTest, setLabTest] = useState({
    testName: '',
    category: 'Hematology',
    sampleType: 'Blood'
  });

  // Prescription items state
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [prescriptionItems, setPrescriptionItems] = useState<Array<{
    medicineId: string;
    dosage: string;
    frequency: string;
    duration: string;
    quantity: number;
  }>>([]);

  const [submitLoading, setSubmitLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const fetchDoctorAppointments = async () => {
    try {
      const res = await api.get('/appointments');
      setAppointments(res.data);
    } catch (err) {
      console.error('Failed to load appointments', err);
    }
  };

  const fetchMedicines = async () => {
    try {
      const res = await api.get('/inventory?category=MEDICINE');
      setMedicines(res.data);
    } catch (err) {
      console.error('Failed to load medicines list', err);
    }
  };

  useEffect(() => {
    if (!user || user.role !== 'DOCTOR') {
      navigate('/login');
      return;
    }

    async function loadPortal() {
      setLoading(true);
      await fetchDoctorAppointments();
      await fetchMedicines();
      setLoading(false);
    }
    loadPortal();
  }, []);

  const handleSelectAppointment = async (appt: Appointment) => {
    setSelectedAppointment(appt);
    setVitalsInput(appt.vitals || '');
    setDiagnosisInput(appt.diagnosis || '');
    setTreatmentPlanInput(appt.treatmentPlan || '');
    setPrescriptionItems([]);
    setPrescriptionNotes('');
    
    // Fetch detailed patient records
    try {
      const res = await api.get(`/patients/${appt.patient.id}`);
      setPatientHistory(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppointment) return;
    setSubmitLoading(true);
    setStatusMessage('');

    try {
      // 1. Save Vitals
      await api.put(`/appointments/${selectedAppointment.id}/vitals`, {
        vitals: vitalsInput
      });

      // 2. Save Diagnosis & Treatment Plan (Completes consultation status)
      const res = await api.put(`/appointments/${selectedAppointment.id}/clinical`, {
        diagnosis: diagnosisInput,
        treatmentPlan: treatmentPlanInput
      });

      // Update appt in list
      setAppointments(prev => prev.map(a => a.id === selectedAppointment.id ? { 
        ...a, 
        vitals: vitalsInput, 
        diagnosis: diagnosisInput, 
        treatmentPlan: treatmentPlanInput, 
        status: 'COMPLETED' 
      } : a));
      
      // Auto-update selected appointment state
      setSelectedAppointment(prev => prev ? {
        ...prev,
        vitals: vitalsInput,
        diagnosis: diagnosisInput,
        treatmentPlan: treatmentPlanInput,
        status: 'COMPLETED'
      } : null);

      setStatusMessage('Consultation records saved successfully.');
    } catch (err) {
      console.error(err);
      setStatusMessage('Failed to save consultation.');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleAddPrescriptionItem = () => {
    setPrescriptionItems([
      ...prescriptionItems,
      { medicineId: medicines[0]?.id || '', dosage: '500mg', frequency: 'Once daily', duration: '5 days', quantity: 10 }
    ]);
  };

  const handleRemovePrescriptionItem = (index: number) => {
    setPrescriptionItems(prescriptionItems.filter((_, idx) => idx !== index));
  };

  const handlePrescriptionItemChange = (index: number, field: string, value: any) => {
    setPrescriptionItems(
      prescriptionItems.map((item, idx) => 
        idx === index ? { ...item, [field]: value } : item
      )
    );
  };

  const handleSubmitPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppointment || prescriptionItems.length === 0) return;
    setSubmitLoading(true);
    setStatusMessage('');

    try {
      await api.post('/pharmacy', {
        patientId: selectedAppointment.patient.id,
        appointmentId: selectedAppointment.id,
        notes: prescriptionNotes,
        items: prescriptionItems
      });
      setPrescriptionItems([]);
      setPrescriptionNotes('');
      setStatusMessage('Prescription sent to Pharmacy.');
      
      // Refresh patient dossier to show new prescription in medical history
      const res = await api.get(`/patients/${selectedAppointment.patient.id}`);
      setPatientHistory(res.data);
    } catch (err) {
      console.error(err);
      setStatusMessage('Failed to write prescription.');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleOrderLabTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppointment || !labTest.testName) return;
    setSubmitLoading(true);
    setStatusMessage('');

    try {
      await api.post('/laboratory', {
        patientId: selectedAppointment.patient.id,
        testName: labTest.testName,
        category: labTest.category,
        sampleType: labTest.sampleType
      });
      setLabTest({ testName: '', category: 'Hematology', sampleType: 'Blood' });
      setStatusMessage('Laboratory test ordered successfully.');
    } catch (err) {
      console.error(err);
      setStatusMessage('Failed to order laboratory test.');
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col font-sans">
      {/* Doctor Portal Custom Standalone Header */}
      <header className="h-16 bg-surface border-b border-border flex items-center justify-between px-lg z-20">
        <div className="flex items-center gap-md">
          <div className="bg-primary text-white p-2xs rounded-md">
            <Stethoscope className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-sm text-text-primary tracking-tight">MedFlow EHR – Clinical Workspace</h1>
            {user && (
              <p className="text-[10px] text-text-secondary">
                Dr. {user.firstName} {user.lastName} | Room: {user.doctorProfile?.roomNumber || 'N/A'}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-md">
          {user && (
            <div className="text-right hidden sm:block">
              <span className="bg-primary-light text-primary px-2xs py-[2px] rounded-full font-bold text-[9px] uppercase tracking-wide">
                {user.doctorProfile?.specialty || 'Physician'}
              </span>
            </div>
          )}
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2xs text-text-secondary hover:text-error py-[4px] px-sm border border-border hover:border-error/20 hover:bg-error-light/10 rounded font-bold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Scroll View */}
      <main className="flex-1 p-lg overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg text-xs">
      
      {/* 1. Appointments Queue Sidebar */}
      <div className="bg-surface border border-border rounded-lg p-md space-y-md h-[calc(100vh-120px)] overflow-y-auto">
        <div>
          <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Consultation Queue</h2>
          <p className="text-[10px] text-text-secondary">Assigned appointments schedule list</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-xl">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        ) : appointments.length === 0 ? (
          <p className="text-text-secondary text-center py-lg">No appointments booked.</p>
        ) : (
          <div className="space-y-xs">
            {appointments.map((appt) => (
              <button
                key={appt.id}
                onClick={() => handleSelectAppointment(appt)}
                className={`w-full text-left p-sm border rounded-lg transition-colors flex justify-between items-center ${
                  selectedAppointment?.id === appt.id 
                    ? 'border-primary bg-primary-light/30' 
                    : 'border-border bg-surface hover:bg-background/50'
                }`}
              >
                <div className="space-y-2xs overflow-hidden">
                  <p className="font-bold text-text-primary truncate">
                    {appt.patient.user.firstName} {appt.patient.user.lastName}
                  </p>
                  <p className="text-[10px] text-text-secondary font-mono">{appt.patient.patientUid}</p>
                  <p className="text-[10px] text-text-secondary">
                    {new Date(appt.appointmentDate).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2xs">
                  <span className={`px-2xs py-[1px] rounded-full font-bold text-[9px] uppercase ${
                    appt.status === 'COMPLETED' ? 'bg-success-light text-success' :
                    appt.status === 'CONFIRMED' ? 'bg-primary-light text-primary' : 'bg-warning-light text-warning'
                  }`}>
                    {appt.status}
                  </span>
                  <ChevronRight className="w-4 h-4 text-text-secondary" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Patient Dossier & Consultation Workspace */}
      <div className="lg:col-span-2 space-y-md h-[calc(100vh-120px)] overflow-y-auto pr-2xs">
        {selectedAppointment ? (
          <div className="space-y-md">
            
            {/* Vitals & Status Messages */}
            {statusMessage && (
              <div className="bg-primary-light text-primary border border-primary/20 p-xs font-semibold rounded-md">
                {statusMessage}
              </div>
            )}

            {/* Patient Header Block */}
            <div className="bg-surface border border-border rounded-lg p-md flex flex-wrap justify-between items-center gap-md">
              <div className="space-y-2xs">
                <span className="font-bold text-text-secondary uppercase tracking-wider text-[10px]">Active dossier</span>
                <h2 className="text-sm font-bold text-text-primary">
                  {selectedAppointment.patient.user.firstName} {selectedAppointment.patient.user.lastName}
                </h2>
                <div className="flex gap-md font-medium text-text-secondary text-[10px]">
                  <span>MRN: <strong className="font-mono text-primary">{selectedAppointment.patient.patientUid}</strong></span>
                  <span>DOB: {new Date(selectedAppointment.patient.dateOfBirth).toLocaleDateString()}</span>
                  <span>Gender: {selectedAppointment.patient.gender}</span>
                  <span>Blood: {selectedAppointment.patient.bloodType || 'Unknown'}</span>
                </div>
              </div>
              <div className="text-right text-[10px] text-text-secondary">
                <div>Allergies: <strong className="text-error">{selectedAppointment.patient.allergies || 'None logged'}</strong></div>
                <div className="truncate max-w-xs">History: {selectedAppointment.patient.medicalHistory || 'No generic conditions'}</div>
              </div>
            </div>

            {/* Clinical Workspace Form */}
            <div className="bg-surface border border-border rounded-lg p-md space-y-md">
              <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs flex items-center gap-2xs">
                <Clipboard className="w-4 h-4 text-primary" />
                <span>Consultation Assessment Records</span>
              </h3>

              <form onSubmit={handleSaveConsultation} className="space-y-md">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
                  <div className="md:col-span-1">
                    <label className="block font-bold mb-2xs">Patient Vitals *</label>
                    <textarea
                      required
                      rows={4}
                      value={vitalsInput}
                      onChange={(e) => setVitalsInput(e.target.value)}
                      placeholder="BP: 120/80 mmHg&#10;HR: 72 bpm&#10;Temp: 98.6 F"
                      className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-md">
                    <div>
                      <label className="block font-bold mb-2xs">Clinical Diagnosis *</label>
                      <input
                        type="text"
                        required
                        value={diagnosisInput}
                        onChange={(e) => setDiagnosisInput(e.target.value)}
                        placeholder="Primary diagnosis details..."
                        className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Clinical Treatment Plan / Notes *</label>
                      <textarea
                        required
                        rows={2}
                        value={treatmentPlanInput}
                        onChange={(e) => setTreatmentPlanInput(e.target.value)}
                        placeholder="Medications, return visits, rest recommendations..."
                        className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-xs">
                  <button
                    type="submit"
                    disabled={submitLoading}
                    className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-2xs rounded font-bold"
                  >
                    {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Consult & Mark Complete</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Prescriptions and Lab Orders Block */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              
              {/* Order Lab Test Form */}
              <div className="bg-surface border border-border rounded-lg p-md space-y-md">
                <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs flex items-center gap-2xs">
                  <FlaskConical className="w-4 h-4 text-accent" />
                  <span>Order Lab Test</span>
                </h3>
                
                <form onSubmit={handleOrderLabTest} className="space-y-md">
                  <div>
                    <label className="block font-bold mb-2xs">Test Name *</label>
                    <input
                      type="text"
                      required
                      value={labTest.testName}
                      onChange={(e) => setLabTest({ ...labTest, testName: e.target.value })}
                      placeholder="e.g. Complete Blood Count (CBC)"
                      className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-xs">
                    <div>
                      <label className="block font-bold mb-2xs">Category</label>
                      <select
                        value={labTest.category}
                        onChange={(e) => setLabTest({ ...labTest, category: e.target.value })}
                        className="w-full border border-border p-2xs rounded bg-background/50"
                      >
                        <option value="Hematology">Hematology</option>
                        <option value="Biochemistry">Biochemistry</option>
                        <option value="Microbiology">Microbiology</option>
                        <option value="Immunology">Immunology</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Sample Type</label>
                      <select
                        value={labTest.sampleType}
                        onChange={(e) => setLabTest({ ...labTest, sampleType: e.target.value })}
                        className="w-full border border-border p-2xs rounded bg-background/50"
                      >
                        <option value="Blood">Blood</option>
                        <option value="Urine">Urine</option>
                        <option value="Sputum">Sputum</option>
                        <option value="Swab">Swab</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitLoading || !labTest.testName}
                    className="w-full flex items-center justify-center gap-2xs bg-accent hover:bg-accent-hover text-white py-2xs rounded font-bold"
                  >
                    <span>Request Test Order</span>
                  </button>
                </form>
              </div>

              {/* Write Prescription Form */}
              <div className="bg-surface border border-border rounded-lg p-md space-y-md">
                <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs flex items-center gap-2xs">
                  <Pill className="w-4 h-4 text-success" />
                  <span>Prescribe Medicines</span>
                </h3>

                <form onSubmit={handleSubmitPrescription} className="space-y-md">
                  <div className="space-y-xs max-h-48 overflow-y-auto">
                    {prescriptionItems.length === 0 ? (
                      <p className="text-text-secondary text-center py-md">No drugs added yet.</p>
                    ) : (
                      prescriptionItems.map((item, index) => (
                        <div key={index} className="border border-border p-xs rounded-md bg-background/30 space-y-xs relative">
                          <button
                            type="button"
                            onClick={() => handleRemovePrescriptionItem(index)}
                            className="absolute top-2xs right-2xs text-text-secondary hover:text-error"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <div>
                            <label className="block font-bold mb-2xs">Medicine *</label>
                            <select
                              value={item.medicineId}
                              onChange={(e) => handlePrescriptionItemChange(index, 'medicineId', e.target.value)}
                              className="w-full border border-border p-2xs rounded bg-background/50"
                            >
                              {medicines.map(m => (
                                <option key={m.id} value={m.id}>{m.name} ({m.quantity} left)</option>
                              ))}
                            </select>
                          </div>
                          <div className="grid grid-cols-2 gap-xs">
                            <div>
                              <label className="block font-bold mb-2xs">Dosage *</label>
                              <input
                                type="text"
                                required
                                value={item.dosage}
                                onChange={(e) => handlePrescriptionItemChange(index, 'dosage', e.target.value)}
                                className="w-full border border-border p-2xs rounded bg-background/50"
                                placeholder="500mg"
                              />
                            </div>
                            <div>
                              <label className="block font-bold mb-2xs">Frequency *</label>
                              <input
                                type="text"
                                required
                                value={item.frequency}
                                onChange={(e) => handlePrescriptionItemChange(index, 'frequency', e.target.value)}
                                className="w-full border border-border p-2xs rounded bg-background/50"
                                placeholder="Twice daily"
                              />
                            </div>
                            <div>
                              <label className="block font-bold mb-2xs">Duration *</label>
                              <input
                                type="text"
                                required
                                value={item.duration}
                                onChange={(e) => handlePrescriptionItemChange(index, 'duration', e.target.value)}
                                className="w-full border border-border p-2xs rounded bg-background/50"
                                placeholder="5 days"
                              />
                            </div>
                            <div>
                              <label className="block font-bold mb-2xs">Dispense Qty *</label>
                              <input
                                type="number"
                                required
                                min={1}
                                value={item.quantity}
                                onChange={(e) => handlePrescriptionItemChange(index, 'quantity', e.target.value)}
                                className="w-full border border-border p-2xs rounded bg-background/50"
                              />
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="flex gap-xs">
                    <button
                      type="button"
                      onClick={handleAddPrescriptionItem}
                      className="flex-1 flex items-center justify-center gap-2xs border border-border bg-surface hover:bg-background py-2xs rounded font-semibold text-text-primary"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Medicine</span>
                    </button>
                    <button
                      type="submit"
                      disabled={submitLoading || prescriptionItems.length === 0}
                      className="flex-1 flex items-center justify-center gap-2xs bg-success hover:bg-success/90 text-white py-2xs rounded font-bold"
                    >
                      <span>Prescribe</span>
                    </button>
                  </div>
                </form>
              </div>

            </div>

            {/* Medical History Timeline of selected patient */}
            {patientHistory && (
              <div className="bg-surface border border-border rounded-lg p-md space-y-md">
                <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs">
                  Patient Medical Dossier Chronology
                </h3>
                
                <div className="space-y-md">
                  {patientHistory.appointments?.filter((a: any) => a.diagnosis).length === 0 ? (
                    <p className="text-text-secondary py-xs">No previous consultation logs recorded for this patient.</p>
                  ) : (
                    patientHistory.appointments?.filter((a: any) => a.diagnosis).map((appt: any) => (
                      <div key={appt.id} className="border-l-2 border-primary pl-md space-y-2xs relative">
                        <div className="absolute w-2 h-2 bg-primary rounded-full -left-[5px] top-1"></div>
                        <span className="text-[10px] text-text-secondary font-mono">{new Date(appt.appointmentDate).toLocaleDateString()}</span>
                        <h4 className="font-bold text-text-primary">Diagnosis: {appt.diagnosis}</h4>
                        <p className="text-text-secondary">Plan: {appt.treatmentPlan}</p>
                        {appt.vitals && <p className="text-[10px] text-text-secondary italic">Vitals captured: {appt.vitals}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

          </div>
        ) : (
          <div className="bg-surface border border-border rounded-lg p-xl text-center text-text-secondary flex flex-col items-center justify-center h-64 space-y-xs">
            <Clipboard className="w-12 h-12 text-text-secondary/50" />
            <h3 className="text-sm font-bold text-text-primary uppercase">No active patient consultation</h3>
            <p>Select a patient from the queue in the left sidebar to access their clinical records workspace.</p>
          </div>
        )}
          </div>
          </div>
        </div>
      </main>
    </div>
  );
}

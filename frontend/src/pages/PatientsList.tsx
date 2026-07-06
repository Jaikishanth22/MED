import React, { useEffect, useState } from 'react';
import { 
  Users, Search, ClipboardList, Loader2, 
  ChevronRight, Calendar, Pill, FlaskConical, CreditCard, Activity
} from 'lucide-react';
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
    email: string;
    phone: string | null;
  };
}

export default function PatientsList() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [showDossier, setShowDossier] = useState(false);

  const fetchPatients = async () => {
    try {
      const res = await api.get('/patients');
      setPatients(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      await fetchPatients();
      setLoading(false);
    }
    load();
  }, []);

  const handleOpenDossier = async (pat: Patient) => {
    setLoading(true);
    try {
      const res = await api.get(`/patients/${pat.id}`);
      setSelectedPatient(res.data);
      setShowDossier(true);
    } catch (err) {
      console.error(err);
      alert('Failed to load dossier');
    } finally {
      setLoading(false);
    }
  };

  const filteredPatients = patients.filter(p => 
    p.user.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.user.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.patientUid.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.user.phone && p.user.phone.includes(searchQuery))
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg font-sans text-xs">
      
      {/* List Panel */}
      <div className={`bg-surface border border-border rounded-lg p-md space-y-md h-[calc(100vh-120px)] overflow-y-auto ${showDossier ? 'hidden lg:block' : 'col-span-3'}`}>
        <div>
          <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide flex items-center gap-2xs">
            <Users className="w-5 h-5 text-primary" />
            <span>Patient Registry Directory</span>
          </h2>
          <p className="text-[10px] text-text-secondary font-medium">Search and select registered hospital dossiers</p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-md top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient by MRN, name, phone..."
            className="w-full pl-xl pr-md py-2xs text-xs border border-border rounded-md focus:outline-none focus:border-primary bg-background/50"
          />
        </div>

        {loading && patients.length === 0 ? (
          <div className="flex justify-center py-xl">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        ) : filteredPatients.length === 0 ? (
          <p className="text-text-secondary text-center py-lg">No patient files found.</p>
        ) : (
          <div className="space-y-xs">
            {filteredPatients.map(pat => (
              <button
                key={pat.id}
                onClick={() => handleOpenDossier(pat)}
                className={`w-full text-left p-sm border rounded-lg transition-colors flex justify-between items-center ${
                  selectedPatient?.id === pat.id 
                    ? 'border-primary bg-primary-light/30' 
                    : 'border-border bg-surface hover:bg-background/25'
                }`}
              >
                <div className="space-y-2xs overflow-hidden">
                  <p className="font-bold text-text-primary truncate">{pat.user.firstName} {pat.user.lastName}</p>
                  <p className="text-[10px] text-text-secondary font-mono">MRN: <strong className="text-primary">{pat.patientUid}</strong></p>
                  <p className="text-[9px] text-text-secondary">Phone: {pat.user.phone || 'N/A'}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-text-secondary flex-shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Details Dossier Panel */}
      <div className={`lg:col-span-2 space-y-md h-[calc(100vh-120px)] overflow-y-auto pr-2xs ${!showDossier && 'hidden lg:flex lg:flex-col lg:justify-center lg:items-center bg-surface border border-border rounded-lg text-center p-xl'}`}>
        {showDossier && selectedPatient ? (
          <div className="space-y-md">
            
            {/* Dossier Header */}
            <div className="bg-surface border border-border rounded-lg p-md flex flex-wrap justify-between items-center gap-md">
              <div className="space-y-2xs">
                <span className="font-bold text-primary uppercase tracking-wider text-[10px]">Medical Record Dossier</span>
                <h2 className="text-sm font-bold text-text-primary">
                  {selectedPatient.user.firstName} {selectedPatient.user.lastName}
                </h2>
                <div className="flex gap-md font-medium text-text-secondary text-[10px]">
                  <span>MRN: <strong className="font-mono text-primary">{selectedPatient.patientUid}</strong></span>
                  <span>DOB: {new Date(selectedPatient.dateOfBirth).toLocaleDateString()}</span>
                  <span>Gender: {selectedPatient.gender}</span>
                  <span>Blood: <strong className="text-primary">{selectedPatient.bloodType || 'Unknown'}</strong></span>
                </div>
              </div>
              <button 
                onClick={() => setShowDossier(false)}
                className="lg:hidden px-md py-[4px] border border-border rounded text-text-secondary font-bold hover:bg-background"
              >
                Back to List
              </button>
            </div>

            {/* Warn cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="bg-error-light/15 border border-error/20 p-md rounded-lg space-y-2xs">
                <span className="text-[9px] font-bold text-error uppercase block">Documented Allergies</span>
                <p className="text-text-primary font-bold">{selectedPatient.allergies || 'None logged'}</p>
              </div>
              <div className="bg-background border border-border p-md rounded-lg space-y-2xs">
                <span className="text-[9px] font-bold text-text-secondary uppercase block">Medical History Summary</span>
                <p className="text-text-primary font-medium">{selectedPatient.medicalHistory || 'No conditions logged.'}</p>
              </div>
            </div>

            {/* Appointments */}
            <div className="bg-surface border border-border rounded-lg p-md space-y-md">
              <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs flex items-center gap-2xs">
                <Calendar className="w-4 h-4 text-primary" />
                <span>Consultation Log History</span>
              </h3>
              <div className="space-y-sm">
                {selectedPatient.appointments.length === 0 ? (
                  <p className="text-text-secondary">No appointment logs.</p>
                ) : (
                  selectedPatient.appointments.map((appt: any) => (
                    <div key={appt.id} className="border-l-2 border-primary pl-md relative space-y-2xs">
                      <div className="absolute w-2 h-2 bg-primary rounded-full -left-[5px] top-1"></div>
                      <p className="text-[10px] text-text-secondary font-mono">
                        {new Date(appt.appointmentDate).toLocaleString()} - Dr. {appt.doctor.user.firstName} {appt.doctor.user.lastName} ({appt.doctor.specialty})
                      </p>
                      {appt.diagnosis && <p className="font-bold text-text-primary">Diagnosis: {appt.diagnosis}</p>}
                      {appt.treatmentPlan && <p className="text-text-secondary">Plan: {appt.treatmentPlan}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Prescriptions & Laboratory outcomes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              <div className="bg-surface border border-border rounded-lg p-md space-y-md">
                <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs flex items-center gap-2xs">
                  <Pill className="w-4 h-4 text-success" />
                  <span>Prescribed medications</span>
                </h3>
                <div className="space-y-xs max-h-60 overflow-y-auto">
                  {selectedPatient.prescriptions.length === 0 ? (
                    <p className="text-text-secondary">No prescriptions issued.</p>
                  ) : (
                    selectedPatient.prescriptions.map((presc: any) => (
                      <div key={presc.id} className="bg-background/50 border border-border/55 p-xs rounded space-y-2xs">
                        <p className="font-bold text-text-primary text-[10px]">Dr. {presc.doctor.user.firstName} {presc.doctor.user.lastName}</p>
                        <ul className="space-y-2xs text-[10px] text-text-secondary font-mono">
                          {presc.items.map((item: any) => (
                            <li key={item.id}>• {item.medicine.name} - {item.dosage} ({item.frequency})</li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-surface border border-border rounded-lg p-md space-y-md">
                <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide border-b border-border pb-2xs flex items-center gap-2xs">
                  <FlaskConical className="w-4 h-4 text-accent" />
                  <span>Laboratory Test Outcomes</span>
                </h3>
                <div className="space-y-xs max-h-60 overflow-y-auto">
                  {selectedPatient.labTests.filter((t: any) => t.status === 'COMPLETED').length === 0 ? (
                    <p className="text-text-secondary">No lab test outcomes published.</p>
                  ) : (
                    selectedPatient.labTests.filter((t: any) => t.status === 'COMPLETED').map((test: any) => (
                      <div key={test.id} className="bg-background/50 border border-border/55 p-xs rounded space-y-2xs font-mono">
                        <p className="font-bold text-text-primary font-sans">{test.testName}</p>
                        <p className="text-text-secondary text-[10px]">{test.resultDetails}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

          </div>
        ) : (
          <>
            <ClipboardList className="w-12 h-12 text-text-secondary/50" />
            <h3 className="text-sm font-bold text-text-primary uppercase mt-xs">No active dossier selected</h3>
            <p className="text-text-secondary mt-2xs max-w-sm">Select a patient from the list in the left directory to access their clinical dashboard history.</p>
          </>
        )}
      </div>

    </div>
  );
}

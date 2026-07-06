import React, { useEffect, useState } from 'react';
import { 
  Bed, Users, Plus, CheckCircle2, 
  Loader2, ClipboardList, Activity, ArrowLeftRight
} from 'lucide-react';
import api from '../api';

interface BedItem {
  id: string;
  bedNumber: string;
  wardName: string;
  type: 'GENERAL' | 'ICU' | 'PRIVATE' | 'SEMI_PRIVATE';
  status: 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE';
}

interface Admission {
  id: string;
  patientId: string;
  bedId: string;
  admittedAt: string;
  reasonForAdmission: string;
  nursingNotes: string | null;
  bed: BedItem;
  patient: {
    id: string;
    patientUid: string;
    user: {
      firstName: string;
      lastName: string;
    }
  }
}

interface Patient {
  id: string;
  patientUid: string;
  user: {
    firstName: string;
    lastName: string;
  }
}

export default function NursePortal() {
  const [beds, setBeds] = useState<BedItem[]>([]);
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [selectedAdmission, setSelectedAdmission] = useState<Admission | null>(null);

  // Form states
  const [admitForm, setAdmitForm] = useState({
    patientId: '',
    bedId: '',
    reasonForAdmission: ''
  });
  const [nursingNotesInput, setNursingNotesInput] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);

  const loadData = async () => {
    try {
      const [bedsRes, admissionsRes, patientsRes] = await Promise.all([
        api.get('/beds'),
        api.get('/beds/admissions'),
        api.get('/patients')
      ]);
      setBeds(bedsRes.data);
      setAdmissions(admissionsRes.data);
      setPatients(patientsRes.data);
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

  const handleAdmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admitForm.patientId || !admitForm.bedId || !admitForm.reasonForAdmission) return;
    setSubmitLoading(true);

    try {
      await api.post('/beds/admit', admitForm);
      setShowAdmitModal(false);
      setAdmitForm({ patientId: '', bedId: '', reasonForAdmission: '' });
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Admission failed');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleNotesOpen = (adm: Admission) => {
    setSelectedAdmission(adm);
    setNursingNotesInput(adm.nursingNotes || '');
    setShowNotesModal(true);
  };

  const handleNotesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdmission) return;
    setSubmitLoading(true);

    try {
      await api.put(`/beds/admissions/${selectedAdmission.id}/notes`, {
        nursingNotes: nursingNotesInput
      });
      setShowNotesModal(false);
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Failed to update nursing notes');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleDischarge = async (admId: string) => {
    if (!window.confirm('Are you ready to discharge this patient? The allocated bed will revert to Available status.')) {
      return;
    }
    setSubmitLoading(true);

    try {
      await api.post(`/beds/discharge/${admId}`);
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Discharge processing failed.');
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

  const availableBeds = beds.filter(b => b.status === 'AVAILABLE');

  return (
    <div className="space-y-lg font-sans text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Nursing Station Dashboard</h1>
          <p className="text-xs text-text-secondary">Manage bed allocations, patient admissions tracking, and nursing charts</p>
        </div>
        <button
          onClick={() => setShowAdmitModal(true)}
          className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white py-2xs px-md rounded-md font-bold transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Intake Patient Admission</span>
        </button>
      </div>

      {/* Ward visual map board */}
      <div className="bg-surface border border-border rounded-lg p-md space-y-md">
        <div>
          <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Hospital Bed Map Board</h2>
          <p className="text-[10px] text-text-secondary">Visual layout status of ward resources</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-md">
          {beds.map(bed => (
            <div 
              key={bed.id} 
              className={`border p-sm rounded-lg flex flex-col justify-between space-y-xs shadow-sm ${
                bed.status === 'OCCUPIED' ? 'border-error/30 bg-error-light/15' :
                bed.status === 'MAINTENANCE' ? 'border-warning/30 bg-warning-light/15' : 'border-border bg-surface hover:bg-background/25'
              }`}
            >
              <div className="flex justify-between items-center">
                <Bed className={`w-5 h-5 ${bed.status === 'OCCUPIED' ? 'text-error' : 'text-text-secondary'}`} />
                <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase ${
                  bed.status === 'AVAILABLE' ? 'bg-success-light text-success' :
                  bed.status === 'OCCUPIED' ? 'bg-error-light text-error' : 'bg-warning-light text-warning'
                }`}>
                  {bed.status}
                </span>
              </div>
              <div className="overflow-hidden">
                <p className="font-bold text-text-primary truncate">{bed.bedNumber}</p>
                <p className="text-[9px] text-text-secondary truncate">{bed.wardName}</p>
              </div>
              <span className="text-[9px] text-text-secondary font-mono tracking-wider bg-background p-[2px] rounded text-center">
                {bed.type.replace('_', ' ')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Active Admissions Ledger */}
      <div className="bg-surface border border-border rounded-lg p-md space-y-md">
        <div>
          <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Active Inpatient Registry</h2>
          <p className="text-[10px] text-text-secondary">Currently admitted patients under active ward care</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                <th className="py-xs px-md">Bed</th>
                <th className="py-xs px-md">Patient Details</th>
                <th className="py-xs px-md">Admission Date</th>
                <th className="py-xs px-md">Reason for Admission</th>
                <th className="py-xs px-md">Nursing Notes</th>
                <th className="py-xs px-md text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {admissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-xl text-center text-text-secondary">
                    No active inpatient admissions.
                  </td>
                </tr>
              ) : (
                admissions.map(adm => (
                  <tr key={adm.id} className="hover:bg-background/25">
                    <td className="py-xs px-md font-bold text-primary font-mono">{adm.bed.bedNumber}</td>
                    <td className="py-xs px-md">
                      <div className="font-bold text-text-primary">{adm.patient.user.firstName} {adm.patient.user.lastName}</div>
                      <div className="text-[10px] text-text-secondary font-mono">{adm.patient.patientUid}</div>
                    </td>
                    <td className="py-xs px-md text-text-secondary">
                      {new Date(adm.admittedAt).toLocaleDateString()} {new Date(adm.admittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-xs px-md text-text-secondary truncate max-w-xs">{adm.reasonForAdmission}</td>
                    <td className="py-xs px-md text-text-secondary max-w-sm truncate italic">
                      {adm.nursingNotes || 'No notes written.'}
                    </td>
                    <td className="py-xs px-md text-right space-x-xs">
                      <button
                        onClick={() => handleNotesOpen(adm)}
                        className="bg-accent text-white px-2xs py-[3px] rounded hover:bg-accent-hover font-bold"
                        title="Add Note"
                      >
                        Chart Notes
                      </button>
                      <button
                        onClick={() => handleDischarge(adm.id)}
                        className="bg-error text-white px-2xs py-[3px] rounded hover:bg-error-light hover:text-error hover:border hover:border-error/20 font-bold"
                        title="Discharge Patient"
                      >
                        Discharge
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADMISSION MODAL */}
      {showAdmitModal && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-md shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Intake Patient Admission</h3>
              <button onClick={() => setShowAdmitModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleAdmitSubmit} className="space-y-md">
              <div>
                <label className="block font-bold mb-2xs">Select Patient *</label>
                <select 
                  required
                  value={admitForm.patientId} 
                  onChange={(e) => setAdmitForm({ ...admitForm, patientId: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                >
                  <option value="">-- Select Patient --</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>{p.user.firstName} {p.user.lastName} ({p.patientUid})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Select Available Bed *</label>
                <select 
                  required
                  value={admitForm.bedId} 
                  onChange={(e) => setAdmitForm({ ...admitForm, bedId: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                >
                  <option value="">-- Select Bed --</option>
                  {availableBeds.map(b => (
                    <option key={b.id} value={b.id}>{b.bedNumber} - {b.wardName} ({b.type})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Reason for Admission *</label>
                <textarea
                  required
                  rows={3}
                  value={admitForm.reasonForAdmission}
                  onChange={(e) => setAdmitForm({ ...admitForm, reasonForAdmission: e.target.value })}
                  placeholder="Clinical diagnostic symptoms necessitating inpatient stay..."
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowAdmitModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Admit Inpatient</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHART NOTES MODAL */}
      {showNotesModal && selectedAdmission && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-md shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide">
                Nursing Progress Chart: {selectedAdmission.patient.user.firstName}
              </h3>
              <button onClick={() => setShowNotesModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleNotesSubmit} className="space-y-md">
              <div>
                <label className="block font-bold mb-2xs">Reason for Admission</label>
                <p className="bg-background p-xs border border-border rounded text-text-secondary">
                  {selectedAdmission.reasonForAdmission}
                </p>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Nursing Notes / Vital Logs *</label>
                <textarea
                  required
                  rows={5}
                  value={nursingNotesInput}
                  onChange={(e) => setNursingNotesInput(e.target.value)}
                  placeholder="Record patient vitals, medications administered, pain scale levels, condition changes..."
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowNotesModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Progress note</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

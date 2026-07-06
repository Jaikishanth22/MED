import React, { useEffect, useState } from 'react';
import { 
  Heart, Truck, Plus, Loader2, 
  CheckCircle2, AlertTriangle, ShieldCheck, MapPin
} from 'lucide-react';
import api from '../api';

interface BloodBankLevel {
  id: string;
  bloodGroup: string;
  unitsAvailable: number;
}

interface BloodRequest {
  id: string;
  bloodGroup: string;
  unitsRequested: number;
  purpose: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  hospitalName: string | null;
  patient?: {
    user: {
      firstName: string;
      lastName: string;
    }
  } | null;
}

interface Ambulance {
  id: string;
  vehicleNumber: string;
  model: string;
  status: 'AVAILABLE' | 'ACTIVE' | 'MAINTENANCE';
  driverName: string;
  driverPhone: string;
  latitude: number | null;
  longitude: number | null;
}

interface DispatchLog {
  id: string;
  patientName: string;
  pickupLocation: string;
  destination: string;
  status: 'PENDING' | 'DISPATCHED' | 'COMPLETED' | 'CANCELLED';
  dispatchedAt: string;
  ambulance: {
    vehicleNumber: string;
    driverName: string;
    driverPhone: string;
  }
}

export default function LogisticsHub() {
  const [bloodLevels, setBloodLevels] = useState<BloodBankLevel[]>([]);
  const [bloodRequests, setBloodRequests] = useState<BloodRequest[]>([]);
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [dispatches, setDispatches] = useState<DispatchLog[]>([]);
  const [activeTab, setActiveTab] = useState<'blood' | 'ambulance'>('blood');
  const [loading, setLoading] = useState(true);

  // Modals
  const [showBloodForm, setShowBloodForm] = useState(false);
  const [showDispatchForm, setShowDispatchForm] = useState(false);

  // Form states
  const [bloodForm, setBloodForm] = useState({
    bloodGroup: 'A_POSITIVE',
    unitsRequested: '1',
    purpose: '',
    hospitalName: 'MedFlow Internal Hospital'
  });

  const [dispatchForm, setDispatchForm] = useState({
    ambulanceId: '',
    patientName: '',
    pickupLocation: '',
    destination: '',
    notes: ''
  });

  const [submitLoading, setSubmitLoading] = useState(false);

  const loadData = async () => {
    try {
      const [bloodRes, requestsRes, ambRes, dispRes] = await Promise.all([
        api.get('/logistics/bloodbank'),
        api.get('/logistics/bloodbank/requests'),
        api.get('/logistics/ambulances'),
        api.get('/logistics/ambulances/dispatches')
      ]);
      setBloodLevels(bloodRes.data);
      setBloodRequests(requestsRes.data);
      setAmbulances(ambRes.data);
      setDispatches(dispRes.data);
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

  const handleBloodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitLoading(true);

    try {
      await api.post('/logistics/bloodbank/request', bloodForm);
      setShowBloodForm(false);
      setBloodForm({
        bloodGroup: 'A_POSITIVE',
        unitsRequested: '1',
        purpose: '',
        hospitalName: 'MedFlow Internal Hospital'
      });
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Failed to request blood units');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleResolveBlood = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    if (!window.confirm(`Are you sure you want to set status as ${status}?`)) return;
    setSubmitLoading(true);

    try {
      await api.put(`/logistics/bloodbank/request/${id}/status`, { status });
      await loadData();
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to process blood request');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchForm.ambulanceId || !dispatchForm.patientName || !dispatchForm.pickupLocation || !dispatchForm.destination) return;
    setSubmitLoading(true);

    try {
      await api.post('/logistics/ambulances/dispatch', dispatchForm);
      setShowDispatchForm(false);
      setDispatchForm({
        ambulanceId: '',
        patientName: '',
        pickupLocation: '',
        destination: '',
        notes: ''
      });
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Failed to dispatch ambulance');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleCompleteDispatch = async (dispId: string) => {
    if (!window.confirm('Mark this dispatch as COMPLETED? Vehicle will be available.')) return;
    setSubmitLoading(true);

    try {
      await api.put(`/logistics/ambulances/dispatch/${dispId}/status`, {
        status: 'COMPLETED'
      });
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Failed to update dispatch status');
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

  const availableAmbs = ambulances.filter(a => a.status === 'AVAILABLE');

  return (
    <div className="space-y-lg font-sans text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Emergency Logistics Console</h1>
          <p className="text-xs text-text-secondary">Hospital Blood bank inventory and emergency Ambulance dispatch hub</p>
        </div>
        <div className="flex items-center gap-xs">
          <button 
            onClick={() => setActiveTab('blood')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'blood' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Blood Bank Board
          </button>
          <button 
            onClick={() => setActiveTab('ambulance')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'ambulance' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Ambulance Fleet Console
          </button>
        </div>
      </div>

      {activeTab === 'blood' ? (
        <div className="space-y-md">
          {/* Blood grid stock board */}
          <div className="bg-surface border border-border rounded-lg p-md space-y-md">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide flex items-center gap-xs">
                  <Heart className="w-5 h-5 text-error fill-error/25" />
                  <span>Blood Inventory Levels</span>
                </h2>
                <p className="text-[10px] text-text-secondary">Molecular type storage units currently in stock</p>
              </div>
              <button
                onClick={() => setShowBloodForm(true)}
                className="bg-primary hover:bg-primary-hover text-white py-2xs px-md rounded font-bold"
              >
                Request Blood Units
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-md">
              {bloodLevels.map(lvl => (
                <div key={lvl.id} className="border border-border p-sm rounded-lg text-center space-y-2xs bg-surface shadow-sm">
                  <span className="text-[10px] text-text-secondary font-bold uppercase tracking-wider block">Group</span>
                  <span className="text-lg font-bold text-text-primary">{lvl.bloodGroup.replace('_POSITIVE', '+').replace('_NEGATIVE', '-')}</span>
                  <div className={`mt-2xs font-bold font-mono py-[2px] rounded text-xs ${lvl.unitsAvailable <= 5 ? 'bg-error-light text-error' : 'bg-primary-light text-primary'}`}>
                    {lvl.unitsAvailable} Units
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Blood Requests ledger */}
          <div className="bg-surface border border-border rounded-lg p-md space-y-md">
            <div>
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Blood requests log</h2>
              <p className="text-[10px] text-text-secondary">Historical and pending blood supply orders</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                    <th className="py-xs px-md">Requested Group</th>
                    <th className="py-xs px-md">Units</th>
                    <th className="py-xs px-md">Destination / Hospital</th>
                    <th className="py-xs px-md">Purpose</th>
                    <th className="py-xs px-md">Ordered Date</th>
                    <th className="py-xs px-md">Status</th>
                    <th className="py-xs px-md text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {bloodRequests.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-xl text-center text-text-secondary">
                        No blood request records in system.
                      </td>
                    </tr>
                  ) : (
                    bloodRequests.map(req => (
                      <tr key={req.id} className="hover:bg-background/25 font-medium">
                        <td className="py-xs px-md font-bold text-primary">
                          {req.bloodGroup.replace('_POSITIVE', '+').replace('_NEGATIVE', '-')}
                        </td>
                        <td className="py-xs px-md font-mono font-bold">{req.unitsRequested}</td>
                        <td className="py-xs px-md text-text-secondary">{req.hospitalName || 'Internal Ward'}</td>
                        <td className="py-xs px-md text-text-secondary truncate max-w-xs">{req.purpose || 'Emergency transfusion'}</td>
                        <td className="py-xs px-md text-text-secondary">
                          {new Date(req.requestedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="py-xs px-md">
                          <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase tracking-wide ${
                            req.status === 'APPROVED' ? 'bg-success-light text-success' :
                            req.status === 'PENDING' ? 'bg-warning-light text-warning' : 'bg-error-light text-error'
                          }`}>
                            {req.status}
                          </span>
                        </td>
                        <td className="py-xs px-md text-right">
                          {req.status === 'PENDING' && (
                            <div className="flex gap-xs justify-end">
                              <button
                                onClick={() => handleResolveBlood(req.id, 'APPROVED')}
                                className="bg-success text-white px-2xs py-[3px] rounded hover:bg-success/90 font-bold"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleResolveBlood(req.id, 'REJECTED')}
                                className="bg-error text-white px-2xs py-[3px] rounded hover:bg-error-light hover:text-error hover:border hover:border-error/20 font-bold"
                              >
                                Reject
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-md">
          {/* Ambulance vehicles list layout */}
          <div className="bg-surface border border-border rounded-lg p-md space-y-md">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide flex items-center gap-xs">
                  <Truck className="w-5 h-5 text-primary" />
                  <span>Ambulance Vehicle Fleet</span>
                </h2>
                <p className="text-[10px] text-text-secondary">Emergency response vehicles status grid</p>
              </div>
              <button
                onClick={() => setShowDispatchForm(true)}
                className="bg-primary hover:bg-primary-hover text-white py-2xs px-md rounded font-bold"
              >
                Dispatch Ambulance
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-md">
              {ambulances.map(amb => (
                <div key={amb.id} className="border border-border p-md rounded-lg bg-surface flex flex-col justify-between space-y-xs shadow-sm">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-sm text-text-primary font-mono">{amb.vehicleNumber}</h4>
                      <p className="text-[9px] text-text-secondary font-medium">{amb.model}</p>
                    </div>
                    <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase tracking-wide ${
                      amb.status === 'AVAILABLE' ? 'bg-success-light text-success' :
                      amb.status === 'ACTIVE' ? 'bg-error-light text-error animate-pulse' : 'bg-warning-light text-warning'
                    }`}>
                      {amb.status}
                    </span>
                  </div>

                  <div className="border-t border-border/60 pt-xs space-y-2xs text-[10px] text-text-secondary font-medium">
                    <p>Driver: <strong className="text-text-primary">{amb.driverName}</strong></p>
                    <p>Contact: <strong className="text-text-primary">{amb.driverPhone}</strong></p>
                    {amb.latitude && (
                      <p className="flex items-center gap-2xs font-mono text-[9px] text-primary mt-2xs">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Coordinates: {amb.latitude.toFixed(4)}, {amb.longitude?.toFixed(4)}</span>
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Dispatches Ledger */}
          <div className="bg-surface border border-border rounded-lg p-md space-y-md">
            <div>
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Active dispatch logs</h2>
              <p className="text-[10px] text-text-secondary">Historical and active ambulance emergencies dispatches</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                    <th className="py-xs px-md">Ambulance</th>
                    <th className="py-xs px-md">Patient Name</th>
                    <th className="py-xs px-md">Pickup Location</th>
                    <th className="py-xs px-md">Destination</th>
                    <th className="py-xs px-md">Dispatched At</th>
                    <th className="py-xs px-md">Status</th>
                    <th className="py-xs px-md text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {dispatches.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-xl text-center text-text-secondary">
                        No ambulance dispatches logged.
                      </td>
                    </tr>
                  ) : (
                    dispatches.map(disp => (
                      <tr key={disp.id} className="hover:bg-background/25">
                        <td className="py-xs px-md">
                          <div className="font-bold text-text-primary font-mono">{disp.ambulance.vehicleNumber}</div>
                          <div className="text-[9px] text-text-secondary">{disp.ambulance.driverName}</div>
                        </td>
                        <td className="py-xs px-md font-semibold text-text-primary">{disp.patientName}</td>
                        <td className="py-xs px-md text-text-secondary">{disp.pickupLocation}</td>
                        <td className="py-xs px-md text-text-secondary">{disp.destination}</td>
                        <td className="py-xs px-md text-text-secondary">
                          {new Date(disp.dispatchedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="py-xs px-md">
                          <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase tracking-wide ${
                            disp.status === 'COMPLETED' ? 'bg-success-light text-success' :
                            disp.status === 'DISPATCHED' ? 'bg-error-light text-error' : 'bg-warning-light text-warning'
                          }`}>
                            {disp.status}
                          </span>
                        </td>
                        <td className="py-xs px-md text-right">
                          {disp.status === 'DISPATCHED' && (
                            <button
                              onClick={() => handleCompleteDispatch(disp.id)}
                              className="bg-success hover:bg-success/90 text-white px-2xs py-[3px] rounded font-bold"
                            >
                              Arrived (Complete)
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
        </div>
      )}

      {/* BLOOD REQUEST MODAL */}
      {showBloodForm && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-sm shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Request Blood Units</h3>
              <button onClick={() => setShowBloodForm(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleBloodSubmit} className="space-y-md">
              <div>
                <label className="block font-bold mb-2xs">Blood Type Group *</label>
                <select
                  value={bloodForm.bloodGroup}
                  onChange={(e) => setBloodForm({ ...bloodForm, bloodGroup: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-bold"
                >
                  <option value="A_POSITIVE">A+</option>
                  <option value="A_NEGATIVE">A-</option>
                  <option value="B_POSITIVE">B+</option>
                  <option value="B_NEGATIVE">B-</option>
                  <option value="AB_POSITIVE">AB+</option>
                  <option value="AB_NEGATIVE">AB-</option>
                  <option value="O_POSITIVE">O+</option>
                  <option value="O_NEGATIVE">O-</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Units Required *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={bloodForm.unitsRequested}
                  onChange={(e) => setBloodForm({ ...bloodForm, unitsRequested: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none text-center font-bold font-mono"
                />
              </div>

              <div>
                <label className="block font-bold mb-2xs">Requesting Hospital / Organization</label>
                <input
                  type="text"
                  value={bloodForm.hospitalName}
                  onChange={(e) => setBloodForm({ ...bloodForm, hospitalName: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold mb-2xs">Clinical Purpose</label>
                <textarea
                  rows={2}
                  value={bloodForm.purpose}
                  onChange={(e) => setBloodForm({ ...bloodForm, purpose: e.target.value })}
                  placeholder="e.g. Inpatient surgery, emergency transfusion..."
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowBloodForm(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Submit Request</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DISPATCH AMBULANCE MODAL */}
      {showDispatchForm && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-md shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Dispatch Ambulance</h3>
              <button onClick={() => setShowDispatchForm(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleDispatchSubmit} className="space-y-md">
              <div>
                <label className="block font-bold mb-2xs">Select Available Vehicle *</label>
                <select
                  required
                  value={dispatchForm.ambulanceId}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, ambulanceId: e.target.value })}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-bold font-mono"
                >
                  <option value="">-- Select Available Vehicle --</option>
                  {availableAmbs.map(a => (
                    <option key={a.id} value={a.id}>{a.vehicleNumber} - {a.model} ({a.driverName})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Patient Name *</label>
                <input
                  type="text"
                  required
                  value={dispatchForm.patientName}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, patientName: e.target.value })}
                  placeholder="Patient Name"
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold mb-2xs">Pickup Location (Address) *</label>
                <input
                  type="text"
                  required
                  value={dispatchForm.pickupLocation}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, pickupLocation: e.target.value })}
                  placeholder="Street address, junction, etc."
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold mb-2xs">Destination Ward / ER *</label>
                <input
                  type="text"
                  required
                  value={dispatchForm.destination}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, destination: e.target.value })}
                  placeholder="e.g. Emergency Room, ICU Entrance"
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowDispatchForm(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Launch Dispatch</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

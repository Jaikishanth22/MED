import React, { useEffect, useState } from 'react';
import { 
  Pill, Loader2, ClipboardList, 
  CheckCircle2, AlertTriangle, Plus, Search, Trash2
} from 'lucide-react';
import api from '../api';

interface PrescriptionItem {
  id: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: number;
  medicine: {
    id: string;
    name: string;
    quantity: number;
  };
}

interface Prescription {
  id: string;
  notes: string | null;
  status: 'PENDING' | 'DISPENSED';
  createdAt: string;
  patient: {
    user: {
      firstName: string;
      lastName: string;
    }
  };
  doctor: {
    user: {
      firstName: string;
      lastName: string;
    }
  };
  items: PrescriptionItem[];
}

interface DrugItem {
  id: string;
  name: string;
  category: 'MEDICINE';
  quantity: number;
  unit: string;
  minStockAlert: number;
  pricePerUnit: number;
  batchNumber: string | null;
  expiryDate: string | null;
  vendorName: string | null;
}

export default function PharmacyPortal() {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [drugs, setDrugs] = useState<DrugItem[]>([]);
  const [activeTab, setActiveTab] = useState<'prescriptions' | 'inventory' | 'alerts'>('prescriptions');
  const [loading, setLoading] = useState(true);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showReplenishModal, setShowReplenishModal] = useState(false);
  const [selectedDrug, setSelectedDrug] = useState<DrugItem | null>(null);

  // Form states
  const [replenishQty, setReplenishQty] = useState('0');
  const [addForm, setAddForm] = useState({
    name: '',
    category: 'MEDICINE' as const,
    quantity: '100',
    unit: 'Tablets',
    minStockAlert: '20',
    pricePerUnit: '0.50',
    batchNumber: '',
    expiryDate: '',
    vendorName: ''
  });

  const [submitLoading, setSubmitLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const loadData = async () => {
    try {
      const [prescRes, drugsRes] = await Promise.all([
        api.get('/pharmacy'),
        api.get('/inventory?category=MEDICINE')
      ]);
      setPrescriptions(prescRes.data);
      setDrugs(drugsRes.data);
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

  const handleDispense = async (prescriptionId: string) => {
    setSubmitLoading(true);

    try {
      await api.post(`/pharmacy/${prescriptionId}/dispense`);
      alert('Prescription items dispensed successfully! Medicine stock updated.');
      await loadData();
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to dispense prescription. Check stock levels.');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleAddMedicineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitLoading(true);

    try {
      await api.post('/inventory', addForm);
      setShowAddModal(false);
      setAddForm({
        name: '',
        category: 'MEDICINE',
        quantity: '100',
        unit: 'Tablets',
        minStockAlert: '20',
        pricePerUnit: '0.50',
        batchNumber: '',
        expiryDate: '',
        vendorName: ''
      });
      await loadData();
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.error || 'Failed to register medicine');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleOpenReplenish = (drug: DrugItem) => {
    setSelectedDrug(drug);
    setReplenishQty('0');
    setShowReplenishModal(true);
  };

  const handleReplenishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDrug) return;
    setSubmitLoading(true);

    const newQty = selectedDrug.quantity + parseInt(replenishQty);

    try {
      await api.put(`/inventory/${selectedDrug.id}`, {
        name: selectedDrug.name,
        quantity: newQty,
        unit: selectedDrug.unit,
        minStockAlert: selectedDrug.minStockAlert,
        pricePerUnit: selectedDrug.pricePerUnit,
        batchNumber: selectedDrug.batchNumber,
        expiryDate: selectedDrug.expiryDate,
        vendorName: selectedDrug.vendorName
      });
      setShowReplenishModal(false);
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Failed to replenish stock');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleDeleteDrug = async (id: string) => {
    if (!window.confirm('Delete this medicine from the pharmacy catalogue?')) return;
    
    try {
      await api.delete(`/inventory/${id}`);
      await loadData();
    } catch (err) {
      console.error(err);
      alert('Deletion failed');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const pendingPresc = prescriptions.filter(p => p.status === 'PENDING');
  const dispensedPresc = prescriptions.filter(p => p.status === 'DISPENSED');
  const lowStockDrugs = drugs.filter(d => d.quantity <= d.minStockAlert);

  const filteredDrugs = drugs.filter(d => 
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (d.batchNumber && d.batchNumber.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-lg font-sans text-xs">
      {/* Header Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Pharmacy Information Console</h1>
          <p className="text-xs text-text-secondary">Dispense clinical prescriptions, track molecular stocks, and view warnings</p>
        </div>
        <div className="flex items-center gap-xs">
          <button 
            onClick={() => setActiveTab('prescriptions')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'prescriptions' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Prescription Queue ({pendingPresc.length})
          </button>
          <button 
            onClick={() => setActiveTab('inventory')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'inventory' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Medicine Inventory
          </button>
          <button 
            onClick={() => setActiveTab('alerts')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'alerts' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Reorder Alerts ({lowStockDrugs.length})
          </button>
        </div>
      </div>

      {activeTab === 'prescriptions' && (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Outpatient Prescription Queue</h2>
            <p className="text-[10px] text-text-secondary">Doctor prescription scripts awaiting dispensing</p>
          </div>

          <div className="space-y-md">
            {pendingPresc.length === 0 ? (
              <p className="text-text-secondary text-center py-xl">No pending prescriptions in queue.</p>
            ) : (
              pendingPresc.map(presc => (
                <div key={presc.id} className="border border-border rounded-lg p-md bg-background/25 flex flex-col md:flex-row justify-between items-start md:items-center gap-md">
                  <div className="space-y-xs flex-1">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-sm text-text-primary">Patient: {presc.patient.user.firstName} {presc.patient.user.lastName}</h4>
                        <p className="text-[10px] text-text-secondary">Ordered by Dr. {presc.doctor.user.firstName} {presc.doctor.user.lastName} on {new Date(presc.createdAt).toLocaleDateString()}</p>
                      </div>
                      <span className="bg-warning-light text-warning px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase tracking-wide">Pending</span>
                    </div>

                    <div className="border-t border-border/60 pt-xs">
                      <p className="font-bold text-[9px] text-text-secondary uppercase mb-2xs">Prescribed Items</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-xs">
                        {presc.items.map(item => (
                          <div key={item.id} className="bg-surface border border-border/40 p-2xs rounded flex justify-between items-center">
                            <div>
                              <p className="font-bold text-text-primary">{item.medicine.name}</p>
                              <p className="text-[9px] text-text-secondary">{item.dosage} - {item.frequency} for {item.duration}</p>
                            </div>
                            <span className="font-bold text-primary font-mono bg-primary-light px-2xs rounded">x{item.quantity}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-stretch md:items-end gap-2xs w-full md:w-auto">
                    <button
                      onClick={() => handleDispense(presc.id)}
                      disabled={submitLoading}
                      className="bg-primary hover:bg-primary-hover text-white py-xs px-md rounded-md font-bold text-center"
                    >
                      Dispense Prescription
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'inventory' && (
        <div className="space-y-md">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-md justify-between items-stretch sm:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="w-4 h-4 absolute left-md top-1/2 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search molecular drugs list by name, batch..."
                className="w-full pl-xl pr-md py-2xs text-xs border border-border rounded-md focus:outline-none focus:border-primary bg-surface"
              />
            </div>
            
            <button 
              onClick={() => setShowAddModal(true)}
              className="flex items-center justify-center gap-2xs bg-primary hover:bg-primary-hover text-white text-xs font-bold py-2xs px-md rounded-md transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Drug</span>
            </button>
          </div>

          {/* Drugs Grid Table */}
          <div className="bg-surface border border-border rounded-lg shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                  <th className="py-xs px-md">Medicine Name</th>
                  <th className="py-xs px-md">Batch No.</th>
                  <th className="py-xs px-md">Available Qty</th>
                  <th className="py-xs px-md">Unit Price</th>
                  <th className="py-xs px-md">Vendor</th>
                  <th className="py-xs px-md">Expiry Date</th>
                  <th className="py-xs px-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredDrugs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-xl text-center text-text-secondary">
                      No drug items registered.
                    </td>
                  </tr>
                ) : (
                  filteredDrugs.map(drug => (
                    <tr key={drug.id} className="hover:bg-background/25">
                      <td className="py-xs px-md">
                        <div className="font-bold text-text-primary flex items-center gap-2xs">
                          <span>{drug.name}</span>
                          {drug.quantity <= drug.minStockAlert && (
                            <span className="text-error" title="Low stock!"><AlertTriangle className="w-3.5 h-3.5 fill-error-light" /></span>
                          )}
                        </div>
                      </td>
                      <td className="py-xs px-md font-mono text-text-secondary">{drug.batchNumber || 'N/A'}</td>
                      <td className={`py-xs px-md font-bold font-mono ${drug.quantity <= drug.minStockAlert ? 'text-error' : 'text-text-primary'}`}>
                        {drug.quantity} {drug.unit}
                      </td>
                      <td className="py-xs px-md text-text-secondary font-mono">${drug.pricePerUnit.toFixed(2)}</td>
                      <td className="py-xs px-md text-text-secondary">{drug.vendorName || 'Hospital Supply'}</td>
                      <td className="py-xs px-md text-text-secondary">
                        {drug.expiryDate ? new Date(drug.expiryDate).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="py-xs px-md text-right space-x-xs">
                        <button
                          onClick={() => handleOpenReplenish(drug)}
                          className="bg-accent text-white px-2xs py-[3px] rounded hover:bg-accent-hover font-bold"
                        >
                          Replenish Stock
                        </button>
                        <button
                          onClick={() => handleDeleteDrug(drug.id)}
                          className="p-[3px] text-text-secondary hover:text-error rounded hover:bg-error-light/50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {activeTab === 'alerts' && (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div className="flex gap-md items-center text-error border-b border-border pb-xs">
            <AlertTriangle className="w-5 h-5 fill-error-light" />
            <div>
              <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Drug replenishment alerts</h2>
              <p className="text-[10px] text-text-secondary font-medium">Medicines falling below set threshold levels</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">
            {lowStockDrugs.length === 0 ? (
              <p className="text-text-secondary text-center py-lg col-span-3">All stocks healthy. No active alerts.</p>
            ) : (
              lowStockDrugs.map(drug => (
                <div key={drug.id} className="border border-error/20 bg-error-light/10 p-md rounded-lg flex flex-col justify-between space-y-xs">
                  <div>
                    <h4 className="font-bold text-sm text-text-primary">{drug.name}</h4>
                    <p className="text-[10px] text-text-secondary">Current Stock: <strong className="text-error font-mono">{drug.quantity} {drug.unit}</strong></p>
                    <p className="text-[10px] text-text-secondary">Minimum Required: <strong className="font-mono">{drug.minStockAlert} {drug.unit}</strong></p>
                  </div>
                  <button
                    onClick={() => handleOpenReplenish(drug)}
                    className="w-full text-center bg-error hover:bg-error-light text-white hover:text-error border hover:border-error/20 py-2xs rounded font-bold transition-colors"
                  >
                    Replenish Stock
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ADD DRUG MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-md shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Register Medicine Stock</h3>
              <button onClick={() => setShowAddModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleAddMedicineSubmit} className="space-y-md">
              <div>
                <label className="block font-bold mb-2xs">Medicine Name *</label>
                <input type="text" required value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" placeholder="e.g. Paracetamol 500mg" />
              </div>

              <div className="grid grid-cols-2 gap-xs">
                <div>
                  <label className="block font-bold mb-2xs">Initial Qty *</label>
                  <input type="number" required value={addForm.quantity} onChange={(e) => setAddForm({ ...addForm, quantity: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Unit Category *</label>
                  <input type="text" required value={addForm.unit} onChange={(e) => setAddForm({ ...addForm, unit: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" placeholder="Tablets" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Min Threshold *</label>
                  <input type="number" required value={addForm.minStockAlert} onChange={(e) => setAddForm({ ...addForm, minStockAlert: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Unit Price ($) *</label>
                  <input type="number" step="0.01" required value={addForm.pricePerUnit} onChange={(e) => setAddForm({ ...addForm, pricePerUnit: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-xs border-t border-border pt-md">
                <div>
                  <label className="block font-bold mb-2xs">Batch Number</label>
                  <input type="text" value={addForm.batchNumber} onChange={(e) => setAddForm({ ...addForm, batchNumber: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-mono" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Expiration Date</label>
                  <input type="date" value={addForm.expiryDate} onChange={(e) => setAddForm({ ...addForm, expiryDate: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-medium" />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Vendor Name</label>
                <input type="text" value={addForm.vendorName} onChange={(e) => setAddForm({ ...addForm, vendorName: e.target.value })} className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none" />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Register drug</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REPLENISH MODAL */}
      {showReplenishModal && selectedDrug && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-sm shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide">Replenish Stock: {selectedDrug.name}</h3>
              <button onClick={() => setShowReplenishModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleReplenishSubmit} className="space-y-md">
              <div>
                <span className="text-[10px] text-text-secondary font-bold uppercase block mb-2xs">Current Stock</span>
                <p className="font-bold text-text-primary">{selectedDrug.quantity} {selectedDrug.unit}</p>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Refill Quantity *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={replenishQty}
                  onChange={(e) => setReplenishQty(e.target.value)}
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none text-center font-bold"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowReplenishModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Refill</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

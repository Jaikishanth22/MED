import React, { useEffect, useState } from 'react';
import { 
  FlaskConical, Loader2, ClipboardList, 
  CheckCircle, ShieldAlert, CheckCircle2
} from 'lucide-react';
import api from '../api';

interface LabTest {
  id: string;
  testName: string;
  category: string;
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED';
  resultDetails: string | null;
  sampleType: string | null;
  requestedAt: string;
  completedAt: string | null;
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
}

export default function LabPortal() {
  const [tests, setTests] = useState<LabTest[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'completed'>('pending');
  const [loading, setLoading] = useState(true);

  // Results Modal
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [selectedTest, setSelectedTest] = useState<LabTest | null>(null);
  const [resultInput, setResultInput] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);

  const fetchTests = async () => {
    try {
      const res = await api.get('/laboratory');
      setTests(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      await fetchTests();
      setLoading(false);
    }
    load();
  }, []);

  const handleOpenResults = (test: LabTest) => {
    setSelectedTest(test);
    setResultInput(test.resultDetails || '');
    setShowResultsModal(true);
  };

  const handleResultsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTest || !resultInput) return;
    setSubmitLoading(true);

    try {
      await api.put(`/laboratory/${selectedTest.id}/results`, {
        resultDetails: resultInput
      });
      setShowResultsModal(false);
      setResultInput('');
      await fetchTests();
    } catch (err) {
      console.error(err);
      alert('Failed to submit results');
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

  const pendingTests = tests.filter(t => t.status === 'PENDING');
  const completedTests = tests.filter(t => t.status === 'COMPLETED');

  return (
    <div className="space-y-lg font-sans text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Laboratory Information System</h1>
          <p className="text-xs text-text-secondary">Process test requests, register patient specimens, and publish diagnostic logs</p>
        </div>
        <div className="flex items-center gap-xs">
          <button 
            onClick={() => setActiveTab('pending')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'pending' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Pending Orders ({pendingTests.length})
          </button>
          <button 
            onClick={() => setActiveTab('completed')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'completed' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Finished Reports ({completedTests.length})
          </button>
        </div>
      </div>

      {activeTab === 'pending' ? (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Pending Specimen Queue</h2>
            <p className="text-[10px] text-text-secondary">Specimens awaiting extraction or lab reporting</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                  <th className="py-xs px-md">Patient</th>
                  <th className="py-xs px-md">Requested Test</th>
                  <th className="py-xs px-md">Category</th>
                  <th className="py-xs px-md">Sample Type</th>
                  <th className="py-xs px-md">Requested By</th>
                  <th className="py-xs px-md">Ordered Date</th>
                  <th className="py-xs px-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pendingTests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-xl text-center text-text-secondary">
                      No pending laboratory orders.
                    </td>
                  </tr>
                ) : (
                  pendingTests.map(test => (
                    <tr key={test.id} className="hover:bg-background/25">
                      <td className="py-xs px-md font-bold text-text-primary">
                        {test.patient.user.firstName} {test.patient.user.lastName}
                      </td>
                      <td className="py-xs px-md font-semibold text-primary">{test.testName}</td>
                      <td className="py-xs px-md text-text-secondary">{test.category}</td>
                      <td className="py-xs px-md font-mono text-accent">{test.sampleType || 'N/A'}</td>
                      <td className="py-xs px-md text-text-secondary">Dr. {test.doctor.user.firstName} {test.doctor.user.lastName}</td>
                      <td className="py-xs px-md text-text-secondary">
                        {new Date(test.requestedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="py-xs px-md text-right">
                        <button
                          onClick={() => handleOpenResults(test)}
                          className="bg-primary hover:bg-primary-hover text-white px-2xs py-[3px] rounded font-bold"
                        >
                          Enter Results
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">Archived Laboratory Reports</h2>
            <p className="text-[10px] text-text-secondary">Completed patient diagnostic logs</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
                  <th className="py-xs px-md">Patient</th>
                  <th className="py-xs px-md">Test Name</th>
                  <th className="py-xs px-md">Requesting Doctor</th>
                  <th className="py-xs px-md">Sample</th>
                  <th className="py-xs px-md">Diagnostic Results Outcome</th>
                  <th className="py-xs px-md">Completed Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {completedTests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-xl text-center text-text-secondary">
                      No completed laboratory tests.
                    </td>
                  </tr>
                ) : (
                  completedTests.map(test => (
                    <tr key={test.id} className="hover:bg-background/25">
                      <td className="py-xs px-md font-bold text-text-primary">
                        {test.patient.user.firstName} {test.patient.user.lastName}
                      </td>
                      <td className="py-xs px-md font-semibold text-primary">{test.testName}</td>
                      <td className="py-xs px-md text-text-secondary">Dr. {test.doctor.user.firstName} {test.doctor.user.lastName}</td>
                      <td className="py-xs px-md font-mono text-accent">{test.sampleType}</td>
                      <td className="py-xs px-md max-w-xs truncate text-text-secondary font-mono bg-background/50 p-2xs rounded">
                        {test.resultDetails}
                      </td>
                      <td className="py-xs px-md text-text-secondary">
                        {test.completedAt ? new Date(test.completedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : 'N/A'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ENTER RESULTS MODAL */}
      {showResultsModal && selectedTest && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-md shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Enter Laboratory Results</h3>
              <button onClick={() => setShowResultsModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleResultsSubmit} className="space-y-md">
              <div>
                <span className="text-[10px] text-text-secondary font-bold uppercase block mb-2xs">Patient Name</span>
                <p className="font-bold text-text-primary">{selectedTest.patient.user.firstName} {selectedTest.patient.user.lastName}</p>
              </div>

              <div>
                <span className="text-[10px] text-text-secondary font-bold uppercase block mb-2xs">Test Name</span>
                <p className="font-semibold text-primary">{selectedTest.testName} ({selectedTest.sampleType})</p>
              </div>

              <div>
                <label className="block font-bold mb-2xs">Diagnostic Test Values / Results *</label>
                <textarea
                  required
                  rows={6}
                  value={resultInput}
                  onChange={(e) => setResultInput(e.target.value)}
                  placeholder="Record values (e.g. Hemoglobin: 14.2 g/dL, WBC: 6,500 /mcL, platelets: 250,000 /mcL...)"
                  className="w-full border border-border p-2xs rounded bg-background/50 focus:outline-none font-mono"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowResultsModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Publish Reports</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

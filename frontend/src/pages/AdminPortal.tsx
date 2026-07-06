import React, { useEffect, useState } from 'react';
import { 
  UserPlus, ShieldAlert, Key, Edit2, 
  Trash2, UserCheck, UserX, Loader2, Search
} from 'lucide-react';
import api from '../api';

interface StaffMember {
  id: string;
  username: string;
  email: string;
  role: 'ADMIN' | 'DOCTOR' | 'NURSE' | 'RECEPTIONIST' | 'LAB_TECH' | 'PHARMACIST';
  firstName: string;
  lastName: string;
  phone: string | null;
  isActive: boolean;
  staffProfile?: {
    id: string;
    employeeId: string;
    department: string;
    designation: string;
  } | null;
  doctor?: {
    id: string;
    specialty: string;
    licenseNumber: string;
    consultationFee: number;
    roomNumber: string;
  } | null;
}

interface AuditLog {
  id: string;
  username: string;
  action: string;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export default function AdminPortal() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [activeTab, setActiveTab] = useState<'staff' | 'logs'>('staff');
  const [searchQuery, setSearchQuery] = useState('');
  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Modals status
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    role: 'DOCTOR',
    firstName: '',
    lastName: '',
    phone: '',
    department: '',
    designation: '',
    specialty: '',
    licenseNumber: '',
    consultationFee: '0',
    roomNumber: ''
  });

  const [passwordForm, setPasswordForm] = useState({
    newPassword: ''
  });

  const [submitLoading, setSubmitLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchStaff = async () => {
    try {
      const res = await api.get('/auth/staff');
      setStaff(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await api.get(`/analytics/audit-logs?search=${logSearchQuery}`);
      setLogs(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      if (activeTab === 'staff') {
        await fetchStaff();
      } else {
        await fetchLogs();
      }
      setLoading(false);
    }
    loadData();
  }, [activeTab, logSearchQuery]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitLoading(true);
    setFormError('');

    try {
      await api.post('/auth/staff', formData);
      setShowCreateModal(false);
      resetForm();
      await fetchStaff();
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Registration failed');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleEditOpen = (member: StaffMember) => {
    setSelectedStaff(member);
    setFormData({
      username: member.username,
      email: member.email,
      password: '', // blank password, not modified
      role: member.role,
      firstName: member.firstName,
      lastName: member.lastName,
      phone: member.phone || '',
      department: member.staffProfile?.department || '',
      designation: member.staffProfile?.designation || '',
      specialty: member.doctor?.specialty || '',
      licenseNumber: member.doctor?.licenseNumber || '',
      consultationFee: member.doctor?.consultationFee.toString() || '0',
      roomNumber: member.doctor?.roomNumber || ''
    });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;
    setSubmitLoading(true);
    setFormError('');

    try {
      await api.put(`/auth/staff/${selectedStaff.id}`, formData);
      setShowEditModal(false);
      resetForm();
      await fetchStaff();
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Update failed');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleToggleStatus = async (member: StaffMember) => {
    try {
      await api.put(`/auth/staff/${member.id}`, {
        firstName: member.firstName,
        lastName: member.lastName,
        isActive: !member.isActive
      });
      await fetchStaff();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteStaff = async (id: string) => {
    if (!window.confirm('Are you absolutely sure you want to delete this staff member? All related profiles will be deleted.')) {
      return;
    }

    try {
      await api.delete(`/auth/staff/${id}`);
      await fetchStaff();
    } catch (err) {
      console.error(err);
    }
  };

  const handleResetPasswordOpen = (member: StaffMember) => {
    setSelectedStaff(member);
    setPasswordForm({ newPassword: '' });
    setShowResetModal(true);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff || !passwordForm.newPassword) return;
    setSubmitLoading(true);

    try {
      await api.put(`/auth/staff/${selectedStaff.id}/password`, {
        newPassword: passwordForm.newPassword
      });
      setShowResetModal(false);
      alert('Password updated successfully.');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Password update failed');
    } finally {
      setSubmitLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      username: '',
      email: '',
      password: '',
      role: 'DOCTOR',
      firstName: '',
      lastName: '',
      phone: '',
      department: '',
      designation: '',
      specialty: '',
      licenseNumber: '',
      consultationFee: '0',
      roomNumber: ''
    });
    setFormError('');
    setSelectedStaff(null);
  };

  const filteredStaff = staff.filter(member => {
    const query = searchQuery.toLowerCase();
    return (
      member.firstName.toLowerCase().includes(query) ||
      member.lastName.toLowerCase().includes(query) ||
      member.email.toLowerCase().includes(query) ||
      member.username.toLowerCase().includes(query) ||
      member.role.toLowerCase().includes(query) ||
      (member.staffProfile?.department && member.staffProfile.department.toLowerCase().includes(query))
    );
  });

  return (
    <div className="space-y-lg font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-md">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary">Administrative Services Console</h1>
          <p className="text-xs text-text-secondary">Hospital users, authentication parameters, and activity auditing</p>
        </div>
        <div className="flex items-center gap-xs">
          <button 
            onClick={() => setActiveTab('staff')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'staff' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Staff Accounts
          </button>
          <button 
            onClick={() => setActiveTab('logs')}
            className={`px-md py-xs rounded-md text-xs font-semibold border transition-colors ${
              activeTab === 'logs' ? 'bg-primary text-white border-primary' : 'bg-surface text-text-secondary border-border hover:bg-background'
            }`}
          >
            Audit Logs
          </button>
        </div>
      </div>

      {activeTab === 'staff' ? (
        <div className="space-y-md">
          {/* Controls Bar */}
          <div className="flex flex-col sm:flex-row gap-md justify-between items-stretch sm:items-center">
            {/* Search Input */}
            <div className="relative max-w-sm flex-1">
              <Search className="w-4 h-4 absolute left-md top-1/2 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search staff by name, role, department..."
                className="w-full pl-xl pr-md py-2xs text-xs border border-border rounded-md focus:outline-none focus:border-primary bg-surface"
              />
            </div>
            
            <button 
              onClick={() => { resetForm(); setShowCreateModal(true); }}
              className="flex items-center justify-center gap-2xs bg-primary hover:bg-primary-hover text-white text-xs font-bold py-2xs px-md rounded-md transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Register Staff Account</span>
            </button>
          </div>

          {/* Staff Table */}
          <div className="bg-surface border border-border rounded-lg shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase tracking-wider border-b border-border">
                  <th className="py-xs px-md">Employee ID</th>
                  <th className="py-xs px-md">Name</th>
                  <th className="py-xs px-md">Email / Username</th>
                  <th className="py-xs px-md">Role</th>
                  <th className="py-xs px-md">Department</th>
                  <th className="py-xs px-md">Status</th>
                  <th className="py-xs px-md text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-xl text-center text-text-secondary">
                      Loading staff records...
                    </td>
                  </tr>
                ) : filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-xl text-center text-text-secondary">
                      No staff accounts found.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((member) => (
                    <tr key={member.id} className="hover:bg-background/25">
                      <td className="py-xs px-md font-mono font-semibold text-primary">
                        {member.staffProfile?.employeeId || 'N/A'}
                      </td>
                      <td className="py-xs px-md font-semibold text-text-primary">
                        {member.firstName} {member.lastName}
                      </td>
                      <td className="py-xs px-md text-text-secondary">
                        <div>{member.email}</div>
                        <div className="font-mono text-[10px]">{member.username}</div>
                      </td>
                      <td className="py-xs px-md">
                        <span className="bg-primary-light text-primary px-2xs py-[2px] rounded-full font-bold text-[10px] tracking-wide uppercase">
                          {member.role}
                        </span>
                      </td>
                      <td className="py-xs px-md text-text-secondary">
                        {member.staffProfile?.department || (member.role === 'DOCTOR' ? member.doctor?.specialty : 'N/A')}
                      </td>
                      <td className="py-xs px-md">
                        <button
                          onClick={() => handleToggleStatus(member)}
                          className={`flex items-center gap-2xs px-2xs py-[2px] rounded-md font-semibold text-[10px] transition-colors border ${
                            member.isActive
                              ? 'text-success bg-success-light/30 border-success/20 hover:bg-error-light/30 hover:text-error hover:border-error/20'
                              : 'text-error bg-error-light/30 border-error/20 hover:bg-success-light/30 hover:text-success hover:border-success/20'
                          }`}
                          title={member.isActive ? 'Deactivate User' : 'Activate User'}
                        >
                          {member.isActive ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              <span>Deactive</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-xs px-md text-right space-x-xs">
                        <button
                          onClick={() => handleEditOpen(member)}
                          className="p-[3px] text-text-secondary hover:text-primary hover:bg-primary-light/50 rounded transition-colors"
                          title="Edit Details"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleResetPasswordOpen(member)}
                          className="p-[3px] text-text-secondary hover:text-warning hover:bg-warning-light/50 rounded transition-colors"
                          title="Reset Password"
                        >
                          <Key className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteStaff(member.id)}
                          className="p-[3px] text-text-secondary hover:text-error hover:bg-error-light/50 rounded transition-colors"
                          title="Delete Account"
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
      ) : (
        <div className="space-y-md">
          {/* Controls Bar for Logs */}
          <div className="flex gap-md justify-between items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="w-4 h-4 absolute left-md top-1/2 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                value={logSearchQuery}
                onChange={(e) => setLogSearchQuery(e.target.value)}
                placeholder="Search audit logs by actor, action description..."
                className="w-full pl-xl pr-md py-2xs text-xs border border-border rounded-md focus:outline-none focus:border-primary bg-surface"
              />
            </div>
          </div>

          {/* Audit Logs Table */}
          <div className="bg-surface border border-border rounded-lg shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase tracking-wider border-b border-border">
                  <th className="py-xs px-md">Timestamp</th>
                  <th className="py-xs px-md">Actor</th>
                  <th className="py-xs px-md">Action Code</th>
                  <th className="py-xs px-md">IP Address</th>
                  <th className="py-xs px-md">Description Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs font-medium text-text-primary">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-xl text-center text-text-secondary">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-xl text-center text-text-secondary">
                      No logs matching query.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-background/25">
                      <td className="py-xs px-md font-mono text-[10px] text-text-secondary">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-xs px-md font-bold">{log.username}</td>
                      <td className="py-xs px-md">
                        <span className="bg-accent/10 text-accent px-2xs py-[2px] rounded font-bold text-[9px] uppercase tracking-wide">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-xs px-md font-mono text-[10px] text-text-secondary">{log.ipAddress || '127.0.0.1'}</td>
                      <td className="py-xs px-md text-text-secondary font-sans">{log.details || 'No extended parameters logged.'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50 overflow-y-auto">
          <div className="bg-surface border border-border rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Register new staff account</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            {formError && (
              <div className="bg-error-light text-error border border-error/20 p-xs text-xs font-semibold rounded">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-md text-xs">
              <div className="grid grid-cols-2 gap-md">
                <div>
                  <label className="block font-bold mb-2xs">Username *</label>
                  <input type="text" required name="username" value={formData.username} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Email *</label>
                  <input type="email" required name="email" value={formData.email} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Temporary Password *</label>
                  <input type="password" required name="password" value={formData.password} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" placeholder="Min 6 characters" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Role *</label>
                  <select name="role" value={formData.role} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50">
                    <option value="DOCTOR">Doctor</option>
                    <option value="NURSE">Nurse</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                    <option value="LAB_TECH">Lab Technician</option>
                    <option value="PHARMACIST">Pharmacist</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-2xs">First Name *</label>
                  <input type="text" required name="firstName" value={formData.firstName} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Last Name *</label>
                  <input type="text" required name="lastName" value={formData.lastName} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Phone Number</label>
                  <input type="text" name="phone" value={formData.phone} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
              </div>

              {formData.role === 'DOCTOR' ? (
                <div className="border-t border-border pt-md space-y-md">
                  <h4 className="font-bold text-primary uppercase">Doctor Clinical Fields</h4>
                  <div className="grid grid-cols-2 gap-md">
                    <div>
                      <label className="block font-bold mb-2xs">Specialty *</label>
                      <input type="text" required={formData.role === 'DOCTOR'} name="specialty" value={formData.specialty} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" placeholder="e.g. Cardiology" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">License Number *</label>
                      <input type="text" required={formData.role === 'DOCTOR'} name="licenseNumber" value={formData.licenseNumber} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" placeholder="e.g. LIC10291" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Consultation Fee ($) *</label>
                      <input type="number" required={formData.role === 'DOCTOR'} name="consultationFee" value={formData.consultationFee} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Consultation Room *</label>
                      <input type="text" required={formData.role === 'DOCTOR'} name="roomNumber" value={formData.roomNumber} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" placeholder="e.g. Room 204" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border-t border-border pt-md space-y-md">
                  <h4 className="font-bold text-primary uppercase">Staff Profile Details</h4>
                  <div className="grid grid-cols-2 gap-md">
                    <div>
                      <label className="block font-bold mb-2xs">Department *</label>
                      <input type="text" required={formData.role !== 'DOCTOR'} name="department" value={formData.department} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" placeholder="e.g. Outpatient Division" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Designation *</label>
                      <input type="text" required={formData.role !== 'DOCTOR'} name="designation" value={formData.designation} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" placeholder="e.g. Head Nurse" />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Register Staff</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {showEditModal && selectedStaff && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50 overflow-y-auto">
          <div className="bg-surface border border-border rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Edit staff credentials: {selectedStaff.username}</h3>
              <button onClick={() => setShowEditModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            {formError && (
              <div className="bg-error-light text-error border border-error/20 p-xs text-xs font-semibold rounded">
                {formError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-md text-xs">
              <div className="grid grid-cols-2 gap-md">
                <div>
                  <label className="block font-bold mb-2xs">First Name *</label>
                  <input type="text" required name="firstName" value={formData.firstName} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Last Name *</label>
                  <input type="text" required name="lastName" value={formData.lastName} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
                <div>
                  <label className="block font-bold mb-2xs">Phone Number</label>
                  <input type="text" name="phone" value={formData.phone} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                </div>
              </div>

              {selectedStaff.role === 'DOCTOR' ? (
                <div className="border-t border-border pt-md space-y-md">
                  <h4 className="font-bold text-primary uppercase">Doctor Clinical Fields</h4>
                  <div className="grid grid-cols-2 gap-md">
                    <div>
                      <label className="block font-bold mb-2xs">Specialty *</label>
                      <input type="text" required name="specialty" value={formData.specialty} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">License Number *</label>
                      <input type="text" required name="licenseNumber" value={formData.licenseNumber} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Consultation Fee ($) *</label>
                      <input type="number" required name="consultationFee" value={formData.consultationFee} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Consultation Room *</label>
                      <input type="text" required name="roomNumber" value={formData.roomNumber} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border-t border-border pt-md space-y-md">
                  <h4 className="font-bold text-primary uppercase">Staff Profile Details</h4>
                  <div className="grid grid-cols-2 gap-md">
                    <div>
                      <label className="block font-bold mb-2xs">Department *</label>
                      <input type="text" required name="department" value={formData.department} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                    </div>
                    <div>
                      <label className="block font-bold mb-2xs">Designation *</label>
                      <input type="text" required name="designation" value={formData.designation} onChange={handleInputChange} className="w-full border border-border p-2xs rounded bg-background/50" />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {showResetModal && selectedStaff && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50">
          <div className="bg-surface border border-border rounded-lg w-full max-w-sm shadow-xl p-lg space-y-md">
            <div className="flex justify-between items-center border-b border-border pb-xs">
              <h3 className="text-xs font-bold text-text-primary uppercase tracking-wide">Reset Password: {selectedStaff.username}</h3>
              <button onClick={() => setShowResetModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="space-y-md text-xs">
              <div>
                <label className="block font-bold mb-2xs">New Password *</label>
                <input
                  type="password"
                  required
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ newPassword: e.target.value })}
                  placeholder="Min 6 characters"
                  className="w-full border border-border p-2xs rounded bg-background/50"
                />
              </div>

              <div className="pt-md border-t border-border flex justify-end gap-md">
                <button type="button" onClick={() => setShowResetModal(false)} className="px-md py-xs border border-border rounded font-semibold text-text-secondary hover:bg-background">Cancel</button>
                <button type="submit" disabled={submitLoading} className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-xs rounded font-bold">
                  {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Update Password</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

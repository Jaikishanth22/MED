import React, { useEffect, useState } from 'react';
import { 
  CreditCard, Loader2, Search, Printer, 
  CheckCircle2, AlertTriangle, FileSpreadsheet, DollarSign
} from 'lucide-react';
import api from '../api';

interface Patient {
  patientUid: string;
  user: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
  }
}

interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  discount: number;
  tax: number;
  amountPaid: number;
  balance: number;
  status: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'VOID';
  billingDate: string;
  dueDate: string;
  paymentMethod: string | null;
  items: string; // JSON string of: {description: string, quantity: number, unitPrice: number, total: number}[]
  patient: Patient;
}

export default function BillingDesk() {
  const [invoices, setInvoices] = useState<BillingInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoice | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  // Form states
  const [paymentAmount, setPaymentAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [submitLoading, setSubmitLoading] = useState(false);

  const fetchInvoices = async () => {
    try {
      const res = await api.get('/billing');
      setInvoices(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    async function load() {
      setLoading(true);
      await fetchInvoices();
      setLoading(false);
    }
    load();
  }, []);

  const handleOpenInvoice = (inv: BillingInvoice) => {
    setSelectedInvoice(inv);
    setPaymentAmount(inv.balance.toString());
    setShowInvoiceModal(true);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || !paymentAmount) return;
    setSubmitLoading(true);

    try {
      await api.put(`/billing/${selectedInvoice.id}/pay`, {
        amountPaid: parseFloat(paymentAmount),
        paymentMethod
      });
      setShowInvoiceModal(false);
      alert('Payment recorded successfully.');
      await fetchInvoices();
    } catch (err) {
      console.error(err);
      alert('Failed to process payment');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const filteredInvoices = invoices.filter(inv => 
    inv.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.patient.user.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.patient.user.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.patient.patientUid.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-lg font-sans text-xs">
      {/* Print styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #print-area, #print-area * {
            visibility: visible;
          }
          #print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            font-size: 12px;
            color: #000 !important;
            background: #fff !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="no-print">
        <h1 className="text-xl font-bold tracking-tight text-text-primary">Financial Ledger & Billing Desk</h1>
        <p className="text-xs text-text-secondary">Generate invoices, collect payments, and manage patient balances</p>
      </div>

      {/* Controls */}
      <div className="flex gap-md justify-between items-center no-print">
        <div className="relative max-w-sm flex-1">
          <Search className="w-4 h-4 absolute left-md top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search invoice by ID, patient name, MRN..."
            className="w-full pl-xl pr-md py-2xs text-xs border border-border rounded-md focus:outline-none focus:border-primary bg-surface"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-surface border border-border rounded-lg shadow-sm overflow-x-auto no-print">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-background text-text-secondary text-[10px] font-bold uppercase border-b border-border">
              <th className="py-xs px-md">Invoice No.</th>
              <th className="py-xs px-md">Patient Detail</th>
              <th className="py-xs px-md">Total Amount</th>
              <th className="py-xs px-md">Amount Paid</th>
              <th className="py-xs px-md">Balance</th>
              <th className="py-xs px-md">Billing Date</th>
              <th className="py-xs px-md">Status</th>
              <th className="py-xs px-md text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-xl text-center text-text-secondary">
                  No billing invoices registered.
                </td>
              </tr>
            ) : (
              filteredInvoices.map(inv => (
                <tr key={inv.id} className="hover:bg-background/25">
                  <td className="py-xs px-md font-bold text-primary font-mono">{inv.invoiceNumber}</td>
                  <td className="py-xs px-md">
                    <div className="font-bold text-text-primary">{inv.patient.user.firstName} {inv.patient.user.lastName}</div>
                    <div className="text-[10px] text-text-secondary font-mono">{inv.patient.patientUid}</div>
                  </td>
                  <td className="py-xs px-md font-semibold text-text-primary font-mono">${inv.totalAmount.toFixed(2)}</td>
                  <td className="py-xs px-md text-success font-semibold font-mono">${inv.amountPaid.toFixed(2)}</td>
                  <td className={`py-xs px-md font-semibold font-mono ${inv.balance > 0 ? 'text-error' : 'text-text-secondary'}`}>
                    ${inv.balance.toFixed(2)}
                  </td>
                  <td className="py-xs px-md text-text-secondary">
                    {new Date(inv.billingDate).toLocaleDateString()}
                  </td>
                  <td className="py-xs px-md">
                    <span className={`px-2xs py-[1px] rounded-full font-bold text-[8px] uppercase ${
                      inv.status === 'PAID' ? 'bg-success-light text-success' :
                      inv.status === 'PARTIALLY_PAID' ? 'bg-primary-light text-primary' : 'bg-error-light text-error'
                    }`}>
                      {inv.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-xs px-md text-right">
                    <button
                      onClick={() => handleOpenInvoice(inv)}
                      className="bg-primary hover:bg-primary-hover text-white px-2xs py-[3px] rounded font-bold"
                    >
                      Open Details
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* DETAILED INVOICE MODAL (Serves as Print layout too) */}
      {showInvoiceModal && selectedInvoice && (
        <div className="fixed inset-0 bg-text-primary/40 flex items-center justify-center p-md z-50 overflow-y-auto">
          <div className="bg-surface border border-border rounded-lg w-full max-w-2xl shadow-xl p-lg space-y-md">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center border-b border-border pb-xs no-print">
              <h3 className="text-sm font-bold text-text-primary uppercase tracking-wide">Hospital invoice details</h3>
              <div className="flex gap-xs">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-2xs bg-accent hover:bg-accent-hover text-white px-md py-[4px] rounded font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Slip</span>
                </button>
                <button onClick={() => setShowInvoiceModal(false)} className="text-text-secondary hover:text-text-primary">Close</button>
              </div>
            </div>

            {/* Print Slip wrapper */}
            <div id="print-area" className="p-md space-y-md font-mono text-[11px]">
              
              {/* Slip Header */}
              <div className="flex justify-between border-b border-border/80 pb-sm">
                <div>
                  <h2 className="text-sm font-bold text-text-primary tracking-tight">MedFlow Hospital ERP</h2>
                  <p className="text-[10px] text-text-secondary">742 Evergreen Terrace, Springfield</p>
                  <p className="text-[10px] text-text-secondary">Phone: 555-123-4567</p>
                </div>
                <div className="text-right">
                  <h3 className="text-sm font-bold text-primary">{selectedInvoice.invoiceNumber}</h3>
                  <p className="text-[10px] text-text-secondary">Date: {new Date(selectedInvoice.billingDate).toLocaleDateString()}</p>
                  <p className="text-[10px] text-text-secondary">Due Date: {new Date(selectedInvoice.dueDate).toLocaleDateString()}</p>
                </div>
              </div>

              {/* Patient details */}
              <div className="grid grid-cols-2 gap-md py-xs bg-background/50 p-xs border border-border rounded">
                <div>
                  <span className="font-bold text-[9px] text-text-secondary uppercase block">Patient Details</span>
                  <p className="font-bold text-text-primary">{selectedInvoice.patient.user.firstName} {selectedInvoice.patient.user.lastName}</p>
                  <p className="font-mono text-text-secondary">MRN: {selectedInvoice.patient.patientUid}</p>
                </div>
                <div className="text-right">
                  <span className="font-bold text-[9px] text-text-secondary uppercase block">Contact Info</span>
                  <p className="text-text-primary">{selectedInvoice.patient.user.email}</p>
                  <p className="text-text-primary">{selectedInvoice.patient.user.phone || 'N/A'}</p>
                </div>
              </div>

              {/* Line Items Table */}
              <table className="w-full text-left border-collapse mt-md">
                <thead>
                  <tr className="border-b border-border font-bold text-text-secondary">
                    <th className="py-xs">Description</th>
                    <th className="py-xs text-center w-12">Qty</th>
                    <th className="py-xs text-right w-24">Unit Price</th>
                    <th className="py-xs text-right w-24">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {JSON.parse(selectedInvoice.items).map((item: any, idx: number) => (
                    <tr key={idx}>
                      <td className="py-xs text-text-primary">{item.description}</td>
                      <td className="py-xs text-center text-text-secondary font-mono">{item.quantity}</td>
                      <td className="py-xs text-right text-text-secondary font-mono">${item.unitPrice.toFixed(2)}</td>
                      <td className="py-xs text-right text-text-primary font-mono">${item.total.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals Block */}
              <div className="border-t border-border pt-sm flex justify-end">
                <div className="w-64 space-y-2xs text-right font-mono">
                  <div className="flex justify-between text-text-secondary">
                    <span>Tax:</span>
                    <span>${selectedInvoice.tax.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-text-secondary">
                    <span>Discount:</span>
                    <span>-${selectedInvoice.discount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2xs font-bold text-text-primary text-xs">
                    <span>Total Invoice:</span>
                    <span>${selectedInvoice.totalAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-success font-semibold">
                    <span>Amount Settled:</span>
                    <span>-${selectedInvoice.amountPaid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between border-t border-border/60 pt-2xs font-bold text-error">
                    <span>Balance Due:</span>
                    <span>${selectedInvoice.balance.toFixed(2)}</span>
                  </div>
                </div>
              </div>

            </div>

            {/* Pay Ledger Form (Receptionist only, no-print) */}
            {selectedInvoice.balance > 0 && (
              <div className="border-t border-border pt-md no-print space-y-md">
                <h4 className="font-bold text-[10px] text-primary uppercase flex items-center gap-xs">
                  <CreditCard className="w-4 h-4" />
                  <span>Settle Bill Payment</span>
                </h4>
                <form onSubmit={handlePaymentSubmit} className="flex flex-wrap items-end gap-md">
                  <div className="flex-grow min-w-[150px]">
                    <label className="block font-bold mb-2xs">Payment Amount ($) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      max={selectedInvoice.balance}
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      className="w-full border border-border p-2xs rounded bg-background/50 text-right font-bold font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-2xs">Payment Method *</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="border border-border p-2xs rounded bg-background/50 font-bold"
                    >
                      <option value="CASH">Cash</option>
                      <option value="CARD">Debit/Credit Card</option>
                      <option value="INSURANCE">Insurance Claim</option>
                      <option value="UPI">Mobile Transfer/UPI</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={submitLoading}
                    className="flex items-center justify-center gap-2xs bg-success hover:bg-success/90 text-white font-bold py-xs px-md rounded transition-colors"
                  >
                    {submitLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Record Payment</span>
                  </button>
                </form>
              </div>
            )}

          </div>
        </div>
      )}

    </div>
  );
}

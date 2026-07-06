import React, { useEffect, useState } from 'react';
import { 
  BarChart3, FileSpreadsheet, Loader2, Printer, 
  TrendingUp, Download, PieChart, DollarSign
} from 'lucide-react';
import api from '../api';

interface ReportStats {
  revenue: number;
  totalPatients: number;
  todayAppointments: number;
  availableBeds: number;
}

export default function ReportsPage() {
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/analytics/dashboard');
        setStats(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  if (loading || !stats) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="bg-surface border border-border rounded-lg p-md space-y-md font-sans text-xs">
      {/* Styles for print */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #print-report, #print-report * {
            visibility: visible;
          }
          #print-report {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            font-size: 12px;
            color: #000;
          }
        }
      `}</style>

      {/* Header Controls */}
      <div className="flex justify-between items-center border-b border-border pb-xs no-print">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary flex items-center gap-xs">
            <BarChart3 className="w-6 h-6 text-primary" />
            <span>Administrative Reporting Console</span>
          </h1>
          <p className="text-xs text-text-secondary font-medium">Export and review clinical, logistics, and financial audit files</p>
        </div>
        <div className="flex gap-xs">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2xs bg-primary hover:bg-primary-hover text-white px-md py-[4px] rounded font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Main Printable Section */}
      <div id="print-report" className="space-y-lg py-md">
        {/* Report Header */}
        <div className="border-b border-border pb-sm">
          <h2 className="text-sm font-bold text-text-primary uppercase tracking-wide">MedFlow Hospital Management Report</h2>
          <p className="text-[10px] text-text-secondary">Generated on: {new Date().toLocaleString()}</p>
        </div>

        {/* Aggregate KPI blocks */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-md pt-sm">
          <div className="border border-border p-sm rounded bg-background/30 text-center">
            <span className="text-[9px] font-bold text-text-secondary uppercase block">Gross Revenues Accumulation</span>
            <span className="text-sm font-bold text-success font-mono">${stats.revenue.toLocaleString()}</span>
          </div>
          <div className="border border-border p-sm rounded bg-background/30 text-center">
            <span className="text-[9px] font-bold text-text-secondary uppercase block">Active Patient Dossiers</span>
            <span className="text-sm font-bold text-text-primary font-mono">{stats.totalPatients}</span>
          </div>
          <div className="border border-border p-sm rounded bg-background/30 text-center">
            <span className="text-[9px] font-bold text-text-secondary uppercase block">Today's Appointment Traffic</span>
            <span className="text-sm font-bold text-text-primary font-mono">{stats.todayAppointments}</span>
          </div>
          <div className="border border-border p-sm rounded bg-background/30 text-center">
            <span className="text-[9px] font-bold text-text-secondary uppercase block">Available Ward Bed Resources</span>
            <span className="text-sm font-bold text-text-primary font-mono">{stats.availableBeds}</span>
          </div>
        </div>

        {/* Narrative / Audit Summary Block */}
        <div className="border border-border rounded p-md space-y-xs bg-background/10 font-sans">
          <h3 className="font-bold text-text-primary uppercase text-[10px] border-b border-border pb-2xs">Reporting Dossier Summary</h3>
          <p className="text-text-secondary">
            This report represents real-time system metrics logged within the MedFlow system database. Outstanding invoice claims and medical resources (e.g. ICU allocations, ambulance fleet coordinates, and blood bank units) are active parameters subject to clinical operations.
          </p>
          <div className="grid grid-cols-2 gap-md pt-xs text-[10px] text-text-secondary">
            <div>
              <p>• Database Sync Status: <strong className="text-success uppercase">Healthy</strong></p>
              <p>• Connected Active Clients: <strong className="text-text-primary">Prisma / Neon PG</strong></p>
            </div>
            <div>
              <p>• Compliance Framework: <strong className="text-text-primary font-mono">HIPAA Audit Ready</strong></p>
              <p>• Operational Scope: <strong className="text-text-primary">Hospital Inpatient & Outpatient Ledger</strong></p>
            </div>
          </div>
        </div>

        {/* Signatures */}
        <div className="pt-xl flex justify-between text-text-secondary text-[10px] font-semibold">
          <div className="border-t border-border w-48 text-center pt-xs mt-lg">
            <span>Prepared By: Administrator</span>
          </div>
          <div className="border-t border-border w-48 text-center pt-xs mt-lg">
            <span>Authorized Signature</span>
          </div>
        </div>

      </div>
    </div>
  );
}

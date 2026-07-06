import React, { useEffect, useState } from 'react';
import { 
  Users, Calendar, Bed, Activity, 
  DollarSign, AlertTriangle, FileSpreadsheet, HeartHandshake
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, 
  CartesianGrid, Tooltip, BarChart, Bar, Legend, 
  PieChart, Pie, Cell 
} from 'recharts';
import api from '../api';

interface DashboardStats {
  totalPatients: number;
  todayAppointments: number;
  availableBeds: number;
  icuOccupancy: string;
  revenue: number;
  pendingBills: number;
  pendingLabTests: number;
  medicineAlerts: number;
}

interface ChartData {
  revenueChart: { name: string; value: number }[];
  patientGrowth: { name: string; value: number }[];
  bedOccupancy: { name: string; occupied: number; available: number; percentage: number }[];
  departmentPerformance: { name: string; appointments: number }[];
  appointmentStats: { name: string; value: number }[];
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [charts, setCharts] = useState<ChartData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [statsRes, chartsRes] = await Promise.all([
          api.get('/analytics/dashboard'),
          api.get('/analytics/charts')
        ]);
        setStats(statsRes.data);
        setCharts(chartsRes.data);
      } catch (err) {
        console.error('Failed to load dashboard metrics', err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading || !stats || !charts) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Color Palette Constants
  const COLORS = ['#2563EB', '#0F766E', '#16A34A', '#D97706', '#DC2626'];

  const metricCards = [
    { name: 'Total Patients', value: stats.totalPatients, icon: Users, desc: 'Registered patients', color: 'text-primary bg-primary/10' },
    { name: "Today's Appointments", value: stats.todayAppointments, icon: Calendar, desc: 'Scheduled consultations', color: 'text-accent bg-accent/10' },
    { name: 'Available Beds', value: stats.availableBeds, icon: Bed, desc: 'Ward accommodations', color: 'text-success bg-success/10' },
    { name: 'ICU Occupancy', value: stats.icuOccupancy, icon: Activity, desc: 'Occupied vs Total', color: 'text-error bg-error/10' },
    { name: 'Total Revenue', value: `$${stats.revenue.toLocaleString()}`, icon: DollarSign, desc: 'Settled hospital charges', color: 'text-success bg-success/10' },
    { name: 'Pending Bills', value: stats.pendingBills, icon: AlertTriangle, desc: 'Unpaid billing invoices', color: 'text-warning bg-warning/10' },
    { name: 'Lab Reports', value: stats.pendingLabTests, icon: FileSpreadsheet, desc: 'Tests awaiting completion', color: 'text-accent bg-accent/10' },
    { name: 'Medicine stock alerts', value: stats.medicineAlerts, icon: AlertTriangle, desc: 'Items below minimum stock', color: 'text-error bg-error/10' },
  ];

  return (
    <div className="space-y-lg font-sans">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-text-primary">Clinical Command Center</h1>
        <p className="text-xs text-text-secondary">Real-time hospital operations overview metrics</p>
      </div>

      {/* Widget Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-md">
        {metricCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className="bg-surface border border-border rounded-lg p-md flex items-center justify-between shadow-sm">
              <div className="space-y-2xs">
                <span className="text-xs font-semibold text-text-secondary">{card.name}</span>
                <h3 className="text-lg font-bold text-text-primary">{card.value}</h3>
                <p className="text-[10px] text-text-secondary font-medium">{card.desc}</p>
              </div>
              <div className={`p-sm rounded-lg ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
        {/* 1. Monthly Revenue Area Chart */}
        <div className="bg-surface border border-border rounded-lg p-md lg:col-span-2 space-y-md">
          <div>
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Monthly Revenue Trend</h3>
            <p className="text-[10px] text-text-secondary">Gross hospital income aggregates over the last 6 months</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.revenueChart}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(value) => [`$${value}`, 'Revenue']} contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                <Area type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Bed Occupancy Percentage Chart */}
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Bed Occupancy</h3>
            <p className="text-[10px] text-text-secondary">Bed capacity breakdown across divisions</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.bedOccupancy} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis type="number" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} width={80} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
                <Bar dataKey="occupied" stackId="a" fill="#2563EB" name="Occupied" barSize={12} />
                <Bar dataKey="available" stackId="a" fill="#E2E8F0" name="Available" barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Patient Growth Trend */}
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Patient growth trajectory</h3>
            <p className="text-[10px] text-text-secondary">Cumulative increase in registered hospital database</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.patientGrowth}>
                <defs>
                  <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                <Area type="monotone" dataKey="value" stroke="#0F766E" strokeWidth={2} fillOpacity={1} fill="url(#colorGrowth)" name="Patients" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Department Performance (Specialty consultations counts) */}
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Department Performance</h3>
            <p className="text-[10px] text-text-secondary">Consultation loads per clinical specialty</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.departmentPerformance}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                <Bar dataKey="appointments" fill="#0F766E" radius={[4, 4, 0, 0]} barSize={16} name="Appointments" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Appointment Statistics (Status breakdown pie) */}
        <div className="bg-surface border border-border rounded-lg p-md space-y-md">
          <div>
            <h3 className="text-sm font-bold text-text-primary uppercase tracking-wider">Appointment statistics</h3>
            <p className="text-[10px] text-text-secondary">Consultations status summary distribution</p>
          </div>
          <div className="h-64 flex flex-col justify-center items-center">
            <div className="w-full h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.appointmentStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {charts.appointmentStats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            {/* Pie Legend */}
            <div className="flex flex-wrap justify-center gap-xs mt-xs text-[10px] font-medium text-text-secondary">
              {charts.appointmentStats.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2xs">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                  <span className="capitalize">{item.name.toLowerCase()}: {item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

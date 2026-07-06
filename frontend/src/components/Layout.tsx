import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  LayoutDashboard, Users, Calendar, Stethoscope, 
  Activity, ClipboardList, FlaskConical, Pill, 
  CreditCard, Bed, Database, Heart, 
  Truck, BarChart3, Settings, ShieldAlert, 
  LogOut, Menu, X, Bell, Shield
} from 'lucide-react';
import { socketService } from '../socket';

interface LayoutProps {
  children: React.ReactNode;
}

interface AlertNotification {
  id: string;
  type: 'stock' | 'appointment' | 'ambulance' | 'lab';
  message: string;
  timestamp: Date;
}

export default function Layout({ children }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifications, setNotifications] = useState<AlertNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const userString = localStorage.getItem('medflow_user');
  const user = userString ? JSON.parse(userString) : null;

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    // Connect to Socket.io and join staff alerts room
    const socket = socketService.connect();
    if (socket && user.role !== 'PATIENT') {
      socket.emit('join-staff-room');

      socket.on('stock-alert', (data: any) => {
        addNotification('stock', `LOW STOCK ALERT: ${data.name} is down to ${data.quantity} units!`);
      });

      socket.on('new-appointment', (data: any) => {
        addNotification('appointment', `New Appointment booked for ${data.patientName} with Dr. ${data.doctorName}`);
      });

      socket.on('new-blood-request', (data: any) => {
        addNotification('lab', `BLOOD REQUEST: ${data.unitsRequested} units of ${data.bloodGroup.replace('_', ' ')} requested.`);
      });

      socket.on('ambulance-dispatch', (data: any) => {
        addNotification('ambulance', `AMBULANCE DISPATCHED: Vehicle ${data.vehicleNumber} sent to ${data.pickupLocation}`);
      });
    }

    return () => {
      socketService.disconnect();
    };
  }, [user, navigate]);

  const addNotification = (type: AlertNotification['type'], message: string) => {
    setNotifications(prev => [
      {
        id: Math.random().toString(),
        type,
        message,
        timestamp: new Date()
      },
      ...prev
    ]);
  };

  const handleLogout = () => {
    localStorage.removeItem('medflow_token');
    localStorage.removeItem('medflow_user');
    navigate('/login');
  };

  if (!user) return null;

  // Define sidebar navigation items based on roles
  const allNavItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ['ADMIN', 'PATIENT'] },
    { name: 'Patient Management', path: '/patients', icon: Users, roles: ['ADMIN', 'RECEPTIONIST', 'NURSE'] },
    { name: 'Appointment Management', path: '/appointments', icon: Calendar, roles: ['ADMIN', 'RECEPTIONIST'] },
    { name: 'Doctor Portal', path: '/doctor', icon: Stethoscope, roles: ['ADMIN', 'DOCTOR'] },
    { name: 'Nurse Portal', path: '/nurse', icon: Activity, roles: ['ADMIN', 'NURSE'] },
    { name: 'Reception Intake', path: '/reception', icon: ClipboardList, roles: ['ADMIN', 'RECEPTIONIST'] },
    { name: 'Laboratory Desk', path: '/lab', icon: FlaskConical, roles: ['ADMIN', 'LAB_TECH'] },
    { name: 'Pharmacy Console', path: '/pharmacy', icon: Pill, roles: ['ADMIN', 'PHARMACIST'] },
    { name: 'Billing Ledger', path: '/billing', icon: CreditCard, roles: ['ADMIN', 'RECEPTIONIST'] },
    { name: 'Bed Management', path: '/beds', icon: Bed, roles: ['ADMIN', 'NURSE', 'RECEPTIONIST'] },
    { name: 'Inventory Management', path: '/inventory', icon: Database, roles: ['ADMIN', 'PHARMACIST', 'NURSE'] },
    { name: 'Blood Bank Hub', path: '/bloodbank', icon: Heart, roles: ['ADMIN', 'LAB_TECH', 'NURSE'] },
    { name: 'Ambulance Hub', path: '/ambulances', icon: Truck, roles: ['ADMIN', 'RECEPTIONIST', 'NURSE'] },
    { name: 'Analytics Reports', path: '/reports', icon: BarChart3, roles: ['ADMIN'] },
    { name: 'System Settings', path: '/settings', icon: Settings, roles: ['ADMIN'] },
    { name: 'Audit Logs', path: '/audit-logs', icon: ShieldAlert, roles: ['ADMIN'] },
    { name: 'Patient Portal', path: '/patient-portal', icon: Users, roles: ['PATIENT'] },
  ];

  const filteredNavItems = allNavItems.filter(item => item.roles.includes(user.role));

  return (
    <div className="flex h-screen bg-background overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className={`bg-surface border-r border-border transition-all duration-200 flex flex-col ${sidebarOpen ? 'w-64' : 'w-0 md:w-16'} z-30`}>
        {/* Sidebar Header */}
        <div className="h-16 flex items-center justify-between px-md border-b border-border">
          <div className="flex items-center gap-xs overflow-hidden">
            <div className="bg-primary text-white p-2xs rounded-md">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <span className={`font-semibold text-lg text-text-primary tracking-tight ${!sidebarOpen && 'hidden md:inline'}`}>MedFlow</span>
          </div>
          <button className="md:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5 text-text-secondary" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 py-md overflow-y-auto px-xs space-y-1">
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-md px-md py-xs rounded-md text-sm font-medium transition-colors ${
                  isActive 
                    ? 'bg-primary-light text-primary font-semibold' 
                    : 'text-text-secondary hover:bg-background hover:text-text-primary'
                }`}
              >
                <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-primary' : 'text-text-secondary'}`} />
                <span className={`${!sidebarOpen && 'hidden'}`}>{item.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-md border-t border-border bg-background/50">
          <div className={`flex items-center gap-md ${sidebarOpen ? 'justify-between' : 'justify-center'}`}>
            {sidebarOpen && (
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-text-primary truncate">{user.firstName} {user.lastName}</p>
                <p className="text-[10px] text-text-secondary font-medium tracking-wider uppercase mt-2xs">{user.role}</p>
              </div>
            )}
            <button 
              onClick={handleLogout}
              className="text-text-secondary hover:text-error p-2xs rounded-md hover:bg-error-light/50 transition-colors"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="h-16 bg-surface border-b border-border flex items-center justify-between px-lg z-20">
          <div className="flex items-center gap-md">
            <button 
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-text-secondary hover:text-text-primary p-2xs rounded-md hover:bg-background transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            
            {/* Breadcrumb / Title */}
            <div className="hidden sm:flex items-center gap-2xs text-xs font-medium text-text-secondary">
              <span>Enterprise Console</span>
              <span>/</span>
              <span className="text-text-primary font-semibold capitalize">
                {location.pathname === '/' ? 'Dashboard' : location.pathname.substring(1).replace('-', ' ')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-md relative">
            {/* Real-time Alerts Notification Bell */}
            {user.role !== 'PATIENT' && (
              <div>
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative p-2xs rounded-md text-text-secondary hover:text-text-primary hover:bg-background transition-colors"
                >
                  <Bell className="w-5 h-5" />
                  {notifications.length > 0 && (
                    <span className="absolute top-0 right-0 w-2 h-2 bg-error rounded-full ring-2 ring-surface"></span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {showNotifications && (
                  <div className="absolute right-0 mt-xs w-80 bg-surface border border-border rounded-lg shadow-lg py-xs max-h-96 overflow-y-auto z-50">
                    <div className="px-md py-xs border-b border-border flex items-center justify-between">
                      <span className="text-xs font-bold text-text-primary">System Real-time Alerts</span>
                      <button 
                        onClick={() => setNotifications([])}
                        className="text-[10px] text-text-secondary hover:text-primary font-semibold"
                      >
                        Clear All
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="px-md py-lg text-center text-xs text-text-secondary">
                        No active alerts. Everything normal.
                      </div>
                    ) : (
                      notifications.map(notif => (
                        <div key={notif.id} className="px-md py-sm border-b border-background hover:bg-background/50 flex gap-xs text-xs">
                          <div className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                            notif.type === 'stock' ? 'bg-error' :
                            notif.type === 'appointment' ? 'bg-primary' :
                            notif.type === 'lab' ? 'bg-accent' : 'bg-warning'
                          }`}></div>
                          <div>
                            <p className="text-text-primary font-medium">{notif.message}</p>
                            <p className="text-[10px] text-text-secondary mt-2xs">
                              {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Profile Detail Badge */}
            <div className="flex items-center gap-sm pl-md border-l border-border">
              <div className="bg-primary/10 text-primary w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs uppercase">
                {user.firstName[0]}{user.lastName[0]}
              </div>
              <div className="hidden lg:block text-left">
                <p className="text-xs font-bold text-text-primary">{user.firstName} {user.lastName}</p>
                <p className="text-[10px] text-text-secondary font-medium tracking-wider uppercase">{user.role}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Pages Content View */}
        <main className="flex-1 overflow-y-auto p-lg bg-background">
          <div className="max-w-7xl mx-auto space-y-lg">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

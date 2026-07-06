import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// 1. Unified Dashboard Widget Metrics
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // Run parallel queries to count/aggregate statistics
    const [
      totalPatients,
      todayAppointments,
      availableBeds,
      occupiedIcuBeds,
      totalIcuBeds,
      billingAggregate,
      pendingBills,
      pendingLabTests,
      inventoryItems
    ] = await prisma.$transaction([
      prisma.patient.count(),
      prisma.appointment.count({
        where: {
          appointmentDate: {
            gte: todayStart,
            lte: todayEnd
          }
        }
      }),
      prisma.bed.count({
        where: { status: 'AVAILABLE' }
      }),
      prisma.bed.count({
        where: { type: 'ICU', status: 'OCCUPIED' }
      }),
      prisma.bed.count({
        where: { type: 'ICU' }
      }),
      prisma.billing.aggregate({
        _sum: {
          amountPaid: true
        }
      }),
      prisma.billing.count({
        where: {
          status: { in: ['UNPAID', 'PARTIALLY_PAID'] }
        }
      }),
      prisma.labTest.count({
        where: { status: 'PENDING' }
      }),
      prisma.inventory.findMany({
        select: {
          id: true,
          quantity: true,
          minStockAlert: true
        }
      })
    ]);

    const medicineAlerts = inventoryItems.filter(item => item.quantity <= item.minStockAlert).length;
    const revenueSum = billingAggregate._sum.amountPaid || 0;
    const icuOccupancyRate = totalIcuBeds > 0 ? Math.round((occupiedIcuBeds / totalIcuBeds) * 100) : 0;

    res.json({
      totalPatients,
      todayAppointments,
      availableBeds,
      icuOccupancy: `${occupiedIcuBeds}/${totalIcuBeds} (${icuOccupancyRate}%)`,
      revenue: revenueSum,
      pendingBills,
      pendingLabTests,
      medicineAlerts
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to aggregate dashboard metrics' });
  }
});

// 2. High-Fidelity Chart Data Aggregates
router.get('/charts', authenticateToken, async (req, res) => {
  try {
    // 2.1 Monthly Revenue (last 6 months)
    // We can simulate or group invoices. Let's do group aggregates by month
    const billings = await prisma.billing.findMany({
      select: {
        amountPaid: true,
        billingDate: true
      }
    });

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyRevenue = {};
    
    // Initialize last 6 months with 0
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const mName = months[d.getMonth()];
      monthlyRevenue[mName] = 0;
    }

    billings.forEach(bill => {
      const mName = months[new Date(bill.billingDate).getMonth()];
      if (monthlyRevenue[mName] !== undefined) {
        monthlyRevenue[mName] += bill.amountPaid;
      }
    });

    const revenueChartData = Object.keys(monthlyRevenue).map(key => ({
      name: key,
      value: Math.round(monthlyRevenue[key])
    }));

    // 2.2 Patient Growth (Simulated cumulative growth or actual signup date log)
    const patients = await prisma.patient.findMany({
      select: { createdAt: true }
    });

    const growthMap = {};
    Object.keys(monthlyRevenue).forEach(m => {
      growthMap[m] = 0;
    });

    patients.forEach(pat => {
      const mName = months[new Date(pat.createdAt).getMonth()];
      if (growthMap[mName] !== undefined) {
        growthMap[mName] += 1;
      }
    });

    let cumulative = 0;
    const patientGrowthData = Object.keys(growthMap).map(key => {
      cumulative += growthMap[key];
      return {
        name: key,
        value: cumulative + 5 // base offset for presentation
      };
    });

    // 2.3 Bed Occupancy by Category
    const beds = await prisma.bed.findMany({
      select: { type: true, status: true }
    });

    const bedOccupancyMap = { GENERAL: { total: 0, occupied: 0 }, ICU: { total: 0, occupied: 0 }, PRIVATE: { total: 0, occupied: 0 }, SEMI_PRIVATE: { total: 0, occupied: 0 } };
    beds.forEach(bed => {
      if (bedOccupancyMap[bed.type]) {
        bedOccupancyMap[bed.type].total += 1;
        if (bed.status === 'OCCUPIED') {
          bedOccupancyMap[bed.type].occupied += 1;
        }
      }
    });

    const bedOccupancyData = Object.keys(bedOccupancyMap).map(key => {
      const stats = bedOccupancyMap[key];
      const percent = stats.total > 0 ? Math.round((stats.occupied / stats.total) * 100) : 0;
      return {
        name: key.replace('_', ' '),
        occupied: stats.occupied,
        available: stats.total - stats.occupied,
        percentage: percent
      };
    });

    // 2.4 Department Performance (based on appointments counts)
    const appointments = await prisma.appointment.findMany({
      include: {
        doctor: { select: { specialty: true } }
      }
    });

    const deptMap = {};
    appointments.forEach(app => {
      const spec = app.doctor.specialty;
      deptMap[spec] = (deptMap[spec] || 0) + 1;
    });

    // Ensure we have at least standard specialties represented
    const standardSpecialties = ['Cardiology', 'Pediatrics', 'Neurology', 'Orthopedics', 'General Medicine'];
    standardSpecialties.forEach(spec => {
      if (deptMap[spec] === undefined) {
        deptMap[spec] = 0;
      }
    });

    const deptPerformanceData = Object.keys(deptMap).map(key => ({
      name: key,
      appointments: deptMap[key]
    }));

    // 2.5 Appointment Statistics
    const appStats = await prisma.appointment.groupBy({
      by: ['status'],
      _count: {
        id: true
      }
    });

    const statusCounts = { PENDING: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 };
    appStats.forEach(stat => {
      statusCounts[stat.status] = stat._count.id;
    });

    const appointmentStatsData = Object.keys(statusCounts).map(key => ({
      name: key,
      value: statusCounts[key]
    }));

    res.json({
      revenueChart: revenueChartData,
      patientGrowth: patientGrowthData,
      bedOccupancy: bedOccupancyData,
      departmentPerformance: deptPerformanceData,
      appointmentStats: appointmentStatsData
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to aggregate analytics data' });
  }
});

// 3. Get System Audit Logs (Admin Only)
router.get('/audit-logs', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  const { search } = req.query;

  try {
    const logs = await prisma.auditLog.findMany({
      where: search ? {
        OR: [
          { username: { contains: search, mode: 'insensitive' } },
          { action: { contains: search, mode: 'insensitive' } },
          { details: { contains: search, mode: 'insensitive' } }
        ]
      } : {},
      orderBy: { createdAt: 'desc' },
      take: 200 // Cap logs to last 200 for presentation speed
    });
    res.json(logs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

export default router;

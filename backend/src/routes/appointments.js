import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// 1. Create Appointment (Receptionist or Patient Self-Booking)
router.post('/', authenticateToken, async (req, res) => {
  const { patientId, doctorId, appointmentDate, symptoms } = req.body;

  try {
    // If the requester is a patient, they can only book for themselves
    let finalPatientId = patientId;
    if (req.user.role === 'PATIENT') {
      const patientRecord = await prisma.patient.findUnique({
        where: { userId: req.user.id }
      });
      if (!patientRecord) {
        return res.status(400).json({ error: 'Patient profile not found for logged in user' });
      }
      finalPatientId = patientRecord.id;
    }

    const appointment = await prisma.appointment.create({
      data: {
        patientId: finalPatientId,
        doctorId,
        appointmentDate: new Date(appointmentDate),
        status: req.user.role === 'PATIENT' ? 'PENDING' : 'CONFIRMED', // Patients auto-request (Pending), Receptionist/Admin confirms immediately
        symptoms
      },
      include: {
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        },
        doctor: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        }
      }
    });

    // Notify clients about a new appointment via Socket.io
    const io = req.app.get('socketio');
    if (io) {
      io.emit('new-appointment', {
        id: appointment.id,
        date: appointment.appointmentDate,
        doctorName: `${appointment.doctor.user.firstName} ${appointment.doctor.user.lastName}`,
        patientName: `${appointment.patient.user.firstName} ${appointment.patient.user.lastName}`
      });
    }

    await logAudit(req.user.id, req.user.username || req.user.email, 'CREATE_APPOINTMENT', `Scheduled appointment on ${appointmentDate}`, 'Appointment', appointment.id, req.ip);

    res.status(201).json(appointment);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
});

// 2. Fetch Doctors List (for scheduling selection)
router.get('/doctors', authenticateToken, async (req, res) => {
  try {
    const doctors = await prisma.doctor.findMany({
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true
          }
        }
      }
    });
    res.json(doctors);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch doctors list' });
  }
});

// 3. List Appointments (Search, Filter by date, status, doctor, patient)
router.get('/', authenticateToken, async (req, res) => {
  const { date, status, doctorId, patientId } = req.query;

  try {
    const whereClause = {};

    // Role constraints
    if (req.user.role === 'PATIENT') {
      const patient = await prisma.patient.findUnique({ where: { userId: req.user.id } });
      if (patient) whereClause.patientId = patient.id;
    } else if (req.user.role === 'DOCTOR') {
      const doctor = await prisma.doctor.findUnique({ where: { userId: req.user.id } });
      if (doctor) whereClause.doctorId = doctor.id;
    }

    // Overriding filters if admin/receptionist
    if (['ADMIN', 'RECEPTIONIST', 'NURSE'].includes(req.user.role)) {
      if (doctorId) whereClause.doctorId = doctorId;
      if (patientId) whereClause.patientId = patientId;
    }

    if (status) {
      whereClause.status = status;
    }

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      whereClause.appointmentDate = {
        gte: startOfDay,
        lte: endOfDay
      };
    }

    const appointments = await prisma.appointment.findMany({
      where: whereClause,
      include: {
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true, phone: true } }
          }
        },
        doctor: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        }
      },
      orderBy: { appointmentDate: 'asc' }
    });

    res.json(appointments);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

// 4. Update Appointment Status (CONFIRMED, COMPLETED, CANCELLED)
router.put('/:id/status', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  try {
    const updated = await prisma.appointment.update({
      where: { id },
      data: { status },
      include: {
        patient: { include: { user: { select: { firstName: true, lastName: true } } } },
        doctor: { include: { user: { select: { firstName: true, lastName: true } } } }
      }
    });

    // Notify via Socket
    const io = req.app.get('socketio');
    if (io) {
      io.emit('appointment-status-change', { id, status });
    }

    await logAudit(req.user.id, req.user.username || req.user.email, 'UPDATE_APPOINTMENT_STATUS', `Set status to ${status}`, 'Appointment', id, req.ip);

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

// 5. Record Vitals (Nurses or Doctors)
router.put('/:id/vitals', authenticateToken, authorizeRoles('ADMIN', 'NURSE', 'DOCTOR'), async (req, res) => {
  const { id } = req.params;
  const { vitals } = req.body; // e.g. "BP: 120/80 mmHg, HR: 72 bpm, Temp: 98.6 F"

  try {
    const updated = await prisma.appointment.update({
      where: { id },
      data: { vitals }
    });

    await logAudit(req.user.id, req.user.username, 'RECORD_VITALS', `Recorded patient vitals: ${vitals}`, 'Appointment', id, req.ip);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to record vitals' });
  }
});

// 6. Clinical Consult Details (Doctor Portal)
router.put('/:id/clinical', authenticateToken, authorizeRoles('ADMIN', 'DOCTOR'), async (req, res) => {
  const { id } = req.params;
  const { diagnosis, treatmentPlan } = req.body;

  try {
    const updated = await prisma.appointment.update({
      where: { id },
      data: {
        diagnosis,
        treatmentPlan,
        status: 'COMPLETED' // Completing the appointment clinical session
      }
    });

    await logAudit(req.user.id, req.user.username, 'COMPLETE_CONSULTATION', `Consult completed with diagnosis: ${diagnosis}`, 'Appointment', id, req.ip);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save clinical notes' });
  }
});

export default router;

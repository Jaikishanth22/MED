import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// 1. Get All Beds (Ward Map / List)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const beds = await prisma.bed.findMany({
      orderBy: { bedNumber: 'asc' }
    });
    res.json(beds);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch bed grid' });
  }
});

// 2. Get Active Admissions
router.get('/admissions', authenticateToken, async (req, res) => {
  try {
    const admissions = await prisma.admission.findMany({
      where: { status: 'ACTIVE' },
      include: {
        bed: true,
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        }
      },
      orderBy: { admittedAt: 'desc' }
    });
    res.json(admissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch active admissions' });
  }
});

// 3. Admit Patient to Bed (Nurse / Receptionist / Admin)
router.post('/admit', authenticateToken, authorizeRoles('ADMIN', 'NURSE', 'RECEPTIONIST'), async (req, res) => {
  const { patientId, bedId, reasonForAdmission } = req.body;

  try {
    // Check if bed is available
    const bed = await prisma.bed.findUnique({ where: { id: bedId } });
    if (!bed) {
      return res.status(404).json({ error: 'Bed not found' });
    }
    if (bed.status !== 'AVAILABLE') {
      return res.status(400).json({ error: 'Bed is currently occupied or undergoing maintenance' });
    }

    // Check if patient is already admitted somewhere
    const existingAdmission = await prisma.admission.findFirst({
      where: { patientId, status: 'ACTIVE' }
    });
    if (existingAdmission) {
      return res.status(400).json({ error: 'Patient is already admitted to another bed' });
    }

    // Transaction to admit patient and update bed status
    const [admission] = await prisma.$transaction([
      prisma.admission.create({
        data: {
          patientId,
          bedId,
          reasonForAdmission,
          status: 'ACTIVE'
        },
        include: {
          bed: true,
          patient: { include: { user: { select: { firstName: true, lastName: true } } } }
        }
      }),
      prisma.bed.update({
        where: { id: bedId },
        data: { status: 'OCCUPIED' }
      })
    ]);

    // Send real-time updates via Socket.IO
    const io = req.app.get('socketio');
    if (io) {
      io.emit('bed-status-change', { bedId, status: 'OCCUPIED' });
      io.emit('new-admission', {
        id: admission.id,
        bedNumber: admission.bed.bedNumber,
        patientName: `${admission.patient.user.firstName} ${admission.patient.user.lastName}`
      });
    }

    await logAudit(req.user.id, req.user.username, 'ADMIT_PATIENT', `Admitted patient to bed ${bed.bedNumber}`, 'Admission', admission.id, req.ip);

    res.status(201).json(admission);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Admission process failed' });
  }
});

// 4. Update Nursing Notes (Nurse Portal)
router.put('/admissions/:id/notes', authenticateToken, authorizeRoles('ADMIN', 'NURSE'), async (req, res) => {
  const { id } = req.params;
  const { nursingNotes } = req.body;

  try {
    const updated = await prisma.admission.update({
      where: { id },
      data: { nursingNotes }
    });

    await logAudit(req.user.id, req.user.username, 'UPDATE_NURSING_NOTES', `Updated nursing comments`, 'Admission', id, req.ip);
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update nursing notes' });
  }
});

// 5. Discharge Patient (Nurse / Receptionist / Admin)
router.post('/discharge/:admissionId', authenticateToken, authorizeRoles('ADMIN', 'NURSE', 'RECEPTIONIST'), async (req, res) => {
  const { admissionId } = req.params;

  try {
    const admission = await prisma.admission.findUnique({
      where: { id: admissionId },
      include: { bed: true }
    });

    if (!admission) {
      return res.status(404).json({ error: 'Admission record not found' });
    }
    if (admission.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Patient is already discharged' });
    }

    // Transaction to update admission as discharged and make bed available
    await prisma.$transaction([
      prisma.admission.update({
        where: { id: admissionId },
        data: {
          status: 'DISCHARGED',
          dischargedAt: new Date()
        }
      }),
      prisma.bed.update({
        where: { id: admission.bedId },
        data: { status: 'AVAILABLE' }
      })
    ]);

    // Send real-time updates via Socket.IO
    const io = req.app.get('socketio');
    if (io) {
      io.emit('bed-status-change', { bedId: admission.bedId, status: 'AVAILABLE' });
    }

    await logAudit(req.user.id, req.user.username, 'DISCHARGE_PATIENT', `Discharged patient from bed ${admission.bed.bedNumber}`, 'Admission', admissionId, req.ip);

    res.json({ message: 'Patient discharged successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to process discharge' });
  }
});

export default router;

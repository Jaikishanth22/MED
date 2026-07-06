import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// 1. Order a Lab Test (Doctor or Admin)
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'DOCTOR'), async (req, res) => {
  const { patientId, testName, category, sampleType } = req.body;

  try {
    const doctorRecord = await prisma.doctor.findUnique({
      where: { userId: req.user.id }
    });

    if (!doctorRecord && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only doctors can order laboratory tests' });
    }

    // Default doctor ID if admin is ordering for demo
    const doctorId = doctorRecord ? doctorRecord.id : (await prisma.doctor.findFirst())?.id;

    if (!doctorId) {
      return res.status(400).json({ error: 'No active doctor profile found to associate with test request' });
    }

    const test = await prisma.labTest.create({
      data: {
        patientId,
        doctorId,
        testName,
        category,
        sampleType,
        status: 'PENDING'
      },
      include: {
        patient: { include: { user: { select: { firstName: true, lastName: true } } } }
      }
    });

    // Notify Lab Techs via Socket.IO
    const io = req.app.get('socketio');
    if (io) {
      io.emit('new-lab-test', {
        id: test.id,
        testName: test.testName,
        patientName: `${test.patient.user.firstName} ${test.patient.user.lastName}`
      });
    }

    await logAudit(req.user.id, req.user.username, 'ORDER_LAB_TEST', `Ordered test ${testName} for patient`, 'LabTest', test.id, req.ip);

    res.status(201).json(test);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to order lab test' });
  }
});

// 2. Fetch Lab Tests List
router.get('/', authenticateToken, async (req, res) => {
  const { status, patientId } = req.query;

  try {
    const whereClause = {};

    if (req.user.role === 'PATIENT') {
      const patient = await prisma.patient.findUnique({ where: { userId: req.user.id } });
      if (patient) whereClause.patientId = patient.id;
    } else {
      if (patientId) whereClause.patientId = patientId;
    }

    if (status) {
      whereClause.status = status;
    }

    const tests = await prisma.labTest.findMany({
      where: whereClause,
      include: {
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true, patientUid: true } }
          }
        },
        doctor: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        }
      },
      orderBy: { requestedAt: 'desc' }
    });

    res.json(tests);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch laboratory tests' });
  }
});

// 3. Update Lab Test Results (Lab Tech or Admin)
router.put('/:id/results', authenticateToken, authorizeRoles('ADMIN', 'LAB_TECH'), async (req, res) => {
  const { id } = req.params;
  const { resultDetails } = req.body; // text or stringified JSON of test parameters

  try {
    const updated = await prisma.labTest.update({
      where: { id },
      data: {
        resultDetails,
        status: 'COMPLETED',
        completedAt: new Date(),
        technicianId: req.user.id
      },
      include: {
        patient: { include: { user: { select: { firstName: true, lastName: true } } } }
      }
    });

    // Notify Doctor via Socket
    const io = req.app.get('socketio');
    if (io) {
      io.emit('lab-test-completed', {
        id,
        testName: updated.testName,
        patientName: `${updated.patient.user.firstName} ${updated.patient.user.lastName}`
      });
    }

    await logAudit(req.user.id, req.user.username, 'RECORD_LAB_RESULTS', `Recorded results for test ${updated.testName}`, 'LabTest', id, req.ip);

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to record test results' });
  }
});

export default router;

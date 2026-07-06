import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// 1. Write Prescription (Doctor Only)
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'DOCTOR'), async (req, res) => {
  const { patientId, appointmentId, notes, items } = req.body; 
  // items is array of: { medicineId, dosage, frequency, duration, quantity }

  try {
    const doctorRecord = await prisma.doctor.findUnique({
      where: { userId: req.user.id }
    });

    if (!doctorRecord && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only doctors can write prescriptions' });
    }

    const doctorId = doctorRecord ? doctorRecord.id : (await prisma.doctor.findFirst())?.id;
    if (!doctorId) {
      return res.status(400).json({ error: 'No active doctor profile found' });
    }

    const prescription = await prisma.prescription.create({
      data: {
        patientId,
        doctorId,
        appointmentId: appointmentId || null,
        notes,
        status: 'PENDING',
        items: {
          create: items.map(item => ({
            medicineId: item.medicineId,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            quantity: parseInt(item.quantity)
          }))
        }
      },
      include: {
        items: { include: { medicine: true } }
      }
    });

    await logAudit(req.user.id, req.user.username, 'CREATE_PRESCRIPTION', `Prescription written for patient`, 'Prescription', prescription.id, req.ip);
    res.status(201).json(prescription);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create prescription' });
  }
});

// 2. Fetch Prescriptions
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

    const prescriptions = await prisma.prescription.findMany({
      where: whereClause,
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
        },
        items: {
          include: {
            medicine: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(prescriptions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch prescriptions' });
  }
});

// 3. Dispense Prescription (Pharmacist Only)
router.post('/:id/dispense', authenticateToken, authorizeRoles('ADMIN', 'PHARMACIST'), async (req, res) => {
  const { id } = req.params;

  try {
    const prescription = await prisma.prescription.findUnique({
      where: { id },
      include: {
        items: { include: { medicine: true } }
      }
    });

    if (!prescription) {
      return res.status(404).json({ error: 'Prescription not found' });
    }

    if (prescription.status === 'DISPENSED') {
      return res.status(400).json({ error: 'Prescription has already been dispensed' });
    }

    // Check inventory stock availability
    for (const item of prescription.items) {
      if (item.medicine.quantity < item.quantity) {
        return res.status(400).json({
          error: `Insufficient stock for ${item.medicine.name}. Available: ${item.medicine.quantity}, Required: ${item.quantity}`
        });
      }
    }

    const io = req.app.get('socketio');

    // Process dispensing (Decrement inventory, update prescription status) in a transaction
    await prisma.$transaction(async (tx) => {
      // 1. Update prescription status
      await tx.prescription.update({
        where: { id },
        data: { status: 'DISPENSED' }
      });

      // 2. Decrement inventory for each item
      for (const item of prescription.items) {
        const updatedInventory = await tx.inventory.update({
          where: { id: item.medicineId },
          data: {
            quantity: {
              decrement: item.quantity
            }
          }
        });

        // Trigger stock alert via Socket.IO if stock falls below min threshold
        if (updatedInventory.quantity <= updatedInventory.minStockAlert) {
          if (io) {
            io.emit('stock-alert', {
              id: updatedInventory.id,
              name: updatedInventory.name,
              quantity: updatedInventory.quantity,
              minStockAlert: updatedInventory.minStockAlert
            });
          }
        }
      }
    });

    await logAudit(req.user.id, req.user.username, 'DISPENSE_PRESCRIPTION', `Dispensed prescription ${id}`, 'Prescription', id, req.ip);

    res.json({ message: 'Prescription dispensed and inventory updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Dispensing process failed' });
  }
});

export default router;

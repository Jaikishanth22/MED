import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// ==========================================
// BLOOD BANK MODULE
// ==========================================

// 1. Get Blood Bank Inventory Levels
router.get('/bloodbank', authenticateToken, async (req, res) => {
  try {
    const levels = await prisma.bloodBank.findMany({
      orderBy: { bloodGroup: 'asc' }
    });
    res.json(levels);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch blood bank levels' });
  }
});

// 2. Request Blood Units
router.post('/bloodbank/request', authenticateToken, async (req, res) => {
  const { bloodGroup, unitsRequested, purpose, patientId, hospitalName } = req.body;

  try {
    const bloodRequest = await prisma.bloodRequest.create({
      data: {
        bloodGroup,
        unitsRequested: parseInt(unitsRequested),
        purpose,
        patientId: patientId || null,
        hospitalName: hospitalName || 'MedFlow Internal Hospital',
        status: 'PENDING'
      }
    });

    // Notify Lab Techs / Admins via socket
    const io = req.app.get('socketio');
    if (io) {
      io.emit('new-blood-request', {
        id: bloodRequest.id,
        bloodGroup,
        unitsRequested
      });
    }

    await logAudit(req.user.id, req.user.username, 'CREATE_BLOOD_REQUEST', `Requested ${unitsRequested} units of ${bloodGroup}`, 'BloodRequest', bloodRequest.id, req.ip);

    res.status(201).json(bloodRequest);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit blood request' });
  }
});

// 3. List Blood Requests
router.get('/bloodbank/requests', authenticateToken, async (req, res) => {
  try {
    const requests = await prisma.bloodRequest.findMany({
      include: {
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        }
      },
      orderBy: { requestedAt: 'desc' }
    });
    res.json(requests);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch blood requests' });
  }
});

// 4. Update Blood Request Status (Approve/Reject)
router.put('/bloodbank/request/:id/status', authenticateToken, authorizeRoles('ADMIN', 'LAB_TECH', 'NURSE'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // APPROVED or REJECTED

  try {
    const request = await prisma.bloodRequest.findUnique({ where: { id } });
    if (!request) {
      return res.status(404).json({ error: 'Blood request not found' });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({ error: 'Request has already been processed' });
    }

    if (status === 'APPROVED') {
      // 1. Verify blood group availability
      const bankRecord = await prisma.bloodBank.findUnique({
        where: { bloodGroup: request.bloodGroup }
      });

      if (!bankRecord || bankRecord.unitsAvailable < request.unitsRequested) {
        return res.status(400).json({
          error: `Insufficient blood units. Available: ${bankRecord ? bankRecord.unitsAvailable : 0}, Requested: ${request.unitsRequested}`
        });
      }

      // 2. Transact: update blood bank units and request status
      await prisma.$transaction([
        prisma.bloodBank.update({
          where: { bloodGroup: request.bloodGroup },
          data: {
            unitsAvailable: {
              decrement: request.unitsRequested
            }
          }
        }),
        prisma.bloodRequest.update({
          where: { id },
          data: { status: 'APPROVED' }
        })
      ]);
    } else {
      await prisma.bloodRequest.update({
        where: { id },
        data: { status: 'REJECTED' }
      });
    }

    await logAudit(req.user.id, req.user.username, 'RESOLVE_BLOOD_REQUEST', `Resolved blood request as ${status}`, 'BloodRequest', id, req.ip);

    res.json({ message: `Blood request status updated to ${status}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to process blood request status' });
  }
});


// ==========================================
// AMBULANCE MODULE
// ==========================================

// 1. Get Ambulance Fleet Status
router.get('/ambulances', authenticateToken, async (req, res) => {
  try {
    const fleet = await prisma.ambulance.findMany({
      orderBy: { vehicleNumber: 'asc' }
    });
    res.json(fleet);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch ambulance fleet' });
  }
});

// 2. Dispatch Ambulance
router.post('/ambulances/dispatch', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST', 'NURSE'), async (req, res) => {
  const { ambulanceId, patientName, pickupLocation, destination, notes } = req.body;

  try {
    // Check ambulance availability
    const amb = await prisma.ambulance.findUnique({ where: { id: ambulanceId } });
    if (!amb) {
      return res.status(404).json({ error: 'Ambulance vehicle not found' });
    }
    if (amb.status !== 'AVAILABLE') {
      return res.status(400).json({ error: 'Ambulance is currently occupied or under maintenance' });
    }

    // Transact: update status to ACTIVE and create dispatch log
    const [dispatch] = await prisma.$transaction([
      prisma.ambulanceDispatch.create({
        data: {
          ambulanceId,
          patientName,
          pickupLocation,
          destination,
          notes,
          status: 'DISPATCHED'
        },
        include: { ambulance: true }
      }),
      prisma.ambulance.update({
        where: { id: ambulanceId },
        data: { status: 'ACTIVE' }
      })
    ]);

    // Emit live dispatch event via Socket.IO
    const io = req.app.get('socketio');
    if (io) {
      io.emit('ambulance-dispatch', {
        id: dispatch.id,
        vehicleNumber: dispatch.ambulance.vehicleNumber,
        driverName: dispatch.ambulance.driverName,
        pickupLocation: dispatch.pickupLocation
      });
    }

    await logAudit(req.user.id, req.user.username, 'DISPATCH_AMBULANCE', `Dispatched vehicle ${amb.vehicleNumber} for ${patientName}`, 'AmbulanceDispatch', dispatch.id, req.ip);

    res.status(201).json(dispatch);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Dispatch operation failed' });
  }
});

// 3. List Ambulance Dispatches
router.get('/ambulances/dispatches', authenticateToken, async (req, res) => {
  try {
    const dispatches = await prisma.ambulanceDispatch.findMany({
      include: { ambulance: true },
      orderBy: { dispatchedAt: 'desc' }
    });
    res.json(dispatches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch dispatch history' });
  }
});

// 4. Update Dispatch Status (Complete/Cancel)
router.put('/ambulances/dispatch/:id/status', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST', 'NURSE'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // COMPLETED or CANCELLED

  try {
    const dispatch = await prisma.ambulanceDispatch.findUnique({ where: { id } });
    if (!dispatch) {
      return res.status(404).json({ error: 'Dispatch log not found' });
    }

    if (dispatch.status !== 'DISPATCHED' && dispatch.status !== 'PENDING') {
      return res.status(400).json({ error: 'Dispatch is already finished' });
    }

    // Update dispatch log status and set ambulance vehicle back to AVAILABLE
    await prisma.$transaction([
      prisma.ambulanceDispatch.update({
        where: { id },
        data: {
          status,
          completedAt: status === 'COMPLETED' ? new Date() : null
        }
      }),
      prisma.ambulance.update({
        where: { id: dispatch.ambulanceId },
        data: { status: 'AVAILABLE' }
      })
    ]);

    const io = req.app.get('socketio');
    if (io) {
      io.emit('ambulance-status-change', { ambulanceId: dispatch.ambulanceId, status: 'AVAILABLE' });
    }

    await logAudit(req.user.id, req.user.username, 'COMPLETE_AMBULANCE_DISPATCH', `Updated dispatch status to ${status}`, 'AmbulanceDispatch', id, req.ip);

    res.json({ message: `Ambulance dispatch status updated to ${status}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to process dispatch status' });
  }
});

// 5. Add Ambulance to Fleet (Admin Only)
router.post('/ambulances', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  const { vehicleNumber, model, driverName, driverPhone } = req.body;

  try {
    const existing = await prisma.ambulance.findUnique({ where: { vehicleNumber } });
    if (existing) {
      return res.status(400).json({ error: 'Ambulance vehicle number already registered' });
    }

    const amb = await prisma.ambulance.create({
      data: {
        vehicleNumber,
        model,
        driverName,
        driverPhone,
        status: 'AVAILABLE',
        latitude: 40.7128 + (Math.random() - 0.5) * 0.05, // simulated lat
        longitude: -74.0060 + (Math.random() - 0.5) * 0.05 // simulated long
      }
    });

    await logAudit(req.user.id, req.user.username, 'REGISTER_AMBULANCE', `Registered ambulance vehicle ${vehicleNumber}`, 'Ambulance', amb.id, req.ip);

    res.status(201).json(amb);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add ambulance' });
  }
});

export default router;

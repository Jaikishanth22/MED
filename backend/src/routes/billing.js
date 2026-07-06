import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// Helper to generate Invoice Number (INV-10001, etc.)
async function generateInvoiceNumber() {
  const count = await prisma.billing.count();
  return `INV-${(10001 + count).toString()}`;
}

// 1. Create Billing Invoice (Receptionist, Admin, Biller)
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req, res) => {
  const { patientId, appointmentId, admissionId, totalAmount, discount, tax, items, dueDate } = req.body;

  try {
    const invoiceNumber = await generateInvoiceNumber();
    const subtotal = parseFloat(totalAmount) || 0;
    const discVal = parseFloat(discount) || 0;
    const taxVal = parseFloat(tax) || 0;
    const balance = subtotal - discVal + taxVal;

    const billing = await prisma.billing.create({
      data: {
        patientId,
        appointmentId: appointmentId || null,
        admissionId: admissionId || null,
        invoiceNumber,
        totalAmount: balance,
        discount: discVal,
        tax: taxVal,
        amountPaid: 0,
        balance,
        status: 'UNPAID',
        dueDate: new Date(dueDate),
        items: JSON.stringify(items) // items is an array of objects
      },
      include: {
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true, email: true } }
          }
        }
      }
    });

    await logAudit(req.user.id, req.user.username, 'CREATE_INVOICE', `Generated invoice ${invoiceNumber} for ${balance}`, 'Billing', billing.id, req.ip);

    res.status(201).json(billing);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create billing record' });
  }
});

// 2. Fetch Invoices List (filter by patient, status)
router.get('/', authenticateToken, async (req, res) => {
  const { patientId, status } = req.query;

  try {
    const whereClause = {};

    // Patient role restriction
    if (req.user.role === 'PATIENT') {
      const patient = await prisma.patient.findUnique({ where: { userId: req.user.id } });
      if (patient) whereClause.patientId = patient.id;
    } else {
      if (patientId) whereClause.patientId = patientId;
    }

    if (status) {
      whereClause.status = status;
    }

    const invoices = await prisma.billing.findMany({
      where: whereClause,
      include: {
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(invoices);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

// 3. Get Invoice Details
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const invoice = await prisma.billing.findUnique({
      where: { id },
      include: {
        patient: {
          include: {
            user: { select: { firstName: true, lastName: true, email: true, phone: true } }
          }
        },
        appointment: {
          include: {
            doctor: {
              include: {
                user: { select: { firstName: true, lastName: true } }
              }
            }
          }
        },
        admission: {
          include: {
            bed: true
          }
        }
      }
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    res.json(invoice);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invoice details' });
  }
});

// 4. Record Payment on Invoice
router.put('/:id/pay', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST'), async (req, res) => {
  const { id } = req.params;
  const { amountPaid, paymentMethod } = req.body;

  try {
    const invoice = await prisma.billing.findUnique({ where: { id } });
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const currentPaid = invoice.amountPaid + parseFloat(amountPaid);
    const balance = invoice.totalAmount - currentPaid;
    let status = 'PARTIALLY_PAID';
    if (balance <= 0) {
      status = 'PAID';
    }

    const updated = await prisma.billing.update({
      where: { id },
      data: {
        amountPaid: currentPaid,
        balance: Math.max(0, balance),
        status,
        paymentMethod
      }
    });

    // Notify clients of revenue change
    const io = req.app.get('socketio');
    if (io) {
      io.emit('revenue-update', { amount: parseFloat(amountPaid) });
    }

    await logAudit(req.user.id, req.user.username, 'RECORD_PAYMENT', `Paid ${amountPaid} via ${paymentMethod} on ${invoice.invoiceNumber}`, 'Billing', id, req.ip);

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to record payment' });
  }
});

export default router;

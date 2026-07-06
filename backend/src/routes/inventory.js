import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// 1. Fetch All Inventory Items
router.get('/', authenticateToken, async (req, res) => {
  const { category, search } = req.query;

  try {
    const whereClause = {};
    if (category) {
      whereClause.category = category;
    }
    if (search) {
      whereClause.name = { contains: search, mode: 'insensitive' };
    }

    const items = await prisma.inventory.findMany({
      where: whereClause,
      orderBy: { name: 'asc' }
    });
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch inventory list' });
  }
});

// 2. Fetch Low Stock Alerts
router.get('/alerts', authenticateToken, async (req, res) => {
  try {
    const lowStockItems = await prisma.inventory.findMany({
      where: {
        quantity: {
          lte: prisma.inventory.fields.minStockAlert
        }
      }
    });
    
    // In some prisma client engines, matching field to field in where is not directly supported this way.
    // Let's write a safer query: fetch items and filter in JS, or use a prisma query.
    // Actually, let's do a raw findMany and filter:
    const items = await prisma.inventory.findMany();
    const alerts = items.filter(item => item.quantity <= item.minStockAlert);
    
    res.json(alerts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch low stock alerts' });
  }
});

// 3. Add New Inventory Item (Admin, Pharmacist, Nurse)
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'PHARMACIST', 'NURSE'), async (req, res) => {
  const { name, category, quantity, unit, minStockAlert, pricePerUnit, batchNumber, expiryDate, vendorName } = req.body;

  try {
    const existing = await prisma.inventory.findUnique({ where: { name } });
    if (existing) {
      return res.status(400).json({ error: 'Item with this name already exists' });
    }

    const item = await prisma.inventory.create({
      data: {
        name,
        category,
        quantity: parseInt(quantity),
        unit,
        minStockAlert: parseInt(minStockAlert) || 10,
        pricePerUnit: parseFloat(pricePerUnit),
        batchNumber,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        vendorName
      }
    });

    await logAudit(req.user.id, req.user.username, 'CREATE_INVENTORY_ITEM', `Added stock item ${name}`, 'Inventory', item.id, req.ip);

    res.status(201).json(item);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add inventory item' });
  }
});

// 4. Update Stock Item (Quantity adjustment, pricing, etc.)
router.put('/:id', authenticateToken, authorizeRoles('ADMIN', 'PHARMACIST', 'NURSE'), async (req, res) => {
  const { id } = req.params;
  const { name, quantity, unit, minStockAlert, pricePerUnit, batchNumber, expiryDate, vendorName } = req.body;

  try {
    const updated = await prisma.inventory.update({
      where: { id },
      data: {
        name,
        quantity: parseInt(quantity),
        unit,
        minStockAlert: parseInt(minStockAlert),
        pricePerUnit: parseFloat(pricePerUnit),
        batchNumber,
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        vendorName
      }
    });

    // Notify via socket if stock is low after update
    if (updated.quantity <= updated.minStockAlert) {
      const io = req.app.get('socketio');
      if (io) {
        io.emit('stock-alert', {
          id: updated.id,
          name: updated.name,
          quantity: updated.quantity,
          minStockAlert: updated.minStockAlert
        });
      }
    }

    await logAudit(req.user.id, req.user.username, 'UPDATE_INVENTORY_ITEM', `Updated stock item ${updated.name}`, 'Inventory', id, req.ip);

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update inventory item' });
  }
});

// 5. Delete Inventory Item (Admin Only)
router.delete('/:id', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  const { id } = req.params;

  try {
    const deleted = await prisma.inventory.delete({ where: { id } });
    await logAudit(req.user.id, req.user.username, 'DELETE_INVENTORY_ITEM', `Deleted stock item ${deleted.name}`, 'Inventory', id, req.ip);
    res.json({ message: 'Inventory item removed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete inventory item' });
  }
});

export default router;

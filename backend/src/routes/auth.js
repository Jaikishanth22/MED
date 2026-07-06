import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// Helper to generate MRN (MRN-10001, etc.)
async function generateMRN() {
  const count = await prisma.patient.count();
  return `MRN-${(10001 + count).toString()}`;
}

// Helper to generate Employee ID (EMP-1001, etc.)
async function generateEmployeeID() {
  const count = await prisma.staffProfile.count();
  return `EMP-${(1001 + count).toString()}`;
}

// 1. User Login
router.post('/login', async (req, res) => {
  const { username, email, password } = req.body;
  
  try {
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          username ? { username } : null,
          email ? { email } : null
        ].filter(Boolean)
      },
      include: {
        doctor: true,
        patient: true,
        staffProfile: true
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid username/email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username/email or password' });
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET || 'medflow_super_secret_jwt_key_2026_enterprise',
      { expiresIn: '8h' }
    );

    // Track Audit Log
    await logAudit(user.id, user.username || user.email, 'LOGIN', 'Successful login', 'User', user.id, req.ip);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        patientProfile: user.patient,
        doctorProfile: user.doctor,
        staffProfile: user.staffProfile
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login process failed' });
  }
});

// 2. Patient Registration (Self Sign-Up)
router.post('/register-patient', async (req, res) => {
  const { email, password, firstName, lastName, phone, dateOfBirth, gender, address, emergencyContactName, emergencyContactPhone } = req.body;

  try {
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const patientUid = await generateMRN();

    const newUser = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: 'PATIENT',
        firstName,
        lastName,
        phone,
        isActive: true,
        patient: {
          create: {
            patientUid,
            dateOfBirth: new Date(dateOfBirth),
            gender,
            address,
            emergencyContactName,
            emergencyContactPhone
          }
        }
      },
      include: {
        patient: true
      }
    });

    await logAudit(newUser.id, email, 'PATIENT_SIGNUP', `Registered patient MRN ${patientUid}`, 'Patient', newUser.patient.id, req.ip);

    res.status(201).json({ message: 'Patient registered successfully', patientUid });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// 3. Create Staff Account (Admin Only)
router.post('/staff', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  const { username, email, password, role, firstName, lastName, phone, department, designation, specialty, licenseNumber, consultationFee, roomNumber } = req.body;

  try {
    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    const existingUsername = await prisma.user.findUnique({ where: { username } });
    if (existingUsername) {
      return res.status(400).json({ error: 'Username already taken' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const employeeId = await generateEmployeeID();

    // Create base user
    const staffData = {
      username,
      email,
      passwordHash,
      role,
      firstName,
      lastName,
      phone,
      isActive: true
    };

    // Include sub-profile depending on role
    if (role === 'DOCTOR') {
      staffData.doctor = {
        create: {
          specialty,
          licenseNumber,
          consultationFee: parseFloat(consultationFee) || 0,
          roomNumber
        }
      };
    }

    // All non-patient, non-admin staff get a staff profile
    if (['DOCTOR', 'NURSE', 'RECEPTIONIST', 'LAB_TECH', 'PHARMACIST'].includes(role)) {
      staffData.staffProfile = {
        create: {
          employeeId,
          department,
          designation
        }
      };
    }

    const newStaff = await prisma.user.create({
      data: staffData,
      include: {
        staffProfile: true,
        doctor: true
      }
    });

    await logAudit(req.user.id, req.user.username, 'CREATE_STAFF', `Created staff account ${username} (${role})`, 'User', newStaff.id, req.ip);

    res.status(201).json({ message: 'Staff user created successfully', employeeId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create staff user' });
  }
});

// 4. List All Staff Members (Admin Only)
router.get('/staff', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  try {
    const staff = await prisma.user.findMany({
      where: {
        role: {
          in: ['DOCTOR', 'NURSE', 'RECEPTIONIST', 'LAB_TECH', 'PHARMACIST']
        }
      },
      include: {
        staffProfile: true,
        doctor: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(staff);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch staff members' });
  }
});

// 5. Update Staff Member Details (Admin Only)
router.put('/staff/:id', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  const { id } = req.params;
  const { firstName, lastName, phone, isActive, department, designation, specialty, licenseNumber, consultationFee, roomNumber } = req.body;

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { staffProfile: true, doctor: true }
    });

    if (!user) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    // Update User
    await prisma.user.update({
      where: { id },
      data: {
        firstName,
        lastName,
        phone,
        isActive
      }
    });

    // Update Staff Profile if exists
    if (user.staffProfile) {
      await prisma.staffProfile.update({
        where: { id: user.staffProfile.id },
        data: { department, designation }
      });
    }

    // Update Doctor Profile if exists
    if (user.doctor) {
      await prisma.doctor.update({
        where: { id: user.doctor.id },
        data: {
          specialty,
          licenseNumber,
          consultationFee: parseFloat(consultationFee) || 0,
          roomNumber
        }
      });
    }

    await logAudit(req.user.id, req.user.username, 'UPDATE_STAFF', `Updated staff member ${user.username}`, 'User', id, req.ip);

    res.json({ message: 'Staff member updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update staff member' });
  }
});

// 6. Delete Staff Member (Admin Only)
router.delete('/staff/:id', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  const { id } = req.params;

  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    await prisma.user.delete({ where: { id } });

    await logAudit(req.user.id, req.user.username, 'DELETE_STAFF', `Deleted staff account ${user.username}`, 'User', id, req.ip);

    res.json({ message: 'Staff member deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete staff member' });
  }
});

// 7. Reset Staff Password (Admin Only)
router.put('/staff/:id/password', authenticateToken, authorizeRoles('ADMIN'), async (req, res) => {
  const { id } = req.params;
  const { newPassword } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id },
      data: { passwordHash }
    });

    await logAudit(req.user.id, req.user.username, 'RESET_PASSWORD', `Reset password for ${user.username}`, 'User', id, req.ip);

    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// 8. Fetch current authenticated user profile details
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        doctor: true,
        patient: true,
        staffProfile: true
      }
    });
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

export default router;

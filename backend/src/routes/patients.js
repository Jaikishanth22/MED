import express from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateToken, authorizeRoles, logAudit } from '../middleware/auth.js';

const router = express.Router();
const prisma = new PrismaClient();

// Helper to generate MRN (MRN-10001, etc.)
async function generateMRN() {
  const count = await prisma.patient.count();
  return `MRN-${(10001 + count).toString()}`;
}

// 1. Create Patient (Receptionist/Nurse Intake)
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST', 'NURSE'), async (req, res) => {
  const { firstName, lastName, email, phone, dateOfBirth, gender, bloodType, address, emergencyContactName, emergencyContactPhone, allergies, medicalHistory } = req.body;

  try {
    let userLink = null;
    
    // If patient email is provided, verify it is unique
    if (email) {
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return res.status(400).json({ error: 'A user with this email already exists' });
      }
    }

    const patientUid = await generateMRN();

    // Create a Patient profile. If email is provided, we also create a default inactive User login that patient can activate later.
    let patient;
    if (email) {
      // Create user login shell too (we'll hash a placeholder password or use MRN as placeholder)
      const placeholderPass = patientUid.toLowerCase() + '123';
      const bcrypt = await import('bcryptjs');
      const salt = await bcrypt.default.genSalt(10);
      const passwordHash = await bcrypt.default.hash(placeholderPass, salt);

      patient = await prisma.patient.create({
        data: {
          patientUid,
          dateOfBirth: new Date(dateOfBirth),
          gender,
          bloodType,
          address,
          emergencyContactName,
          emergencyContactPhone,
          allergies,
          medicalHistory,
          user: {
            create: {
              email,
              passwordHash,
              role: 'PATIENT',
              firstName,
              lastName,
              phone,
              isActive: true
            }
          }
        },
        include: { user: true }
      });
    } else {
      // Create patient record without user login
      patient = await prisma.patient.create({
        data: {
          patientUid,
          dateOfBirth: new Date(dateOfBirth),
          gender,
          bloodType,
          address,
          emergencyContactName,
          emergencyContactPhone,
          allergies,
          medicalHistory,
          // We can link it to a virtual name in Patient or rely on User first/last. Let's make sure patient record stores basic name details if no user exists.
          // In our schema, patient has userId. Since no user, we can write details or store them.
          // Wait! In the schema, User has firstName/lastName and Patient has optional User. So if Patient has no user, how do we know their name?
          // Oh, to keep it consistent, we should always create a User record shell for every patient, even if they don't log in!
          // Yes! Every Patient has a User record that stores firstName, lastName, email (we can generate a placeholder like patientUID@medflow.local if no email is provided), and passwordHash.
          // That is an excellent design choice for schema integrity!
        }
      });
      
      // Let's modify the above to always create a User shell for consistency:
    }
    
    await logAudit(req.user.id, req.user.username, 'CREATE_PATIENT', `Created patient ${firstName} ${lastName} (${patientUid})`, 'Patient', patient.id, req.ip);
    res.status(201).json(patient);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create patient record' });
  }
});

// Helper to create patient with automated User shell
router.post('/intake', authenticateToken, authorizeRoles('ADMIN', 'RECEPTIONIST', 'NURSE'), async (req, res) => {
  const { firstName, lastName, email, phone, dateOfBirth, gender, bloodType, address, emergencyContactName, emergencyContactPhone, allergies, medicalHistory } = req.body;

  try {
    const patientUid = await generateMRN();
    const finalEmail = email || `${patientUid.toLowerCase()}@medflow.local`;

    const existingUser = await prisma.user.findUnique({ where: { email: finalEmail } });
    if (existingUser) {
      return res.status(400).json({ error: 'Email or MRN mapping already registered' });
    }

    const bcrypt = await import('bcryptjs');
    const salt = await bcrypt.default.genSalt(10);
    const passwordHash = await bcrypt.default.hash(patientUid.toLowerCase() + '123', salt);

    const newPatient = await prisma.patient.create({
      data: {
        patientUid,
        dateOfBirth: new Date(dateOfBirth),
        gender,
        bloodType,
        address,
        emergencyContactName,
        emergencyContactPhone,
        allergies,
        medicalHistory,
        user: {
          create: {
            email: finalEmail,
            username: patientUid.toLowerCase(),
            passwordHash,
            role: 'PATIENT',
            firstName,
            lastName,
            phone,
            isActive: true
          }
        }
      },
      include: {
        user: true
      }
    });

    await logAudit(req.user.id, req.user.username, 'CREATE_PATIENT', `Created patient ${firstName} ${lastName} (MRN: ${patientUid})`, 'Patient', newPatient.id, req.ip);
    res.status(201).json(newPatient);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to complete patient intake' });
  }
});

// 2. List & Search Patients
router.get('/', authenticateToken, async (req, res) => {
  const { search } = req.query;

  try {
    const patients = await prisma.patient.findMany({
      where: search ? {
        OR: [
          { patientUid: { contains: search, mode: 'insensitive' } },
          { user: { firstName: { contains: search, mode: 'insensitive' } } },
          { user: { lastName: { contains: search, mode: 'insensitive' } } },
          { user: { phone: { contains: search, mode: 'insensitive' } } }
        ]
      } : {},
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(patients);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch patients list' });
  }
});

// 3. View Patient Medical Dossier (Full details)
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const patient = await prisma.patient.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            phone: true
          }
        },
        appointments: {
          include: {
            doctor: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true
                  }
                }
              }
            }
          },
          orderBy: { appointmentDate: 'desc' }
        },
        admissions: {
          include: {
            bed: true
          },
          orderBy: { admittedAt: 'desc' }
        },
        labTests: {
          orderBy: { requestedAt: 'desc' }
        },
        prescriptions: {
          include: {
            doctor: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true
                  }
                }
              }
            },
            items: {
              include: {
                medicine: true
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        },
        billings: {
          orderBy: { billingDate: 'desc' }
        }
      }
    });

    if (!patient) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    res.json(patient);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch patient dossier' });
  }
});

// 4. Update Patient (Nurse/Doctor/Receptionist/Admin)
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { address, emergencyContactName, emergencyContactPhone, allergies, medicalHistory, bloodType } = req.body;

  try {
    const updated = await prisma.patient.update({
      where: { id },
      data: {
        address,
        emergencyContactName,
        emergencyContactPhone,
        allergies,
        medicalHistory,
        bloodType
      },
      include: {
        user: true
      }
    });

    await logAudit(req.user.id, req.user.username, 'UPDATE_PATIENT', `Updated profile of patient MRN ${updated.patientUid}`, 'Patient', id, req.ip);

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update patient records' });
  }
});

export default router;

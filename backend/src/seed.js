import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // 1. Create Default Admin
  const adminEmail = 'admin@medflow.com';
  const adminUsername = 'admin';
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail }
  });

  let adminUser;
  if (!existingAdmin) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('admin123', salt);

    adminUser = await prisma.user.create({
      data: {
        username: adminUsername,
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        firstName: 'System',
        lastName: 'Administrator',
        phone: '123-456-7890',
        isActive: true
      }
    });
    console.log('Default admin account created: admin / admin123');
  } else {
    adminUser = existingAdmin;
    console.log('Admin account already exists.');
  }

  // 2. Initialize Blood Bank Group Stocks (A+, A-, B+, B-, AB+, AB-, O+, O-)
  const bloodGroups = [
    'A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE',
    'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE'
  ];

  for (const group of bloodGroups) {
    const existingGroup = await prisma.bloodBank.findUnique({
      where: { bloodGroup: group }
    });

    if (!existingGroup) {
      await prisma.bloodBank.create({
        data: {
          bloodGroup: group,
          unitsAvailable: Math.floor(Math.random() * 20) + 5 // 5 to 25 units
        }
      });
    }
  }
  console.log('Blood Bank groups seeded.');

  // 3. Initialize Beds (ICU, General, Private)
  const bedTypes = ['GENERAL', 'ICU', 'PRIVATE', 'SEMI_PRIVATE'];
  const wards = {
    GENERAL: ['General Ward A', 'General Ward B'],
    ICU: ['Intensive Care Unit 1', 'Intensive Care Unit 2'],
    PRIVATE: ['Deluxe Ward 101', 'Deluxe Ward 102'],
    SEMI_PRIVATE: ['Semi-Private Room A', 'Semi-Private Room B']
  };

  const totalBeds = await prisma.bed.count();
  if (totalBeds === 0) {
    let bedIndex = 1;
    for (const type of bedTypes) {
      const selectedWards = wards[type];
      for (const ward of selectedWards) {
        // Create 5 beds per ward
        for (let i = 1; i <= 5; i++) {
          const bedNumber = `${type.substring(0, 3)}-${ward.split(' ').pop() || ''}-${i.toString().padStart(2, '0')}`.toUpperCase();
          await prisma.bed.create({
            data: {
              bedNumber,
              wardName: ward,
              type: type,
              status: i === 3 ? 'OCCUPIED' : 'AVAILABLE' // Mock one occupied
            }
          });
          bedIndex++;
        }
      }
    }
    console.log('Hospital beds seeded.');
  } else {
    console.log('Beds already exist.');
  }

  // 4. Seed Pharmacy/Medical Inventory (Low stock alert testing)
  const medicines = [
    { name: 'Paracetamol 500mg', category: 'MEDICINE', quantity: 150, unit: 'Tablets', minStockAlert: 50, pricePerUnit: 0.15, batchNumber: 'PR87123', expiryDate: new Date('2027-12-31') },
    { name: 'Amoxicillin 250mg', category: 'MEDICINE', quantity: 8, unit: 'Capsules', minStockAlert: 20, pricePerUnit: 1.20, batchNumber: 'AM29831', expiryDate: new Date('2026-08-15') }, // Low stock
    { name: 'Ibuprofen 400mg', category: 'MEDICINE', quantity: 200, unit: 'Tablets', minStockAlert: 30, pricePerUnit: 0.25, batchNumber: 'IB55231', expiryDate: new Date('2028-02-10') },
    { name: 'Insulin Glargine', category: 'MEDICINE', quantity: 5, unit: 'Vials', minStockAlert: 10, pricePerUnit: 25.00, batchNumber: 'IN88102', expiryDate: new Date('2026-09-30') }, // Low stock
    { name: 'Syringe 5ml', category: 'CONSUMABLE', quantity: 500, unit: 'Pieces', minStockAlert: 100, pricePerUnit: 0.05, batchNumber: 'SY99112', expiryDate: null },
    { name: 'Patient Monitor', category: 'EQUIPMENT', quantity: 12, unit: 'Pieces', minStockAlert: 2, pricePerUnit: 1200.00, batchNumber: 'PM00921', expiryDate: null }
  ];

  for (const item of medicines) {
    const existingItem = await prisma.inventory.findUnique({
      where: { name: item.name }
    });

    if (!existingItem) {
      await prisma.inventory.create({
        data: item
      });
    }
  }
  console.log('Inventory items seeded.');

  // 5. Seed Ambulances
  const totalAmbulances = await prisma.ambulance.count();
  if (totalAmbulances === 0) {
    const ambulances = [
      { vehicleNumber: 'AMB-2026-01', model: 'Ford Transit Custom', status: 'AVAILABLE', driverName: 'John Doe', driverPhone: '555-0199', latitude: 40.7128, longitude: -74.0060 },
      { vehicleNumber: 'AMB-2026-02', model: 'Mercedes-Benz Sprinter', status: 'AVAILABLE', driverName: 'Robert Smith', driverPhone: '555-0210', latitude: 40.7250, longitude: -74.0120 },
      { vehicleNumber: 'AMB-2026-03', model: 'Chevrolet Express', status: 'ACTIVE', driverName: 'Emma Johnson', driverPhone: '555-0288', latitude: 40.7100, longitude: -73.9980 }
    ];

    for (const amb of ambulances) {
      await prisma.ambulance.create({
        data: amb
      });
    }
    console.log('Ambulance fleet seeded.');
  }

  // Create a default patient to demonstrate operations
  const existingPatientUser = await prisma.user.findUnique({
    where: { email: 'patient@medflow.com' }
  });

  if (!existingPatientUser) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('patient123', salt);
    const patientUser = await prisma.user.create({
      data: {
        email: 'patient@medflow.com',
        passwordHash,
        role: 'PATIENT',
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '555-123-4567',
        isActive: true,
        patient: {
          create: {
            patientUid: 'MRN-10001',
            dateOfBirth: new Date('1992-04-18'),
            gender: 'Female',
            bloodType: 'O_POSITIVE',
            address: '742 Evergreen Terrace, Springfield',
            emergencyContactName: 'Homer Smith',
            emergencyContactPhone: '555-987-6543',
            allergies: 'Penicillin',
            medicalHistory: 'Mild asthma managed with inhaler.'
          }
        }
      }
    });
    console.log('Default patient Jane Smith seeded (MRN-10001).');
  }

  console.log('Seeding finished successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

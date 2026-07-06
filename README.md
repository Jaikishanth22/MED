# MedFlow: Enterprise Hospital Management System (HMS)

MedFlow is a comprehensive, modern, and real-time Enterprise Hospital Management System designed to streamline healthcare operations, enhance staff collaboration, and elevate patient care. 

---

## 🌟 What is MedFlow?
MedFlow is a multi-role web application designed to act as the digital backbone of a modern hospital. By connecting administrators, doctors, nurses, receptionists, lab technicians, pharmacists, and patients into a single, unified database, MedFlow eliminates communication silos and administrative overhead.

---

## 📸 Screenshots

### 🔑 Login Portal
![Login Screen](./screenshots/login.png)

### 📝 Patient Registration Portal
![Patient Registration](./screenshots/register_patient.png)

### 📊 Administrative Dashboard
![Dashboard](./screenshots/dashboard.png)

### 👤 Patient Portal
![Patient Portal](./screenshots/patient_portal.png)

### 🩺 Doctor Portal
![Doctor Portal](./screenshots/doctor_portal.png)

### 💳 Billing Desk & Invoices
![Billing](./screenshots/billing.png)

### 🚑 Emergency & Logistics Hub
![Logistics](./screenshots/logistics.png)

---

## 🚀 How it Solves Real-World Healthcare Challenges

1. **Combating Administrative Burnout**: Instead of relying on manual paper trails or disconnected software systems, MedFlow unifies EHR (Electronic Health Records), scheduling, and billing under a single interface.
2. **Critical Resource Optimization**: 
   - **Bed Allocation**: Real-time tracking of general ward, private, semi-private, and ICU beds to accelerate admissions.
   - **Blood Bank Stocks**: Live tracking of units by blood group to prevent shortages during emergencies.
   - **Ambulance Dispatches**: Simulated real-time tracking of ambulances to minimize emergency response time.
3. **Clinical Collaboration & Patient Safety**:
   - Automatic routing of lab requests from doctors to lab technicians.
   - Real-time prescription synchronization between doctors and pharmacists to prevent dispensing errors.
   - Role-based dashboard interfaces ensure that staff only see information relevant to their clinical or operational duties.
4. **Supply Chain Integrity**: Automatic low-stock alerts notify pharmacists and inventory managers when vital medicines or consumables fall below critical levels.

---

## 🛠️ The Tech Stack

### Frontend
- **Framework**: React 19 + TypeScript + Vite (for high-speed development and fast builds)
- **Styling**: Tailwind CSS (for modern, responsive, utility-first styling)
- **State & Data Fetching**: TanStack React Query (for robust caching and server state synchronization)
- **Visualizations**: Recharts (for analytics and hospital KPI dashboards)
- **Real-Time Communication**: Socket.io-client (for live notifications and dispatches)
- **Icons**: Lucide React

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database ORM**: Prisma ORM
- **Real-Time Communication**: Socket.io
- **Security & Auth**: JWT (JSON Web Tokens) & Bcrypt.js (password hashing)

### Database
- **Engine**: PostgreSQL (Hosted on Neon serverless database)

---

## 📊 Database Schema

MedFlow's schema is structured around a central role-based authorization model linked to hospital operations:

### Key Models

1. **User**: The base account model storing authentication details (email, username, password hash) and roles.
2. **Staff Profile**: Connected to `User` for non-doctor hospital staff (department, employee ID, designation).
3. **Doctor**: Connected to `User` for doctors, storing specialty, license number, consultation fee, and clinic room number.
4. **Patient**: The EHR core containing demographic data, MRN (Medical Record Number), allergies, medical history, and emergency contacts.
5. **Appointment**: Tracks clinical encounters, vitals, symptoms, diagnosis, and treatment plans.
6. **Bed & Admission**: Manages ward configurations and active/historical inpatient admissions.
7. **Lab Test**: Tracks laboratory orders, statuses (`PENDING`, `COMPLETED`), and detailed result parameters.
8. **Prescription & PrescriptionItem**: Links diagnostic decisions to medicine inventory.
9. **Inventory**: Represents pharmacy medications, clinical equipment, and consumables with automated quantity tracking.
10. **BloodBank & BloodRequest**: Manages critical blood supply levels and internal/external requests.
11. **Ambulance & AmbulanceDispatch**: Tracks emergency vehicle status, locations (latitude/longitude), and active dispatches.
12. **Billing**: Automatically gathers costs from admissions, consultations, and prescriptions to issue itemized invoices.
13. **AuditLog**: Logs system actions to guarantee accountability and audit trails.

---

## 🔑 Default Accounts (Seeded)

The database includes default user credentials seeded for testing purposes:

### 🛡️ Administrator Account
- **Role**: `ADMIN`
- **Email**: `admin@medflow.com`
- **Username**: `admin`
- **Password**: `admin123`

### 👤 Patient Account
- **Role**: `PATIENT`
- **Email**: `patient@medflow.com`
- **Username**: `patient`
- **Password**: `patient123`
- **MRN (Patient UID)**: `MRN-10001`

---

## 📝 User Registration Flow

### 1. Patient Registration
- Patients can register themselves publicly on the application via the `/register` route.
- During registration, they provide their personal details (First Name, Last Name, Date of Birth, Gender, Emergency Contact, Address, etc.).
- Upon successful registration, the system automatically assigns them a unique **Medical Record Number (MRN)** starting from `MRN-10002` onwards, which acts as their patient identifier across the application.

### 2. Doctor and Staff Registration
- To maintain security and compliance, doctors and other medical staff accounts (Nurses, Receptionists, Pharmacists, Lab Technicians) cannot be publicly registered.
- An **Administrator** must log in and navigate to the **Settings** panel (or `/settings` view).
- Click on **Register Staff Account** to open the registration form.
- The Admin fills out the employee profile details. For the **DOCTOR** role, additional details like Specialty, Room Number, Consultation Fee, and License Number are required.
- After submission, the doctor/staff can log in using their email and the temporary password set by the admin.

---

## ⚙️ Installation & Running Guide

Follow these steps to set up and run MedFlow locally on your development machine.

### Prerequisites
- [Node.js](https://nodejs.org/) (v18.x or higher recommended)
- npm (comes packaged with Node)

---

### Step 1: Clone the Repository & Install Dependencies

Open your terminal in the workspace folder and install dependencies for both components:

#### 1. Install Backend Dependencies
```bash
cd backend
npm install
```

#### 2. Install Frontend Dependencies
```bash
cd ../frontend
npm install
```

---

### Step 2: Configure Environment Variables

#### Backend Configuration
Create a `.env` file inside the `backend` directory:
```env
DATABASE_URL="postgresql://neondb_owner:npg_3D0YhcbmSgeX@ep-patient-brook-aocp6evm.c-2.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&schema=medflow"
PORT=5000
JWT_SECRET="medflow_super_secret_jwt_key_2026_enterprise"
NODE_ENV="development"
```

---

### Step 3: Run Database Migrations & Seed Data

Since MedFlow uses Prisma, you must synchronize the database schema and seed the initial database state:

```bash
cd backend

# Generate the Prisma Client
npm run db:generate

# Push schema and migrate database
npm run db:migrate

# Seed default admin, patient, beds, inventories, and ambulances
npm run db:seed
```

---

### Step 4: Run the Application

You can now start both the backend server and frontend development server.

#### Start the Backend (running on Port `5000`):
```bash
cd backend
npm run dev
```

#### Start the Frontend (running on Port `5173`):
```bash
cd frontend
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser to interact with MedFlow.

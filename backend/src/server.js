import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

// Import Route Handlers
import authRouter from './routes/auth.js';
import patientsRouter from './routes/patients.js';
import appointmentsRouter from './routes/appointments.js';
import bedsRouter from './routes/beds.js';
import billingRouter from './routes/billing.js';
import laboratoryRouter from './routes/laboratory.js';
import pharmacyRouter from './routes/pharmacy.js';
import inventoryRouter from './routes/inventory.js';
import logisticsRouter from './routes/logistics.js';
import analyticsRouter from './routes/analytics.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Configure Socket.IO Server
const io = new Server(server, {
  cors: {
    origin: '*', // For development flexibility
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Expose socketio instance in app context so routes can use it
app.set('socketio', io);

// Global Middlewares
app.use(cors());
app.use(express.json());

// Bind API Routes
app.use('/api/auth', authRouter);
app.use('/api/patients', patientsRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/beds', bedsRouter);
app.use('/api/billing', billingRouter);
app.use('/api/laboratory', laboratoryRouter);
app.use('/api/pharmacy', pharmacyRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/logistics', logisticsRouter);
app.use('/api/analytics', analyticsRouter);

// Health Check Endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date(), service: 'MedFlow Backend' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
});

// Socket.IO Real-time Connection Handler
io.on('connection', (socket) => {
  console.log(`Socket connected: ${socket.id}`);
  
  // Staff dashboard room
  socket.on('join-staff-room', () => {
    socket.join('staff');
    console.log(`Socket ${socket.id} joined staff alerts room`);
  });

  socket.on('disconnect', () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

// Start Server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`MedFlow Enterprise backend running on port ${PORT}`);
});

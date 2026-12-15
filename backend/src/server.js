import express from 'express';
import cors from 'cors';

import equipmentRoutes from './routes/equipmentRoutes.js';
import purchaseOrderRoutes from './routes/purchaseOrderRoutes.js';
import agreementRoutes from './routes/agreementRoutes.js';
import dispatchRoutes from './routes/dispatchRoutes.js';
import inspectionRoutes from './routes/inspectionRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import tokenRoutes from './routes/tokenRoutes.js';

import { closeAllGateways } from './fabric/gateway.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/equipment', equipmentRoutes);
app.use('/api/purchase-orders', purchaseOrderRoutes);
app.use('/api/agreements', agreementRoutes);
app.use('/api/dispatch', dispatchRoutes);
app.use('/api/inspections', inspectionRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/tokens', tokenRoutes);

const PORT = 3000;

const server = app.listen(PORT, () => {
    console.log(`Backend server running at http://localhost:${PORT}`);
});

function shutdown() {
    console.log('\nShutting down backend...');

    server.close(() => {
        closeAllGateways();
        console.log('Fabric Gateway connections closed.');
        process.exit(0);
    });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

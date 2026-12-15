import express from 'express';
import { getGateway } from '../fabric/gateway.js';

const router = express.Router();

// POST inspection result (Org3 Quality Assurance)
router.post('/', async (req, res) => {
    try {
        const {
            equipmentId,
            purchaseOrderId,
            result,
            remarks
        } = req.body;

        if (!equipmentId || !purchaseOrderId || !result) {
            return res.status(400).json({
                success: false,
                message: 'Equipment ID, purchase order ID, and inspection result are required.'
            });
        }

        if (!['APPROVED', 'REJECTED'].includes(result)) {
            return res.status(400).json({
                success: false,
                message: 'Inspection result must be APPROVED or REJECTED.'
            });
        }

        // Use the fixed Org3 Quality Assurance identity
        const { gateway } = getGateway('org3QA');

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const response = await contract.submitTransaction(
            'RecordInspection',
            String(equipmentId),
            String(purchaseOrderId),
            String(result),
            String(remarks || '')
        );

        const data = Buffer.from(response).toString('utf8');

        res.status(200).json({
            success: true,
            message: 'Inspection recorded successfully.',
            data: data ? JSON.parse(data) : null
        });

    } catch (error) {
        console.error('Inspection failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;
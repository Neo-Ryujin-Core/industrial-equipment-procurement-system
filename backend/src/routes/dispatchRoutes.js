
import express from 'express';
import { getGateway } from '../fabric/gateway.js';

const router = express.Router();

// POST dispatch equipment (Org1 Logistics)
router.post('/', async (req, res) => {
    try {
        const { equipmentId, purchaseOrderId } = req.body;

        if (!equipmentId || !purchaseOrderId) {
            return res.status(400).json({
                success: false,
                message: 'Equipment ID and purchase order ID are required.'
            });
        }

        // Use the fixed Org1 Logistics identity
        const { gateway } = getGateway('org1Logistics');

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.submitTransaction(
            'DispatchEquipment',
            String(equipmentId),
            String(purchaseOrderId)
        );

        const response = Buffer.from(result).toString('utf8');

        res.status(200).json({
            success: true,
            message: 'Equipment dispatched successfully.',
            data: response ? JSON.parse(response) : null
        });

    } catch (error) {
        console.error('Equipment dispatch failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;

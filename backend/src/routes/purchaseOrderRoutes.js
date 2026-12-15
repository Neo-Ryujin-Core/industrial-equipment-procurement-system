
import express from 'express';
import { gateway, getGateway } from '../fabric/gateway.js';

const router = express.Router();

// POST create purchase order (Org2 Procurement)
router.post('/', async (req, res) => {
    try {
        const { purchaseOrderId, equipmentId } = req.body;

        if (!purchaseOrderId || !equipmentId) {
            return res.status(400).json({
                success: false,
                message: 'Purchase order ID and equipment ID are required.'
            });
        }

        // Use the fixed Org2 Procurement identity
        const { gateway: procurementGateway } =
            getGateway('org2Procurement');

        const network = procurementGateway.getNetwork(
            'procurementchannel'
        );

        const contract = network.getContract('procurement');

        const result = await contract.submitTransaction(
            'CreatePurchaseOrder',
            String(purchaseOrderId),
            String(equipmentId)
        );

        const response = Buffer.from(result).toString('utf8');

        res.status(201).json({
            success: true,
            message: 'Purchase order created successfully.',
            data: response ? JSON.parse(response) : null
        });

    } catch (error) {
        console.error('Purchase order creation failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET purchase order by ID
router.get('/:purchaseOrderId', async (req, res) => {
    try {
        const { purchaseOrderId } = req.params;

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.evaluateTransaction(
            'GetPurchaseOrder',
            purchaseOrderId
        );

        const purchaseOrder = JSON.parse(
            Buffer.from(result).toString('utf8')
        );

        res.status(200).json({
            success: true,
            data: purchaseOrder
        });

    } catch (error) {
        console.error('Purchase order query failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;

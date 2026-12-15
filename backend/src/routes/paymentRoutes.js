
import express from 'express';
import { getGateway } from '../fabric/gateway.js';

const router = express.Router();

// POST settle payment and transfer equipment ownership (Org2 Finance)
router.post('/settle', async (req, res) => {
    try {
        const { equipmentId, purchaseOrderId } = req.body;

        if (!equipmentId || !purchaseOrderId) {
            return res.status(400).json({
                success: false,
                message: 'Equipment ID and purchase order ID are required.'
            });
        }

        // Use the fixed Org2 Finance identity
        const { gateway } = getGateway('org2Finance');

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const response = await contract.submitTransaction(
            'SettlePaymentAndTransferOwnership',
            String(equipmentId),
            String(purchaseOrderId)
        );

        const data = Buffer.from(response).toString('utf8');

        res.status(200).json({
            success: true,
            message: 'Payment and ownership transfer completed successfully.',
            data: data ? JSON.parse(data) : null
        });

    } catch (error) {
        console.error('Payment settlement failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;

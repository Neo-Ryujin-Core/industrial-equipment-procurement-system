
import express from 'express';
import { getGateway } from '../fabric/gateway.js';

const router = express.Router();

// POST propose confidential commercial agreement (Org1 Sales)
router.post('/propose', async (req, res) => {
    try {
        const {
            equipmentId,
            purchaseOrderId,
            originalPrice,
            discount,
            finalPrice
        } = req.body;

        // Validate required fields
        if (
            !equipmentId ||
            !purchaseOrderId ||
            originalPrice === undefined ||
            discount === undefined ||
            finalPrice === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: 'Equipment ID, purchase order ID and all commercial terms are required.'
            });
        }

        // Validate monetary values
        const amounts = [originalPrice, discount, finalPrice];

        if (!amounts.every(Number.isSafeInteger)) {
            return res.status(400).json({
                success: false,
                message: 'Commercial amounts must be safe integers.'
            });
        }

        if (
            originalPrice <= 0 ||
            discount < 0 ||
            finalPrice <= 0 ||
            originalPrice - discount !== finalPrice
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid commercial terms. Original price minus discount must equal final price.'
            });
        }

        // Use the fixed Org1 Sales identity
        const { gateway } = getGateway('org1Sales');

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        // Create proposal with confidential transient data
        const proposal = contract.newProposal('AgreementProposal', {
            arguments: [
                String(equipmentId),
                String(purchaseOrderId)
            ],
            transientData: {
                commercialTerms: Buffer.from(JSON.stringify({
                    originalPrice,
                    discount,
                    finalPrice
                }))
            }
        });

        // Endorse the proposal
        const endorsedTransaction = await proposal.endorse();

        // Submit endorsed transaction to the ordering service
        const commit = await endorsedTransaction.submit();

        // Verify that the transaction committed successfully
        const status = await commit.getStatus();

        if (!status.successful) {
            throw new Error(
                `Agreement proposal transaction failed: ${status.code}`
            );
        }

        // Do not return or log confidential commercial terms
        res.status(200).json({
            success: true,
            message: 'Commercial agreement proposed successfully.',
            equipmentId,
            purchaseOrderId,
            agreementStatus: 'PROPOSED'
        });

    } catch (error) {
        console.error('Agreement proposal failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET public commercial agreement status
router.get('/:purchaseOrderId/status', async (req, res) => {
    try {
        const { purchaseOrderId } = req.params;

        // Use Org2 Procurement identity to read public agreement status
        const { gateway } = getGateway('org2Procurement');

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.evaluateTransaction(
            'GetCommercialAgreementStatus',
            String(purchaseOrderId)
        );

        const response = Buffer.from(result).toString('utf8');

        res.status(200).json({
            success: true,
            data: response ? JSON.parse(response) : null
        });

    } catch (error) {
        console.error('Agreement status query failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET confidential commercial agreement (Org1 Sales / Org2 Procurement)
router.get('/:purchaseOrderId', async (req, res) => {
    try {
        const { purchaseOrderId } = req.params;

        // Use the fixed Org2 Procurement identity
        const { gateway } = getGateway('org2Procurement');

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.evaluateTransaction(
            'ReadCommercialAgreement',
            String(purchaseOrderId)
        );

        const response = Buffer.from(result).toString('utf8');

        res.status(200).json({
            success: true,
            data: response ? JSON.parse(response) : null
        });

    } catch (error) {
        console.error('Commercial agreement query failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// POST accept commercial agreement (Org2 Procurement)
router.post('/accept', async (req, res) => {
    try {
        const { purchaseOrderId } = req.body;

        if (!purchaseOrderId) {
            return res.status(400).json({
                success: false,
                message: 'Purchase order ID is required.'
            });
        }

        // Use the fixed Org2 Procurement identity
        const { gateway } = getGateway('org2Procurement');

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.submitTransaction(
            'AgreementAcceptance',
            String(purchaseOrderId)
        );

        const response = Buffer.from(result).toString('utf8');

        res.status(200).json({
            success: true,
            message: 'Commercial agreement accepted successfully.',
            purchaseOrderId,
            data: response ? JSON.parse(response) : null
        });

    } catch (error) {
        console.error('Agreement acceptance failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


export default router;

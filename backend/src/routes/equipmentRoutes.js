
import express from 'express';
import { gateway, getGateway } from '../fabric/gateway.js';

const router = express.Router();

// POST register new equipment (Org1 Sales)
router.post('/', async (req, res) => {
    try {
        const {
            equipmentId,
            name,
            manufacturer,
            serialNumber,
            manufacturingYear
        } = req.body;

        // Basic request validation
        if (
            !equipmentId ||
            !name ||
            !manufacturer ||
            !serialNumber ||
            manufacturingYear === undefined ||
            manufacturingYear === null
        ) {
            return res.status(400).json({
                success: false,
                message: 'All equipment fields are required.'
            });
        }

        const year = Number(manufacturingYear);

        if (!Number.isInteger(year)) {
            return res.status(400).json({
                success: false,
                message: 'Manufacturing year must be an integer.'
            });
        }

        // Always use the fixed Org1 Sales identity
        const { gateway: salesGateway } = getGateway('org1Sales');

        const network = salesGateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.submitTransaction(
            'RegisterEquipment',
            String(equipmentId),
            String(name),
            String(manufacturer),
            String(serialNumber),
            String(year)
        );

        const response = Buffer.from(result).toString('utf8');

        res.status(201).json({
            success: true,
            message: 'Equipment registered successfully.',
            data: response ? JSON.parse(response) : null
        });

    } catch (error) {
        console.error('Equipment registration failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET all equipment
router.get('/', async (req, res) => {
    try {
        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.evaluateTransaction(
            'GetAllEquipment'
        );

        const equipment = JSON.parse(
            Buffer.from(result).toString('utf8')
        );

        res.status(200).json({
            success: true,
            count: equipment.length,
            data: equipment
        });

    } catch (error) {
        console.error('Get all equipment failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET equipment transaction history
router.get('/:equipmentId/history', async (req, res) => {
    try {
        const { equipmentId } = req.params;

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.evaluateTransaction(
            'GetEquipmentHistory',
            equipmentId
        );

        const history = JSON.parse(
            Buffer.from(result).toString('utf8')
        );

        res.status(200).json({
            success: true,
            data: history
        });

    } catch (error) {
        console.error('Equipment history query failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// GET equipment by ID
router.get('/:equipmentId', async (req, res) => {
    try {
        const { equipmentId } = req.params;

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.evaluateTransaction(
            'GetEquipment',
            equipmentId
        );

        const equipment = JSON.parse(
            Buffer.from(result).toString('utf8')
        );

        res.status(200).json({
            success: true,
            data: equipment
        });

    } catch (error) {
        console.error('Equipment query failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;

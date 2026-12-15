
import express from 'express';
import { gateway } from '../fabric/gateway.js';

const router = express.Router();

// GET balance of an organisation
router.get('/balance/:account', async (req, res) => {
    try {
        const { account } = req.params;

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('industrialcoin');

        const result = await contract.evaluateTransaction(
            'BalanceOf',
            account
        );

        const balance = Buffer.from(result).toString('utf8');

        res.status(200).json({
            success: true,
            account,
            balance,
            token: 'IDC',
            inrValue: balance
        });

    } catch (error) {
        console.error('Token balance query failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// GET total token supply
router.get('/supply', async (req, res) => {
    try {
        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('industrialcoin');

        const result = await contract.evaluateTransaction(
            'TotalSupply'
        );

        const totalSupply = Buffer.from(result).toString('utf8');

        res.status(200).json({
            success: true,
            totalSupply,
            token: 'IDC'
        });

    } catch (error) {
        console.error('Token supply query failed:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

export default router;

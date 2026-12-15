
import {
    getGateway,
    closeAllGateways
} from '../fabric/gateway.js';

const identities = [
    'org1Sales',
    'org1Logistics',
    'org2Procurement',
    'org2Finance',
    'org3QA',
    'org3Audit'
];

try {
    for (const identityName of identities) {
        console.log(`\nTesting ${identityName}...`);

        const { gateway } = getGateway(identityName);

        const network = gateway.getNetwork('procurementchannel');
        const contract = network.getContract('procurement');

        const result = await contract.evaluateTransaction(
            'GetEquipment',
            'EQ-001'
        );

        const equipment = JSON.parse(
            Buffer.from(result).toString('utf8')
        );

        console.log(
            `SUCCESS: ${identityName} queried ${equipment.equipmentId}`
        );
    }

    console.log('\nAll six Fabric identities passed.');

} catch (error) {
    console.error('\nIdentity test failed:', error);

    process.exitCode = 1;

} finally {
    closeAllGateways();
}


import { client, gateway } from '../fabric/gateway.js';

try {
    const network = gateway.getNetwork('procurementchannel');

    const contract = network.getContract('procurement');

    console.log('Connected to procurementchannel');
    console.log('Querying EQ-001...\n');

    const result = await contract.evaluateTransaction(
        'GetEquipment',
        'EQ-001'
    );

    const rawResult = Buffer.from(result).toString('utf8');

    const equipment = JSON.parse(rawResult);

    console.log('Equipment retrieved successfully:');
    console.log(JSON.stringify(equipment, null, 2));

} catch (error) {
    console.error('Equipment query failed:', error);
} finally {
    gateway.close();
    client.close();
}
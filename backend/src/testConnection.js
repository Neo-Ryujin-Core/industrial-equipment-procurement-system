
import { client, gateway } from './fabric/gateway.js';

try {
    await new Promise((resolve, reject) => {
        client.waitForReady(
            Date.now() + 10000,
            error => {
                if (error) reject(error);
                else resolve();
            }
        );
    });

    console.log('Successfully connected to the Org1 peer!');
} catch (error) {
    console.error('Fabric connection failed:', error);
} finally {
    gateway.close();
    client.close();
}




// import { gateway, client } from './gateway.js';

// try {
//     const network = gateway.getNetwork('procurementchannel');

//     console.log('Successfully connected to Fabric Gateway!');
//     console.log('Channel:', network);

// } catch (error) {
//     console.error('Fabric Gateway connection failed:', error);
// } finally {
//     gateway.close();
//     client.close();
// }

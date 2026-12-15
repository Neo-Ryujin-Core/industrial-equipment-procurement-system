
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { connect, hash, signers } from '@hyperledger/fabric-gateway';
import * as grpc from '@grpc/grpc-js';

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);

const PROJECT_ROOT = path.resolve(currentDirectory, '../../..');

const TEST_NETWORK = path.join(
    PROJECT_ROOT,
    'fabric-samples',
    'test-network'
);

// Fixed mapping: API callers cannot supply arbitrary certificate paths.
const IDENTITIES = {
    org1Sales: {
        mspId: 'Org1MSP',
        org: 'org1',
        user: 'Sales@org1.example.com',
        port: 7051
    },

    org1Logistics: {
        mspId: 'Org1MSP',
        org: 'org1',
        user: 'Logistics@org1.example.com',
        port: 7051
    },

    org2Procurement: {
        mspId: 'Org2MSP',
        org: 'org2',
        user: 'Procurement@org2.example.com',
        port: 9051
    },

    org2Finance: {
        mspId: 'Org2MSP',
        org: 'org2',
        user: 'Finance@org2.example.com',
        port: 9051
    },

    org3QA: {
        mspId: 'Org3MSP',
        org: 'org3',
        user: 'QA@org3.example.com',
        port: 11051
    },

    org3Audit: {
        mspId: 'Org3MSP',
        org: 'org3',
        user: 'Audit@org3.example.com',
        port: 11051
    }
};

// Cache Gateway connections so we don't repeatedly create them.
const gatewayConnections = new Map();

function getGateway(identityName) {
    if (!Object.hasOwn(IDENTITIES, identityName)) {
        throw new Error(`Unknown Fabric identity: ${identityName}`);
    }

    if (gatewayConnections.has(identityName)) {
        return gatewayConnections.get(identityName);
    }

    const config = IDENTITIES[identityName];

    const orgDirectory = path.join(
        TEST_NETWORK,
        'organizations',
        'peerOrganizations',
        `${config.org}.example.com`
    );

    const mspDirectory = path.join(
        orgDirectory,
        'users',
        config.user,
        'msp'
    );

    // Enrollment certificate
    const credentials = fs.readFileSync(
        path.join(mspDirectory, 'signcerts', 'cert.pem')
    );

    // Locate private key
    const privateKeyDirectory = path.join(
        mspDirectory,
        'keystore'
    );

    const privateKeyFiles = fs.readdirSync(privateKeyDirectory)
        .filter(file => file.endsWith('_sk'));

    if (privateKeyFiles.length !== 1) {
        throw new Error(
            `Expected exactly one private key for ${identityName}`
        );
    }

    const privateKeyPem = fs.readFileSync(
        path.join(privateKeyDirectory, privateKeyFiles[0])
    );

    const privateKey = crypto.createPrivateKey(privateKeyPem);
    const signer = signers.newPrivateKeySigner(privateKey);

    // Peer TLS certificate
    const peerHost = `peer0.${config.org}.example.com`;

    const tlsCertificate = fs.readFileSync(
        path.join(
            orgDirectory,
            'peers',
            peerHost,
            'tls',
            'ca.crt'
        )
    );

    const tlsCredentials = grpc.credentials.createSsl(
        tlsCertificate
    );

    const client = new grpc.Client(
        `localhost:${config.port}`,
        tlsCredentials,
        {
            'grpc.ssl_target_name_override': peerHost,
            'grpc.default_authority': peerHost
        }
    );

    const gateway = connect({
        client,
        identity: {
            mspId: config.mspId,
            credentials
        },
        signer,
        hash: hash.sha256
    });

    const connection = { gateway, client };

    gatewayConnections.set(identityName, connection);

    console.log(`Fabric Gateway connected: ${identityName}`);

    return connection;
}

// Keep the original Org1 Sales connection for existing read APIs.
const { gateway, client } = getGateway('org1Sales');

// Close every cached connection when the server shuts down.
function closeAllGateways() {
    for (const { gateway, client } of gatewayConnections.values()) {
        gateway.close();
        client.close();
    }

    gatewayConnections.clear();
}

export {
    gateway,
    client,
    getGateway,
    closeAllGateways
};

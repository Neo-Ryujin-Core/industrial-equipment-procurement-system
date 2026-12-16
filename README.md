# Industrial Equipment Procurement and Payment System

A full-stack blockchain-based procurement and payment application built using **Hyperledger Fabric**, **Node.js**, and **React**. The system enables equipment suppliers, manufacturers, and inspection agencies to participate in a transparent procurement workflow with confidential commercial agreements and blockchain-based token payments.

## Features

- Equipment registration and tracking.
- Purchase order creation and management.
- Confidential commercial agreements using Hyperledger Fabric Private Data Collections (PDC).
- Equipment dispatch and quality inspection.
- Inspection approval and rejection.
- IndustrialCoin (IDC) token payments.
- Automatic ownership transfer after successful payment.
- Role-based transaction authorization through Fabric identities.
- Transaction history and ledger queries.
- Three-organization network architecture.

## Technology Stack

| Component | Technology |
|---|---|
| Blockchain | Hyperledger Fabric 2.5.16 |
| Certificate Authority | Hyperledger Fabric CA |
| Smart Contracts | JavaScript Chaincode |
| Backend | Node.js, Express.js |
| Fabric Integration | Hyperledger Fabric Gateway SDK |
| Frontend | React.js, Vite |
| Token | IndustrialCoin (IDC) |
| Development Environment | Ubuntu on WSL, VS Code, Docker Desktop |

## Project Structure

```text
student-assignment/
├── backend/
│   ├── src/
│   │   ├── fabric/
│   │   ├── routes/
│   │   └── tests/
│   └── package.json
│
├── chaincode/
│   ├── procurement/
│   │   ├── procurement.js
│   │   ├── collections_config.json
│   │   └── package.json
│   │
│   └── industrialcoin/
│       ├── industrialcoin.js
│       └── package.json
│
├── frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── install-fabric.sh
├── .gitignore
└── README.md
```

## Network Architecture

The application uses three organizations:

| Organization | Responsibility |
|---|---|
| Org1 – Equipment Supplier | Equipment registration, commercial agreement proposal and dispatch |
| Org2 – Manufacturing Company | Purchase order creation, agreement acceptance and payment |
| Org3 – Inspection Agency | Equipment quality inspection and transaction auditing |

The network uses the `procurementchannel` channel.

## Prerequisites

Install the following before setting up the project:

- Ubuntu 22.04 or compatible Linux environment.
- Docker Desktop with WSL integration enabled.
- Node.js and npm.
- Git.
- Hyperledger Fabric binaries and Fabric CA binaries.

The project was developed and tested using Hyperledger Fabric 2.5.16 and Fabric CA 1.5.17.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/Neo-Ryujin-Core/industrial-equipment-procurement-system.git
cd student-assignment
```

### 2. Install Hyperledger Fabric samples and binaries

The generated Fabric network files, identities and certificates are intentionally excluded from this repository.

Run the provided installation script:

```bash
chmod +x install-fabric.sh
./install-fabric.sh
```

Follow the installation script prompts and ensure the Fabric binaries and samples are installed successfully.

### 3. Start the Fabric network

Navigate to the Fabric test network:

```bash
cd ~/student-assignment/fabric-samples/test-network
```

Start the network with Certificate Authorities and create the procurement channel:

```bash
./network.sh up createChannel -ca -c procurementchannel
```

This starts Org1, Org2, the ordering service and their Certificate Authorities.

### 4. Deploy Procurement Chaincode

Deploy the procurement chaincode from the test-network directory:

```bash
./network.sh deployCC \
  -ccn procurement \
  -ccp ../../chaincode/procurement \
  -ccl javascript \
  -c procurementchannel \
  -cccg ../../chaincode/procurement/collections_config.json
```

### 5. Deploy IndustrialCoin Chaincode

Deploy the token chaincode:

```bash
./network.sh deployCC \
  -ccn industrialcoin \
  -ccp ../../chaincode/industrialcoin \
  -ccl javascript \
  -c procurementchannel
```

### 6. Add Org3 to the network

After Org1 and Org2 are running and the channel is created, add Org3:

```bash
cd ~/student-assignment/fabric-samples/test-network/addOrg3
./addOrg3.sh up -c procurementchannel -ca
```

Org3 joins the existing channel and can access the public ledger data without recreating the network.

The procurement chaincode must also be installed and approved for Org3 according to the Fabric chaincode lifecycle process.

## Backend Setup

Open a new terminal:

```bash
cd ~/student-assignment/backend
npm install
```

Start the backend:

```bash
node src/server.js
```

The Express server runs at:

```text
http://localhost:3000
```

The backend connects to Fabric peers using the enrolled organization identities and Fabric Gateway SDK.

**Important:** The backend requires the generated Fabric organization certificates and private keys at the expected paths. These are created during network and identity setup and are not included in this repository.

## Frontend Setup

Open another terminal:

```bash
cd ~/student-assignment/frontend
npm install
npm run dev
```

Open the application in your browser:

```text
http://localhost:5173
```

## Procurement Workflow

The application implements the following end-to-end workflow:

1. **Equipment Registration:** Org1 Sales registers equipment on the blockchain.
2. **Purchase Order Creation:** Org2 Procurement selects available equipment and creates a purchase order.
3. **Commercial Agreement Proposal:** Org1 Sales proposes the original price, discount and final price.
4. **Agreement Acceptance:** Org2 Procurement retrieves and reviews the confidential commercial terms before accepting the agreement.
5. **Equipment Dispatch:** Org1 Logistics dispatches the equipment after agreement acceptance.
6. **Quality Inspection:** Org3 QA inspects the dispatched equipment and records an approval or rejection.
7. **Payment Settlement:** Org2 Finance settles payment only after inspection approval.
8. **Ownership Transfer:** After successful payment, equipment ownership is transferred to Org2.

Rejected inspections prevent payment and ownership transfer.

## IndustrialCoin (IDC)

The system uses an ERC-20-style token implemented as a separate Fabric chaincode.

Supported operations include:

- Initialize token supply.
- Mint tokens.
- Check account balances.
- Transfer tokens.
- Approve allowances.
- Check allowances.
- Transfer tokens using `TransferFrom`.
- Burn tokens.
- Query total supply.

For the demonstration:

- Initial supply: 3,000,000 IDC.
- Manufacturer allocation: 3,000,000 IDC.
- Initial supplier allocation: 0 IDC.
- Token value: 1 IDC = INR 1.

Successful procurement payments transfer the agreed IDC amount from Org2 to Org1.

## Private Data Collection

Commercial agreements are stored using a Hyperledger Fabric Private Data Collection.

- Original price, discount and final price are stored privately.
- Org1 and Org2 are authorized to access the commercial agreement.
- Org3 cannot read the confidential agreement.
- Public ledger records contain agreement references and status, rather than the private commercial terms.

The IndustrialCoin chaincode emits public token transfer events containing transfer amounts. Therefore, although the commercial agreement is private, token transfer amounts may be visible to channel members.

## User Roles

| Identity | Organization | Permissions |
|---|---|---|
| Org1 Sales | Org1 | Register equipment and propose agreements |
| Org1 Logistics | Org1 | Dispatch equipment |
| Org2 Procurement | Org2 | Create purchase orders and accept agreements |
| Org2 Finance | Org2 | Settle approved payments |
| Org3 Quality Assurance | Org3 | Approve or reject inspections |
| Org3 Audit | Org3 | Review equipment transaction history |

The frontend provides a role selector for demonstrating the different organizational responsibilities.

## Security and Validation

The chaincodes enforce:

- Organization and role-based authorization.
- Confidential agreement access restrictions.
- Payment only after inspection approval.
- Prevention of duplicate payments.
- Insufficient balance validation.
- Ownership transfer only after successful payment.
- Prevention of unauthorized equipment registration and token operations.

## Development Environment

Developed using:

- Windows with WSL Ubuntu.
- Visual Studio Code.
- Docker Desktop.
- Hyperledger Fabric test network.

---

**Note:** This project was developed as an assignment implementation of a multi-organization blockchain-based procurement and payment workflow. The current backend uses predefined Fabric identities for demonstration purposes and should be extended with proper application authentication and authorization before production deployment.

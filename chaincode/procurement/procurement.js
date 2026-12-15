
'use strict';

const { Contract } = require('fabric-contract-api');

class ProcurementContract extends Contract {

    // =========================================================
    // 1. INTERNAL HELPER FUNCTIONS
    // =========================================================

    // Verify the caller's organisation and role.
    _requireRole(ctx, expectedMSP, expectedRole) {
        const clientIdentity = ctx.clientIdentity;

        const mspId = clientIdentity.getMSPID();
        const role = clientIdentity.getAttributeValue('role');

        if (mspId !== expectedMSP) {
            throw new Error(
                `Access denied: Only ${expectedMSP} can perform this operation`
            );
        }

        if (role !== expectedRole) {
            throw new Error(
                `Access denied: Required role is ${expectedRole}`
            );
        }
    }

    // Create the composite key for equipment.
    _equipmentKey(ctx, equipmentId) {
        return ctx.stub.createCompositeKey(
            'EQUIPMENT',
            [equipmentId]
        );
    }

    // Create the composite key for purchase orders.
    _purchaseOrderKey(ctx, purchaseOrderId) {
        return ctx.stub.createCompositeKey(
            'PURCHASE_ORDER',
            [purchaseOrderId]
        );
    }

    // Convert a JavaScript object into a Buffer for ledger storage.
    _toBuffer(value) {
        return Buffer.from(JSON.stringify(value));
    }

    // Retrieve and parse a JSON record from the public ledger.
    async _getJSON(ctx, key, recordName) {
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`${recordName} does not exist`);
        }

        return JSON.parse(data.toString('utf8'));
    }

    // Retrieve equipment using its ID.
    async _getEquipment(ctx, equipmentId) {
        const key = this._equipmentKey(ctx, equipmentId);

        return this._getJSON(
            ctx,
            key,
            `Equipment ${equipmentId}`
        );
    }

    // Retrieve a purchase order using its ID.
    async _getPurchaseOrder(ctx, purchaseOrderId) {
        const key = this._purchaseOrderKey(ctx, purchaseOrderId);

        return this._getJSON(
            ctx,
            key,
            `Purchase order ${purchaseOrderId}`
        );
    }

    // Save a JSON object to the public ledger.
    async _saveJSON(ctx, key, value) {
        await ctx.stub.putState(
            key,
            this._toBuffer(value)
        );
    }

    // Save equipment to the public ledger.
    async _saveEquipment(ctx, equipmentId, equipment) {
        const key = this._equipmentKey(ctx, equipmentId);

        await this._saveJSON(ctx, key, equipment);
    }

    // Save a purchase order to the public ledger.
    async _savePurchaseOrder(ctx, purchaseOrderId, purchaseOrder) {
        const key = this._purchaseOrderKey(ctx, purchaseOrderId);

        await this._saveJSON(ctx, key, purchaseOrder);
    }

    // =========================================================
    // 2. EQUIPMENT TRANSACTIONS
    // =========================================================

    // Register new equipment. Org1 Sales only.
    async RegisterEquipment(
        ctx,
        equipmentId,
        name,
        manufacturer,
        serialNumber,
        manufacturingYear
    ) {
        this._requireRole(ctx, 'Org1MSP', 'sales');

        // Validate required fields.
        if (
            !equipmentId ||
            !name ||
            !manufacturer ||
            !serialNumber ||
            !manufacturingYear
        ) {
            throw new Error('All equipment fields are required');
        }

        if (!/^[A-Za-z0-9_-]+$/.test(equipmentId)) {
            throw new Error('Invalid equipment ID format');
        }

        const year = Number(manufacturingYear);

        if (
            !Number.isInteger(year) ||
            year < 1900 ||
            year > 2100
        ) {
            throw new Error('Invalid manufacturing year');
        }

        const equipmentKey = this._equipmentKey(ctx, equipmentId);

        // Prevent duplicate registration.
        const existingEquipment = await ctx.stub.getState(equipmentKey);

        if (existingEquipment && existingEquipment.length > 0) {
            throw new Error(
                `Equipment ${equipmentId} is already registered`
            );
        }

        const equipment = {
            docType: 'equipment',
            equipmentId,
            name,
            manufacturer,
            serialNumber,
            manufacturingYear: year,
            owner: 'Org1MSP',
            status: 'REGISTERED',
            registeredBy: ctx.clientIdentity.getID(),
            registeredAt: ctx.stub.getTxTimestamp().seconds.toString()
        };

        await this._saveEquipment(ctx, equipmentId, equipment);

        ctx.stub.setEvent(
            'EquipmentRegistered',
            this._toBuffer({
                equipmentId,
                owner: equipment.owner,
                status: equipment.status
            })
        );

        return JSON.stringify(equipment);
    }

    // Retrieve one equipment record.
    async GetEquipment(ctx, equipmentId) {
        const equipment = await this._getEquipment(ctx, equipmentId);

        return JSON.stringify(equipment);
    }

    // Retrieve all equipment records.
    async GetAllEquipment(ctx) {
        const iterator = await ctx.stub.getStateByPartialCompositeKey(
            'EQUIPMENT',
            []
        );

        const equipmentList = [];

        try {
            while (true) {
                const result = await iterator.next();

                if (result.value && result.value.value) {
                    const equipment = JSON.parse(
                        result.value.value.toString('utf8')
                    );

                    equipmentList.push(equipment);
                }

                if (result.done) {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return JSON.stringify(equipmentList);
    }

    // Retrieve the ledger history of an equipment record.
    async GetEquipmentHistory(ctx, equipmentId) {
        const equipmentKey = this._equipmentKey(ctx, equipmentId);

        const iterator = await ctx.stub.getHistoryForKey(equipmentKey);

        const history = [];

        try {
            while (true) {
                const result = await iterator.next();

                if (result.value) {
                    const record = {
                        transactionId: result.value.txId,
                        timestamp: {
                            seconds: result.value.timestamp.seconds.toString(),
                            nanos: result.value.timestamp.nanos
                        },
                        isDelete: result.value.isDelete,
                        value: result.value.value
                            ? JSON.parse(result.value.value.toString('utf8'))
                            : null
                    };

                    history.push(record);
                }

                if (result.done) {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return JSON.stringify(history);
    }

    // =========================================================
    // 3. COMMERCIAL AGREEMENT
    // =========================================================

    // ---------------------------------------------------------
    // Propose commercial terms. Org1 Sales only.
    // ---------------------------------------------------------
    async AgreementProposal(ctx, equipmentId, purchaseOrderId) {

        // Only Org1 Sales can propose commercial terms.
        this._requireRole(ctx, 'Org1MSP', 'sales');

        if (!equipmentId || !purchaseOrderId) {
            throw new Error(
                'Equipment ID and purchase order ID are required'
            );
        }

        // Read confidential terms from transient data.
        const transientData = ctx.stub.getTransient();
        const agreementBytes = transientData.get('commercialTerms');

        if (!agreementBytes || agreementBytes.length === 0) {
            throw new Error(
                'Commercial terms must be supplied through transient data'
            );
        }

        let agreementInput;

        try {
            agreementInput = JSON.parse(
                agreementBytes.toString('utf8')
            );
        } catch (error) {
            throw new Error('Invalid commercial terms JSON');
        }

        if (
            !agreementInput ||
            typeof agreementInput !== 'object' ||
            Array.isArray(agreementInput)
        ) {
            throw new Error('Commercial terms must be a valid JSON object');
        }

        // Validate commercial values.
        const originalPrice = Number(agreementInput.originalPrice);
        const discount = Number(agreementInput.discount);
        const finalPrice = Number(agreementInput.finalPrice);

        if (
            !Number.isSafeInteger(originalPrice) ||
            !Number.isSafeInteger(discount) ||
            !Number.isSafeInteger(finalPrice) ||
            originalPrice <= 0 ||
            discount < 0 ||
            finalPrice <= 0 ||
            originalPrice - discount !== finalPrice
        ) {
            throw new Error('Invalid commercial agreement values');
        }

        // Retrieve equipment and purchase order.
        const equipment = await this._getEquipment(ctx, equipmentId);

        const purchaseOrder = await this._getPurchaseOrder(
            ctx,
            purchaseOrderId
        );

        // Verify that the PO belongs to this equipment.
        if (purchaseOrder.equipmentId !== equipmentId) {
            throw new Error(
                'Purchase order does not belong to this equipment'
            );
        }

        // Verify the equipment and PO are ready for agreement.
        if (
            equipment.status !== 'REGISTERED' ||
            purchaseOrder.status !== 'CREATED' ||
            equipment.activePurchaseOrderId !== purchaseOrderId
        ) {
            throw new Error(
                'Commercial terms can only be proposed for an active new purchase order'
            );
        }

        // Create agreement keys.
        const agreementKey = `AGREEMENT_${purchaseOrderId}`;
        const referenceKey = `AGREEMENT_REF_${purchaseOrderId}`;

        // Prevent an existing private agreement from being overwritten.
        const existingAgreement = await ctx.stub.getPrivateData(
            'commercialTermsCollection',
            agreementKey
        );

        if (existingAgreement && existingAgreement.length > 0) {
            throw new Error(
                'A commercial agreement proposal already exists'
            );
        }

        // Prevent duplicate public references.
        const existingReference = await ctx.stub.getState(referenceKey);

        if (existingReference && existingReference.length > 0) {
            throw new Error(
                'Commercial agreement reference already exists'
            );
        }

        const timestamp = ctx.stub.getTxTimestamp().seconds.toString();

        // Store confidential agreement details privately.
        const privateAgreement = {
            equipmentId,
            purchaseOrderId,

            originalPrice,
            discount,
            finalPrice,
            currency: 'IDC',

            agreementStatus: 'PROPOSED',

            proposedBy: 'Org1MSP',
            proposedAt: timestamp,

            acceptedBy: null,
            acceptedAt: null
        };

        await ctx.stub.putPrivateData(
            'commercialTermsCollection',
            agreementKey,
            this._toBuffer(privateAgreement)
        );

        // Store only non-confidential information publicly.
        const publicReference = {
            equipmentId,
            purchaseOrderId,
            agreementStatus: 'PROPOSED',
            proposedBy: 'Org1MSP',
            proposedAt: timestamp
        };

        await ctx.stub.putState(
            referenceKey,
            this._toBuffer(publicReference)
        );

        ctx.stub.setEvent(
            'AgreementProposed',
            this._toBuffer(publicReference)
        );

        return JSON.stringify(publicReference);
    }

    // ---------------------------------------------------------
    // Accept the commercial agreement. Org2 Procurement only.
    // ---------------------------------------------------------
    async AgreementAcceptance(ctx, purchaseOrderId) {

        // Only Org2 Procurement can accept the proposal.
        this._requireRole(ctx, 'Org2MSP', 'procurement');

        if (!purchaseOrderId) {
            throw new Error('Purchase order ID is required');
        }

        const agreementKey = `AGREEMENT_${purchaseOrderId}`;
        const referenceKey = `AGREEMENT_REF_${purchaseOrderId}`;

        // Retrieve the public agreement reference.
        const referenceBytes = await ctx.stub.getState(referenceKey);

        if (!referenceBytes || referenceBytes.length === 0) {
            throw new Error('Agreement proposal does not exist');
        }

        const publicReference = JSON.parse(
            referenceBytes.toString('utf8')
        );

        // Only proposals can be accepted.
        if (publicReference.agreementStatus !== 'PROPOSED') {
            throw new Error(
                'Agreement is not in PROPOSED status or has already been accepted'
            );
        }

        // Retrieve the private agreement.
        const agreementBytes = await ctx.stub.getPrivateData(
            'commercialTermsCollection',
            agreementKey
        );

        if (!agreementBytes || agreementBytes.length === 0) {
            throw new Error('Private agreement details not found');
        }

        const privateAgreement = JSON.parse(
            agreementBytes.toString('utf8')
        );

        // Verify that the private and public records match.
        if (
            privateAgreement.purchaseOrderId !== purchaseOrderId ||
            privateAgreement.equipmentId !== publicReference.equipmentId ||
            privateAgreement.agreementStatus !== 'PROPOSED' ||
            privateAgreement.proposedBy !== 'Org1MSP'
        ) {
            throw new Error(
                'Invalid or inconsistent agreement proposal'
            );
        }

        // Verify that the purchase order and equipment are still valid.
        const equipment = await this._getEquipment(
            ctx,
            publicReference.equipmentId
        );

        const purchaseOrder = await this._getPurchaseOrder(
            ctx,
            purchaseOrderId
        );

        if (
            purchaseOrder.equipmentId !== publicReference.equipmentId ||
            equipment.activePurchaseOrderId !== purchaseOrderId ||
            equipment.status !== 'REGISTERED' ||
            purchaseOrder.status !== 'CREATED'
        ) {
            throw new Error(
                'Purchase order is no longer eligible for agreement acceptance'
            );
        }

        const timestamp = ctx.stub.getTxTimestamp().seconds.toString();

        // Update the private agreement.
        privateAgreement.agreementStatus = 'AGREED';
        privateAgreement.acceptedBy = 'Org2MSP';
        privateAgreement.acceptedAt = timestamp;

        await ctx.stub.putPrivateData(
            'commercialTermsCollection',
            agreementKey,
            this._toBuffer(privateAgreement)
        );

        // Update the public reference without exposing prices.
        publicReference.agreementStatus = 'AGREED';
        publicReference.acceptedBy = 'Org2MSP';
        publicReference.acceptedAt = timestamp;

        await ctx.stub.putState(
            referenceKey,
            this._toBuffer(publicReference)
        );

        ctx.stub.setEvent(
            'AgreementAccepted',
            this._toBuffer(publicReference)
        );

        return JSON.stringify(publicReference);
    }

    async ReadCommercialAgreement(ctx, purchaseOrderId) {
        const mspId = ctx.clientIdentity.getMSPID();

        if (mspId !== 'Org1MSP' && mspId !== 'Org2MSP') {
            throw new Error(
                'Access denied: Commercial agreement is confidential'
            );
        }

        const agreementKey = `AGREEMENT_${purchaseOrderId}`;

        const agreement = await ctx.stub.getPrivateData(
            'commercialTermsCollection',
            agreementKey
        );

        if (!agreement || agreement.length === 0) {
            throw new Error('Commercial agreement not found');
        }

        return agreement.toString('utf8');
    }

    // =========================================================
    // 4. PURCHASE ORDER
    // =========================================================

    // Create a purchase order. Org2 Procurement only.
    async CreatePurchaseOrder(ctx, purchaseOrderId, equipmentId) {
        this._requireRole(ctx, 'Org2MSP', 'procurement');

        if (!purchaseOrderId || !equipmentId) {
            throw new Error(
                'Purchase order ID and equipment ID are required'
            );
        }

        if (!/^[A-Za-z0-9_-]+$/.test(purchaseOrderId)) {
            throw new Error('Invalid purchase order ID format');
        }

        // Retrieve equipment using helper.
        const equipment = await this._getEquipment(ctx, equipmentId);

        if (equipment.status !== 'REGISTERED') {
            throw new Error(
                'Equipment is not available for a new purchase order'
            );
        }

        if (equipment.activePurchaseOrderId) {
            throw new Error(
                'Equipment already has an active purchase order'
            );
        }

        // Prevent duplicate purchase orders.
        const poKey = this._purchaseOrderKey(ctx, purchaseOrderId);

        const existingPO = await ctx.stub.getState(poKey);

        if (existingPO && existingPO.length > 0) {
            throw new Error(
                `Purchase order ${purchaseOrderId} already exists`
            );
        }

        const purchaseOrder = {
            docType: 'purchaseOrder',
            purchaseOrderId,
            equipmentId,
            buyer: 'Org2MSP',
            seller: 'Org1MSP',
            status: 'CREATED',
            paymentStatus: 'UNPAID',
            createdAt: ctx.stub.getTxTimestamp().seconds.toString()
        };

        equipment.activePurchaseOrderId = purchaseOrderId;

        // Save both updated records.
        await this._saveEquipment(ctx, equipmentId, equipment);

        await this._savePurchaseOrder(
            ctx,
            purchaseOrderId,
            purchaseOrder
        );

        ctx.stub.setEvent(
            'PurchaseOrderCreated',
            this._toBuffer({
                purchaseOrderId,
                equipmentId,
                buyer: 'Org2MSP',
                seller: 'Org1MSP'
            })
        );

        return JSON.stringify(purchaseOrder);
    }

    // Retrieve a purchase order. Available to channel members.
    async GetPurchaseOrder(ctx, purchaseOrderId) {
        const purchaseOrder = await this._getPurchaseOrder(
            ctx,
            purchaseOrderId
        );

        return JSON.stringify(purchaseOrder);
    }

        // =========================================================
    // 5. PROCUREMENT WORKFLOW
    // =========================================================

    // Dispatch equipment. Org1 Logistics only.
    async DispatchEquipment(ctx, equipmentId, purchaseOrderId) {
        this._requireRole(ctx, 'Org1MSP', 'logistics');

        const equipment = await this._getEquipment(ctx, equipmentId);

        const purchaseOrder = await this._getPurchaseOrder(
            ctx,
            purchaseOrderId
        );

        if (purchaseOrder.equipmentId !== equipmentId) {
            throw new Error(
                'Purchase order does not belong to this equipment'
            );
        }

        if (purchaseOrder.status !== 'CREATED') {
            throw new Error(
                'Purchase order is not ready for dispatch'
            );
        }

        if (equipment.status !== 'REGISTERED') {
            throw new Error(
                'Equipment is not available for dispatch'
            );
        }

        // Ensure commercial terms have been agreed.
        // Ensure both parties have completed the agreement.
        const agreementReferenceBytes = await ctx.stub.getState(
            `AGREEMENT_REF_${purchaseOrderId}`
        );

        if (!agreementReferenceBytes || agreementReferenceBytes.length === 0) {
            throw new Error('Commercial agreement does not exist');
        }

        const agreementReference = JSON.parse(
            agreementReferenceBytes.toString('utf8')
        );

        if (agreementReference.agreementStatus !== 'AGREED') {
            throw new Error(
                'Commercial agreement must be accepted before dispatch'
            );
        }

        equipment.status = 'DISPATCHED';
        equipment.dispatchedAt =
            ctx.stub.getTxTimestamp().seconds.toString();

        purchaseOrder.status = 'DISPATCHED';

        await this._saveEquipment(ctx, equipmentId, equipment);

        await this._savePurchaseOrder(
            ctx,
            purchaseOrderId,
            purchaseOrder
        );

        ctx.stub.setEvent(
            'EquipmentDispatched',
            this._toBuffer({
                equipmentId,
                purchaseOrderId,
                status: 'DISPATCHED'
            })
        );

        return JSON.stringify({
            equipmentId,
            purchaseOrderId,
            status: 'DISPATCHED'
        });
    }

    // Record equipment inspection. Org3 Quality Assurance only.
    async RecordInspection(
        ctx,
        equipmentId,
        purchaseOrderId,
        result,
        remarks
    ) {
        this._requireRole(ctx, 'Org3MSP', 'qualityAssurance');

        if (!['APPROVED', 'REJECTED'].includes(result)) {
            throw new Error(
                'Inspection result must be APPROVED or REJECTED'
            );
        }

        const equipment = await this._getEquipment(ctx, equipmentId);

        const purchaseOrder = await this._getPurchaseOrder(
            ctx,
            purchaseOrderId
        );

        if (purchaseOrder.equipmentId !== equipmentId) {
            throw new Error(
                'Purchase order does not belong to this equipment'
            );
        }

        // Inspection is permitted only after dispatch.
        if (
            equipment.status !== 'DISPATCHED' ||
            purchaseOrder.status !== 'DISPATCHED'
        ) {
            throw new Error(
                'Equipment must be dispatched before inspection'
            );
        }

        // Prevent duplicate inspection.
        const inspectionKey = `INSPECTION_${purchaseOrderId}`;

        const existingInspection = await ctx.stub.getState(
            inspectionKey
        );

        if (existingInspection && existingInspection.length > 0) {
            throw new Error(
                'Inspection has already been recorded'
            );
        }

        const inspection = {
            docType: 'inspection',
            equipmentId,
            purchaseOrderId,
            result,
            remarks: remarks || '',
            inspectedBy: ctx.clientIdentity.getID(),
            inspectedAt: ctx.stub.getTxTimestamp().seconds.toString()
        };

        // Store inspection as public channel data.
        await ctx.stub.putState(
            inspectionKey,
            this._toBuffer(inspection)
        );

        equipment.status = result === 'APPROVED'
            ? 'INSPECTION_APPROVED'
            : 'INSPECTION_REJECTED';

        purchaseOrder.status = result === 'APPROVED'
            ? 'INSPECTION_APPROVED'
            : 'INSPECTION_REJECTED';

        await this._saveEquipment(ctx, equipmentId, equipment);

        await this._savePurchaseOrder(
            ctx,
            purchaseOrderId,
            purchaseOrder
        );

        ctx.stub.setEvent(
            'InspectionRecorded',
            this._toBuffer({
                equipmentId,
                purchaseOrderId,
                result
            })
        );

        return JSON.stringify(inspection);
    }

    // Settle payment and transfer equipment ownership.
    // Org2 Finance only.
    async SettlePaymentAndTransferOwnership(
        ctx,
        equipmentId,
        purchaseOrderId
    ) {
        this._requireRole(ctx, 'Org2MSP', 'finance');

        const equipment = await this._getEquipment(ctx, equipmentId);

        const purchaseOrder = await this._getPurchaseOrder(
            ctx,
            purchaseOrderId
        );

        if (purchaseOrder.equipmentId !== equipmentId) {
            throw new Error(
                'Purchase order does not belong to this equipment'
            );
        }

        // Payment is allowed only after successful inspection.
        if (
            equipment.status !== 'INSPECTION_APPROVED' ||
            purchaseOrder.status !== 'INSPECTION_APPROVED'
        ) {
            throw new Error(
                'Payment is allowed only after inspection approval'
            );
        }

        // Prevent duplicate payment.
        if (purchaseOrder.paymentStatus === 'PAID') {
            throw new Error(
                'Payment has already been completed'
            );
        }

        if (equipment.owner !== 'Org1MSP') {
            throw new Error(
                'Equipment is not owned by the supplier'
            );
        }

       // Verify that the agreement has been accepted.
        const agreementReferenceBytes = await ctx.stub.getState(
            `AGREEMENT_REF_${purchaseOrderId}`
        );

        if (!agreementReferenceBytes || agreementReferenceBytes.length === 0) {
            throw new Error('Commercial agreement does not exist');
        }

        const agreementReference = JSON.parse(
            agreementReferenceBytes.toString('utf8')
        );

        if (agreementReference.agreementStatus !== 'AGREED') {
            throw new Error(
                'Payment cannot proceed without an accepted commercial agreement'
            );
        } 

        // Retrieve the confidential commercial agreement.
        const agreementKey = `AGREEMENT_${purchaseOrderId}`;

        const agreementBytes = await ctx.stub.getPrivateData(
            'commercialTermsCollection',
            agreementKey
        );

        if (!agreementBytes || agreementBytes.length === 0) {
            throw new Error('Commercial agreement not found');
        }

        const agreement = JSON.parse(
            agreementBytes.toString('utf8')
        );

        if (
            agreement.equipmentId !== equipmentId ||
            agreement.purchaseOrderId !== purchaseOrderId ||
            agreement.agreementStatus !== 'AGREED'
        ) {
            throw new Error(
                'Commercial agreement does not match this purchase order'
            );
        }

        // Validate payment amount before converting to BigInt.
        if (
            !Number.isSafeInteger(agreement.finalPrice) ||
            agreement.finalPrice <= 0
        ) {
            throw new Error('Invalid payment amount');
        }

        const finalPrice = BigInt(agreement.finalPrice);

        // Invoke IndustrialCoin chaincode on the same channel.
        // Org2MSP pays Org1MSP.
        const response = await ctx.stub.invokeChaincode(
            'industrialcoin',
            [
                Buffer.from('IndustrialCoinContract:Transfer'),
                Buffer.from('Org1MSP'),
                Buffer.from(finalPrice.toString())
            ],
            ctx.stub.getChannelID()
        );

        if (response.status !== 200) {
            const errorMessage = response.message ||
                (
                    response.payload
                        ? response.payload.toString()
                        : 'Unknown error'
                );

            throw new Error(
                `IndustrialCoin transfer failed: ${errorMessage}`
            );
        }

        // Update public procurement records after token transfer succeeds.
        purchaseOrder.paymentStatus = 'PAID';
        purchaseOrder.status = 'COMPLETED';
        purchaseOrder.paidAt =
            ctx.stub.getTxTimestamp().seconds.toString();

        equipment.owner = 'Org2MSP';
        equipment.status = 'TRANSFERRED';
        equipment.transferredAt =
            ctx.stub.getTxTimestamp().seconds.toString();

        await this._savePurchaseOrder(
            ctx,
            purchaseOrderId,
            purchaseOrder
        );

        await this._saveEquipment(ctx, equipmentId, equipment);

        ctx.stub.setEvent(
            'PaymentAndOwnershipCompleted',
            this._toBuffer({
                equipmentId,
                purchaseOrderId,
                paymentStatus: 'PAID',
                newOwner: 'Org2MSP'
            })
        );

        return JSON.stringify({
            message: 'Payment and ownership transfer completed',
            equipmentId,
            purchaseOrderId,
            paymentStatus: 'PAID',
            newOwner: 'Org2MSP'
        });
    }

}

module.exports = ProcurementContract;

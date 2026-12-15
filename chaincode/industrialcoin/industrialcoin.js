
'use strict';

const { Contract } = require('fabric-contract-api');

const INITIAL_SUPPLY = 3000000n;

class IndustrialCoinContract extends Contract {

    constructor() {
        super('IndustrialCoinContract');
    }

    // Validate positive integer token amounts.
    _validateAmount(amount) {
        if (!/^[0-9]+$/.test(String(amount))) {
            throw new Error('Amount must be a valid whole number');
        }

        const value = BigInt(amount);

        if (value <= 0n) {
            throw new Error('Amount must be greater than zero');
        }

        return value;
    }

    // Check the caller's organisation and business role.
    _requireRole(ctx, expectedMSP, expectedRole) {
        const mspId = ctx.clientIdentity.getMSPID();
        const role = ctx.clientIdentity.getAttributeValue('role');

        if (mspId !== expectedMSP) {
            throw new Error(`Access denied: Only ${expectedMSP} can perform this operation`);
        }

        if (role !== expectedRole) {
            throw new Error(`Access denied: Required role is ${expectedRole}`);
        }
    }

    async _requireInitialized(ctx) {
        const initialized = await ctx.stub.getState('IDC_INITIALIZED');

        if (!initialized || initialized.toString() !== 'true') {
            throw new Error('IndustrialCoin has not been initialized');
        }
    }

    _validateAccount(account) {
        const validAccounts = ['Org1MSP', 'Org2MSP'];

        if (!validAccounts.includes(account)) {
            throw new Error('Invalid account. Account must belong to a registered organization');
        }
    }

    // Generate a ledger key for an account balance.
    _balanceKey(ctx, account) {
        return ctx.stub.createCompositeKey('IDC_BALANCE', [account]);
    }

    // Read an account balance.
    async _readBalance(ctx, account) {
        const data = await ctx.stub.getState(this._balanceKey(ctx, account));

        return data && data.length > 0
            ? BigInt(data.toString())
            : 0n;
    }

    // Store an account balance.
    async _writeBalance(ctx, account, amount) {
        await ctx.stub.putState(
            this._balanceKey(ctx, account),
            Buffer.from(amount.toString())
        );
    }

    // Read total token supply.
    async _readSupply(ctx) {
        const data = await ctx.stub.getState('IDC_TOTAL_SUPPLY');

        return data && data.length > 0
            ? BigInt(data.toString())
            : 0n;
    }
    
    // Initialize IndustrialCoin with a fixed initial supply.
    async Initialize(ctx) {
        this._requireRole(ctx, 'Org2MSP', 'finance');

        const existing = await ctx.stub.getState('IDC_INITIALIZED');

        if (existing && existing.length > 0) {
            throw new Error('IndustrialCoin has already been initialized');
        }

        // Allocate the entire initial supply to the manufacturer.
        await this._writeBalance(ctx, 'Org2MSP', INITIAL_SUPPLY);

        // Store total token supply.
        await ctx.stub.putState(
            'IDC_TOTAL_SUPPLY',
            Buffer.from(INITIAL_SUPPLY.toString())
        );

        // Mark token as initialized.
        await ctx.stub.putState(
            'IDC_INITIALIZED',
            Buffer.from('true')
        );

        // Emit initialization event.
        ctx.stub.setEvent(
            'IndustrialCoinInitialized',
            Buffer.from(JSON.stringify({
                initialSupply: INITIAL_SUPPLY.toString(),
                manufacturer: 'Org2MSP'
            }))
        );

        return JSON.stringify({
            message: 'IndustrialCoin initialized successfully',
            manufacturer: 'Org2MSP',
            initialSupply: INITIAL_SUPPLY.toString()
        });
    }


    // Mint new tokens. Only the authorised token administrator can mint.
    async Mint(ctx, account, amount) {
        await this._requireInitialized(ctx);

        this._requireRole(ctx, 'Org2MSP', 'finance');

        if (!account) {
            throw new Error('Account is required');
        }
        this._validateAccount(account);

        const value = this._validateAmount(amount);
        const balance = await this._readBalance(ctx, account);
        const supply = await this._readSupply(ctx);

        await this._writeBalance(ctx, account, balance + value);

        await ctx.stub.putState(
            'IDC_TOTAL_SUPPLY',
            Buffer.from((supply + value).toString())
        );

        ctx.stub.setEvent('Mint', Buffer.from(JSON.stringify({
            account,
            amount: value.toString()
        })));

        return JSON.stringify({
            account,
            minted: value.toString(),
            newBalance: (balance + value).toString()
        });
    }

    // Transfer tokens from the caller's organisation account.
    async Transfer(ctx, recipient, amount) {
        await this._requireInitialized(ctx);

        const sender = ctx.clientIdentity.getMSPID();
        this._validateAccount(sender);

        if (!recipient || recipient === sender) {
            throw new Error('A valid, different recipient account is required');
        }
        this._validateAccount(recipient);

        const value = this._validateAmount(amount);
        const senderBalance = await this._readBalance(ctx, sender);

        if (senderBalance < value) {
            throw new Error('Insufficient token balance');
        }

        const recipientBalance = await this._readBalance(ctx, recipient);

        await this._writeBalance(ctx, sender, senderBalance - value);
        await this._writeBalance(ctx, recipient, recipientBalance + value);

        ctx.stub.setEvent(
            'Transfer',
            Buffer.from(JSON.stringify({
                from: sender,
                to: recipient,
                amount: value.toString()
            }))
        );

        return JSON.stringify({
            from: sender,
            to: recipient,
            amount: value.toString()
        });
    }

    // Approve another organisation to spend tokens on the caller's behalf.
    async Approve(ctx, spender, amount) {
        await this._requireInitialized(ctx);

        const owner = ctx.clientIdentity.getMSPID();
        this._validateAccount(owner);

        if (!spender || spender === owner) {
            throw new Error('A valid, different spender account is required');
        }
        this._validateAccount(spender);

        const value = this._validateAmount(amount);

        const key = ctx.stub.createCompositeKey(
            'IDC_ALLOWANCE',
            [owner, spender]
        );

        await ctx.stub.putState(key, Buffer.from(value.toString()));

        ctx.stub.setEvent('Approval', Buffer.from(JSON.stringify({
            owner,
            spender,
            amount: value.toString()
        })));

        return JSON.stringify({
            owner,
            spender,
            allowance: value.toString()
        });
    }

    // Query the allowance granted by one organisation to another.
    async Allowance(ctx, owner, spender) {
        await this._requireInitialized(ctx);
        this._validateAccount(owner);
        this._validateAccount(spender);

        const key = ctx.stub.createCompositeKey(
            'IDC_ALLOWANCE',
            [owner, spender]
        );

        const data = await ctx.stub.getState(key);

        return data && data.length > 0
            ? data.toString()
            : '0';
    }

    // Spend tokens using an approved allowance.
    async TransferFrom(ctx, owner, recipient, amount) {
        await this._requireInitialized(ctx);

        const spender = ctx.clientIdentity.getMSPID();
        this._validateAccount(spender);

        if (!owner || !recipient || owner === recipient) {
            throw new Error('Valid owner and recipient accounts are required');
        }
        this._validateAccount(owner);
        this._validateAccount(recipient);

        const value = this._validateAmount(amount);

        const allowanceKey = ctx.stub.createCompositeKey(
            'IDC_ALLOWANCE',
            [owner, spender]
        );

        const allowanceData = await ctx.stub.getState(allowanceKey);

        const allowance = allowanceData && allowanceData.length > 0
            ? BigInt(allowanceData.toString())
            : 0n;

        if (allowance < value) {
            throw new Error('Insufficient token allowance');
        }

        const ownerBalance = await this._readBalance(ctx, owner);

        if (ownerBalance < value) {
            throw new Error('Insufficient owner balance');
        }

        const recipientBalance = await this._readBalance(ctx, recipient);

        await this._writeBalance(ctx, owner, ownerBalance - value);
        await this._writeBalance(ctx, recipient, recipientBalance + value);

        await ctx.stub.putState(
            allowanceKey,
            Buffer.from((allowance - value).toString())
        );

        ctx.stub.setEvent('Transfer', Buffer.from(JSON.stringify({
            from: owner,
            to: recipient,
            amount: value.toString()
        })));

        return JSON.stringify({
            owner,
            spender,
            recipient,
            amount: value.toString(),
            remainingAllowance: (allowance - value).toString()
        });
    }

    // Burn tokens from the caller's organisation account.
    async Burn(ctx, amount) {
        await this._requireInitialized(ctx);

        const account = ctx.clientIdentity.getMSPID();
        this._validateAccount(account);

        const value = this._validateAmount(amount);

        const balance = await this._readBalance(ctx, account);

        if (balance < value) {
            throw new Error('Insufficient balance to burn tokens');
        }

        const supply = await this._readSupply(ctx);

        await this._writeBalance(ctx, account, balance - value);

        await ctx.stub.putState(
            'IDC_TOTAL_SUPPLY',
            Buffer.from((supply - value).toString())
        );

        ctx.stub.setEvent('Burn', Buffer.from(JSON.stringify({
            account,
            amount: value.toString()
        })));

        return JSON.stringify({
            account,
            burned: value.toString(),
            remainingBalance: (balance - value).toString()
        });
    }

    // Query the balance of any organisation account.
    async BalanceOf(ctx, account) {
        await this._requireInitialized(ctx);

        if (!account) {
            throw new Error('Account is required');
        }

        this._validateAccount(account);

        const balance = await this._readBalance(ctx, account);

        return balance.toString();
    }

    // Query the total token supply.
    async TotalSupply(ctx) {
        await this._requireInitialized(ctx);

        const supply = await this._readSupply(ctx);

        return supply.toString();
    }
}

module.exports = IndustrialCoinContract;

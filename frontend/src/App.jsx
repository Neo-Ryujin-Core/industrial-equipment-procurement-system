
import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Boxes,
  ClipboardList,
  Coins,
  History,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Factory,
  PackageCheck,
  Wallet,
} from 'lucide-react';
import './App.css';

const API = 'http://localhost:3000/api';

const roles = [
  { value: 'org1Sales', label: 'Org1 Sales', short: 'Sl' },
  { value: 'org1Logistics', label: 'Org1 Logistics', short: 'Lg' },
  { value: 'org2Procurement', label: 'Org2 Procurement', short: 'Pr' },
  { value: 'org2Finance', label: 'Org2 Finance', short: 'Fi' },
  { value: 'org3QA', label: 'Org3 Quality Assurance', short: 'QA' },
  { value: 'org3Audit', label: 'Org3 Audit', short: 'Ad' },
];

function App() {
  const [activePage, setActivePage] = useState('Overview');

  const [selectedRole, setSelectedRole] = useState('org1Sales');

  const currentRole = roles.find(
    (role) => role.value === selectedRole
  );

  const [showRegisterForm, setShowRegisterForm] = useState(false);

const [registerForm, setRegisterForm] = useState({
  equipmentId: '',
  name: '',
  manufacturer: '',
  serialNumber: '',
  manufacturingYear: new Date().getFullYear(),
});

const [actionLoading, setActionLoading] = useState(false);
const [actionMessage, setActionMessage] = useState('');

const [showOrderForm, setShowOrderForm] = useState(false);
const [selectedEquipmentId, setSelectedEquipmentId] = useState('');
const [purchaseOrderId, setPurchaseOrderId] = useState('');

const [selectedHistoryEquipment, setSelectedHistoryEquipment] = useState('');
const [equipmentHistory, setEquipmentHistory] = useState([]);
const [historyLoading, setHistoryLoading] = useState(false);

const [showAgreementReview, setShowAgreementReview] = useState(false);
const [selectedReviewOrder, setSelectedReviewOrder] = useState(null);
const [agreementDetails, setAgreementDetails] = useState(null);
const [agreementLoading, setAgreementLoading] = useState(false);

const [showInspectionForm, setShowInspectionForm] = useState(false);
const [selectedInspectionOrder, setSelectedInspectionOrder] = useState(null);

const [inspectionForm, setInspectionForm] = useState({
  result: 'APPROVED',
  remarks: '',
});

const [showAgreementForm, setShowAgreementForm] = useState(false);
const [selectedAgreementOrder, setSelectedAgreementOrder] = useState('');
const [agreementForm, setAgreementForm] = useState({
  originalPrice: '',
  discount: '',
  finalPrice: '',
});

const [agreementStatuses, setAgreementStatuses] = useState(() => {
  try {
    return JSON.parse(
      sessionStorage.getItem('agreementStatuses') || '{}'
    );
  } catch {
    return {};
  }
});

useEffect(() => {
  sessionStorage.setItem(
    'agreementStatuses',
    JSON.stringify(agreementStatuses)
  );
}, [agreementStatuses]);

  const [equipment, setEquipment] = useState([]);
  const [orders, setOrders] = useState([]);
  const [balances, setBalances] = useState({
    Org1MSP: '0',
    Org2MSP: '0',
    totalSupply: '0',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  
const loadDashboard = async () => {
  setLoading(true);
  setError('');

  try {
    // Fetch equipment and IndustrialCoin data
    const [
      equipmentResponse,
      supplierResponse,
      manufacturerResponse,
      supplyResponse,
    ] = await Promise.all([
      fetch(`${API}/equipment`),
      fetch(`${API}/tokens/balance/Org1MSP`),
      fetch(`${API}/tokens/balance/Org2MSP`),
      fetch(`${API}/tokens/supply`),
    ]);

    const responses = [
      equipmentResponse,
      supplierResponse,
      manufacturerResponse,
      supplyResponse,
    ];

    if (responses.some((response) => !response.ok)) {
      throw new Error('One or more API requests failed.');
    }

    const [
      equipmentData,
      supplierData,
      manufacturerData,
      supplyData,
    ] = await Promise.all(
      responses.map((response) => response.json())
    );

    if (
      !equipmentData.success ||
      !supplierData.success ||
      !manufacturerData.success ||
      !supplyData.success
    ) {
      throw new Error('The backend returned an unsuccessful response.');
    }

    const equipmentList = equipmentData.data || [];

    // Find purchase orders associated with all equipment
    const purchaseOrderIds = [
      ...new Set(
        equipmentList
          .map((item) => item.activePurchaseOrderId)
          .filter(Boolean)
      ),
    ];

    // Fetch purchase orders dynamically
    const orderResponses = await Promise.all(
      purchaseOrderIds.map((id) =>
        fetch(
          `${API}/purchase-orders/${encodeURIComponent(id)}`
        )
      )
    );

    if (orderResponses.some((response) => !response.ok)) {
      throw new Error('Unable to load one or more purchase orders.');
    }

    const orderData = await Promise.all(
      orderResponses.map((response) => response.json())
    );

    if (orderData.some((result) => !result.success)) {
      throw new Error('Unable to retrieve purchase order details.');
    }

    setEquipment(equipmentList);
    setOrders(orderData.map((result) => result.data));

    setBalances({
      Org1MSP: supplierData.balance,
      Org2MSP: manufacturerData.balance,
      totalSupply: supplyData.totalSupply,
    });

  } catch (err) {
    setError(err.message || 'Unable to load dashboard data.');
  } finally {
    setLoading(false);
  }
};

const handleRegisterEquipment = async (event) => {
  event.preventDefault();

  setActionLoading(true);
  setActionMessage('');
  setError('');

  try {
    const response = await fetch(`${API}/equipment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...registerForm,
        manufacturingYear: Number(registerForm.manufacturingYear),
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Equipment registration failed.');
    }

    setActionMessage('Equipment registered successfully.');

    setRegisterForm({
      equipmentId: '',
      name: '',
      manufacturer: '',
      serialNumber: '',
      manufacturingYear: new Date().getFullYear(),
    });

    setShowRegisterForm(false);
    await loadDashboard();
    return true;
  } catch (err) {
    setError(err.message || 'Equipment registration failed.');
    return false;
  } finally {
    setActionLoading(false);
  }
};

const handlePlaceOrder = async (event) => {
  event.preventDefault();

  setActionLoading(true);
  setActionMessage('');
  setError('');

  try {
    const response = await fetch(`${API}/purchase-orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        purchaseOrderId: purchaseOrderId.trim(),
        equipmentId: selectedEquipmentId,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Purchase order creation failed.');
    }

    setActionMessage('Purchase order created successfully.');
    setShowOrderForm(false);
    setPurchaseOrderId('');
    setSelectedEquipmentId('');

    await loadDashboard();
  } catch (err) {
    setError(err.message || 'Purchase order creation failed.');
  } finally {
    setActionLoading(false);
  }
};

const handleProposeAgreement = async (event) => {
  event.preventDefault();

  setActionLoading(true);
  setActionMessage('');
  setError('');

  try {
    const response = await fetch(`${API}/agreements/propose`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        equipmentId: selectedAgreementOrder.equipmentId,
        purchaseOrderId: selectedAgreementOrder.purchaseOrderId,
        originalPrice: Number(agreementForm.originalPrice),
        discount: Number(agreementForm.discount),
        finalPrice: Number(agreementForm.finalPrice),
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Agreement proposal failed.');
    }

    setAgreementStatuses((previous) => ({
      ...previous,
      [selectedAgreementOrder.purchaseOrderId]: 'PROPOSED',
    }));

    setActionMessage('Commercial agreement proposed successfully.');
    setShowAgreementForm(false);

    setAgreementForm({
      originalPrice: '',
      discount: '',
      finalPrice: '',
    });

    setSelectedAgreementOrder('');

    await loadDashboard();
  } catch (err) {
    setError(err.message || 'Agreement proposal failed.');
  } finally {
    setActionLoading(false);
  }
};

const handleAcceptAgreement = async (purchaseOrderId) => {
  setActionLoading(true);
  setActionMessage('');
  setError('');

  try {
    const response = await fetch(`${API}/agreements/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ purchaseOrderId }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Agreement acceptance failed.');
    }

    setAgreementStatuses((previous) => ({
      ...previous,
      [purchaseOrderId]: 'AGREED',
    }));

    setActionMessage('Commercial agreement accepted successfully.');

    await loadDashboard();

  } catch (err) {
    setError(err.message || 'Agreement acceptance failed.');
  } finally {
    setActionLoading(false);
  }
};

const handleDispatch = async (order) => {
  setActionLoading(true);
  setActionMessage('');
  setError('');

  try {
    const response = await fetch(`${API}/dispatch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        equipmentId: order.equipmentId,
        purchaseOrderId: order.purchaseOrderId,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Equipment dispatch failed.');
    }

    setActionMessage(
      `Equipment ${order.equipmentId} dispatched successfully.`
    );

    await loadDashboard();
  } catch (err) {
    setError(err.message || 'Equipment dispatch failed.');
  } finally {
    setActionLoading(false);
  }
};

const handleInspection = async (event) => {
  event.preventDefault();

  if (!selectedInspectionOrder) return;

  setActionLoading(true);
  setActionMessage('');
  setError('');

  try {
    const response = await fetch(`${API}/inspections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        equipmentId: selectedInspectionOrder.equipmentId,
        purchaseOrderId: selectedInspectionOrder.purchaseOrderId,
        result: inspectionForm.result,
        remarks: inspectionForm.remarks.trim(),
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Inspection submission failed.');
    }

    setActionMessage(
      `Inspection ${inspectionForm.result.toLowerCase()} successfully for ${selectedInspectionOrder.equipmentId}.`
    );

    setShowInspectionForm(false);
    setSelectedInspectionOrder(null);

    setInspectionForm({
      result: 'APPROVED',
      remarks: '',
    });

    await loadDashboard();
  } catch (err) {
    setError(err.message || 'Inspection submission failed.');
  } finally {
    setActionLoading(false);
  }
};

const handlePayment = async (order) => {
  setActionLoading(true);
  setActionMessage('');
  setError('');

  try {
    const response = await fetch(`${API}/payments/settle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        equipmentId: order.equipmentId,
        purchaseOrderId: order.purchaseOrderId,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Payment failed.');
    }

    setActionMessage(
      `Payment completed successfully for ${order.purchaseOrderId}. Ownership transferred to Org2MSP.`
    );

    await loadDashboard();
  } catch (err) {
    setError(err.message || 'Payment failed.');
  } finally {
    setActionLoading(false);
  }
};

const handleViewHistory = async (equipmentId) => {
  setHistoryLoading(true);
  setError('');
  setSelectedHistoryEquipment(equipmentId);
  setEquipmentHistory([]);

  try {
    const response = await fetch(
      `${API}/equipment/${equipmentId}/history`
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Failed to fetch equipment history.');
    }

    setEquipmentHistory(result.data || []);
  } catch (err) {
    setError(err.message || 'Failed to fetch equipment history.');
  } finally {
    setHistoryLoading(false);
  }
};

const handleViewAgreement = async (order) => {
  setAgreementLoading(true);
  setError('');
  setAgreementDetails(null);
  setSelectedReviewOrder(order);
  setShowAgreementReview(true);

  try {
    const response = await fetch(
      `${API}/agreements/${order.purchaseOrderId}`
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(
        result.message || 'Failed to load commercial agreement.'
      );
    }

    setAgreementDetails(result.data);
  } catch (err) {
    setError(err.message || 'Failed to load commercial agreement.');
    setShowAgreementReview(false);
  } finally {
    setAgreementLoading(false);
  }
};

  useEffect(() => {
    loadDashboard();
  }, []);

  const formatNumber = (value) =>
    Number(value || 0).toLocaleString('en-IN');

  // const statusClass = (status) =>
  //   String(status || '').toLowerCase().replaceAll('_', '-');

  const navigation = [
    { name: 'Overview', icon: LayoutDashboard },
    { name: 'Equipment', icon: Boxes },
    { name: 'Purchase Orders', icon: ClipboardList },
    { name: 'IndustrialCoin', icon: Coins },
    { name: 'History', icon: History },
  ];

  const approvedCount = equipment.filter(
    (item) => item.status === 'INSPECTION_APPROVED'
  ).length;

  const completedCount = orders.filter(
    (order) => order.status === 'COMPLETED'
  ).length;

  const rejectedCount = equipment.filter(
    (item) => item.status === 'INSPECTION_REJECTED'
  ).length;

  const renderOverview = () => (
    <>
      <div className="page-heading">
        <div>
          <h2>Dashboard Overview</h2>
          <p>Monitor procurement, equipment and payments.</p>
        </div>
        <button className="refresh-button" onClick={loadDashboard}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && <div className="error-message"><AlertCircle size={18} /> {error}</div>}

      <div className="stats-grid">
        <StatCard
          icon={Boxes}
          label="Total Equipment"
          value={equipment.length}
          detail="Registered equipment"
        />
        <StatCard
          icon={ClipboardList}
          label="Purchase Orders"
          value={orders.length}
          detail="Tracked orders"
        />
        <StatCard
          icon={CheckCircle2}
          label="Approved Inspections"
          value={approvedCount}
          detail="Passed quality checks"
        />
        <StatCard
          icon={PackageCheck}
          label="Completed Orders"
          value={completedCount}
          detail="Payment and transfer complete"
        />
      </div>

      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Recent Equipment</h3>
              <p>Equipment registered on the ledger</p>
            </div>
            <button className="text-button" onClick={() => setActivePage('Equipment')}>
              View all
            </button>
          </div>
          <EquipmentTable items={equipment.slice(0, 5)} />
        </section>

        <section className="panel token-summary">
          <div className="panel-heading">
            <div>
              <h3>IndustrialCoin</h3>
              <p>Token ledger summary</p>
            </div>
            <Coins size={21} />
          </div>
          <div className="supply-value">
            <span>Total Supply</span>
            <strong>{formatNumber(balances.totalSupply)} IDC</strong>
          </div>
          <div className="balance-row">
            <span>Supplier · Org1MSP</span>
            <strong>{formatNumber(balances.Org1MSP)} IDC</strong>
          </div>
          <div className="balance-row">
            <span>Manufacturer · Org2MSP</span>
            <strong>{formatNumber(balances.Org2MSP)} IDC</strong>
          </div>
          <button className="text-button" onClick={() => setActivePage('IndustrialCoin')}>
            View token details
          </button>
        </section>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Purchase Orders</h3>
            <p>Latest procurement activity</p>
          </div>
          <button className="text-button" onClick={() => setActivePage('Purchase Orders')}>
            View all
          </button>
        </div>
        <OrderTable orders={orders} />
      </section>

      {rejectedCount > 0 && (
        <div className="notice warning">
          <AlertCircle size={18} />
          {rejectedCount} equipment item(s) have a rejected inspection.
        </div>
      )}
    </>
  );

  const renderEquipment = () => (
  <>
    <div className="page-heading">
      <div>
        <h2>Equipment</h2>
        <p>Registered equipment and current ownership.</p>
      </div>

      {selectedRole === 'org1Sales' && (
        <button
          className="primary-button"
          onClick={() => {
            setShowRegisterForm(!showRegisterForm);
            setActionMessage('');
          }}
        >
          {showRegisterForm ? 'Cancel' : '+ Register Equipment'}
        </button>
      )}
    </div>

    {actionMessage && (
      <div className="success-message">{actionMessage}</div>
    )}

    {error && (
      <div className="error-message">
        <AlertCircle size={18} /> {error}
      </div>
    )}

    {showRegisterForm && selectedRole === 'org1Sales' && (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Register New Equipment</h3>
            <p>Submit a new equipment record to the Fabric ledger.</p>
          </div>
        </div>

        <form onSubmit={handleRegisterEquipment} className="equipment-form">
          <div className="form-grid">
            <div>
              <label htmlFor="equipmentId">Equipment ID</label>
              <input
                id="equipmentId"
                required
                value={registerForm.equipmentId}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    equipmentId: event.target.value,
                  })
                }
                placeholder="EQ-004"
              />
            </div>

            <div>
              <label htmlFor="equipmentName">Equipment Name</label>
              <input
                id="equipmentName"
                required
                value={registerForm.name}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    name: event.target.value,
                  })
                }
                placeholder="Industrial CNC Machine"
              />
            </div>

            <div>
              <label htmlFor="manufacturer">Manufacturer</label>
              <input
                id="manufacturer"
                required
                value={registerForm.manufacturer}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    manufacturer: event.target.value,
                  })
                }
                placeholder="Company name"
              />
            </div>

            <div>
              <label htmlFor="serialNumber">Serial Number</label>
              <input
                id="serialNumber"
                required
                value={registerForm.serialNumber}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    serialNumber: event.target.value,
                  })
                }
                placeholder="SN-2026-004"
              />
            </div>

            <div>
              <label htmlFor="manufacturingYear">Manufacturing Year</label>
              <input
                id="manufacturingYear"
                type="number"
                required
                min="1900"
                max={new Date().getFullYear()}
                value={registerForm.manufacturingYear}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    manufacturingYear: event.target.value,
                  })
                }
              />
            </div>
          </div>

          <button
            type="submit"
            className="primary-button"
            disabled={actionLoading}
          >
            {actionLoading ? 'Registering...' : 'Submit Registration'}
          </button>
        </form>
      </section>
    )}

    
    {showOrderForm && selectedRole === 'org2Procurement' && (
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Create Purchase Order</h3>
            <p>Selected equipment: {selectedEquipmentId}</p>
          </div>
        </div>

        <form onSubmit={handlePlaceOrder} className="equipment-form">
          <div>
            <label htmlFor="purchaseOrderId">Purchase Order ID</label>
            <input
              id="purchaseOrderId"
              required
              value={purchaseOrderId}
              onChange={(event) => setPurchaseOrderId(event.target.value)}
              placeholder="PO-004"
            />
          </div>

          <button
            type="submit"
            className="primary-button"
            disabled={actionLoading}
          >
            {actionLoading ? 'Creating Order...' : 'Submit Purchase Order'}
          </button>
        </form>
      </section>
    )}
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h3>Equipment Records</h3>
          <p>{equipment.length} equipment item(s) on the ledger</p>
        </div>
      </div>

      {/* <EquipmentTable items={equipment} /> */}
      <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Equipment</th>
            <th>Equipment ID</th>
            <th>Owner</th>
            <th>Status</th>
            {(selectedRole === 'org2Procurement' ||
            selectedRole === 'org3Audit') && <th>Action</th>}
          </tr>
        </thead>

        <tbody>
          {equipment.map((item) => {
            const isAvailable =
              item.owner === 'Org1MSP' &&
              item.status === 'REGISTERED' &&
              !item.activePurchaseOrderId;

            return (
              <tr key={item.equipmentId}>
                <td>
                  <strong>{item.name}</strong>
                  <small>{item.manufacturer}</small>
                </td>

                <td>{item.equipmentId}</td>
                <td>{item.owner}</td>
                <td><StatusBadge status={item.status} /></td>

                {(selectedRole === 'org2Procurement' ||
                  selectedRole === 'org3Audit') && (
                  <td>
                    {selectedRole === 'org2Procurement' ? (
                      isAvailable ? (
                        <button
                          className="primary-button"
                          onClick={() => {
                            setSelectedEquipmentId(item.equipmentId);
                            setShowOrderForm(true);
                            setActionMessage('');
                            setPurchaseOrderId('');
                          }}
                        >
                          Place Order
                        </button>
                      ) : (
                        <span className="muted-message">Unavailable</span>
                      )
                    ) : (
                      <button
                        className="primary-button"
                        onClick={() => handleViewHistory(item.equipmentId)}
                        disabled={historyLoading}
                      >
                        View History
                      </button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
    {selectedRole === 'org3Audit' && selectedHistoryEquipment && (
      <div className="history-section">
        <div className="section-header">
          <div>
            <h2>Equipment History</h2>
            <p>Transaction history for {selectedHistoryEquipment}</p>
          </div>

          <button
            className="secondary-button"
            onClick={() => {
              setSelectedHistoryEquipment('');
              setEquipmentHistory([]);
            }}
          >
            Close History
          </button>
        </div>

        {historyLoading ? (
          <p>Loading transaction history...</p>
        ) : equipmentHistory.length > 0 ? (
          <div className="history-list">
            {equipmentHistory.map((record, index) => (
              <div className="history-item" key={record.transactionId || index}>
                <h3>{record.record?.status || 'Ledger Update'}</h3>

                <p>
                  <strong>Transaction ID:</strong>{' '}
                  {record.transactionId}
                </p>

                <p>
                  <strong>Timestamp:</strong>{' '}
                  {record.timestamp?.seconds
                    ? new Date(
                        Number(record.timestamp.seconds) * 1000 +
                        Number(record.timestamp.nanos || 0) / 1000000
                      ).toLocaleString()
                    : 'Not available'}
                </p>

                <pre>
                  {JSON.stringify(record.record || record, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        ) : (
          <p>No history records found.</p>
        )}
      </div>
    )}
    </section>
  </>
);

  const renderOrders = () => (
    <>
      <div className="page-heading">
        <div>
          <h2>Purchase Orders</h2>
          <p>Procurement and payment records.</p>
        </div>
      </div>

      {actionMessage && (
        <div className="success-message">{actionMessage}</div>
      )}

      {error && (
        <div className="error-message">
          <AlertCircle size={18} /> {error}
        </div>
      )}

      {showAgreementForm && selectedRole === 'org1Sales' && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Create Commercial Agreement</h3>
              <p>
                Equipment: {selectedAgreementOrder.equipmentId}
                {' · '}
                Purchase Order: {selectedAgreementOrder.purchaseOrderId}
              </p>
            </div>
          </div>

          <form
            onSubmit={handleProposeAgreement}
            className="equipment-form"
          >
            <div className="form-grid">
              <div>
                <label htmlFor="originalPrice">Original Price (INR)</label>
                <input
                  id="originalPrice"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={agreementForm.originalPrice}
                  onChange={(event) =>
                    setAgreementForm({
                      ...agreementForm,
                      originalPrice: event.target.value,
                    })
                  }
                  placeholder="2500000"
                />
              </div>

              <div>
                <label htmlFor="discount">Discount (INR)</label>
                <input
                  id="discount"
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={agreementForm.discount}
                  onChange={(event) =>
                    setAgreementForm({
                      ...agreementForm,
                      discount: event.target.value,
                    })
                  }
                  placeholder="200000"
                />
              </div>

              <div>
                <label htmlFor="finalPrice">Final Price (INR)</label>
                <input
                  id="finalPrice"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={agreementForm.finalPrice}
                  onChange={(event) =>
                    setAgreementForm({
                      ...agreementForm,
                      finalPrice: event.target.value,
                    })
                  }
                  placeholder="2300000"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                className="primary-button"
                disabled={actionLoading}
              >
                {actionLoading ? 'Submitting...' : 'Propose Agreement'}
              </button>

              <button
                type="button"
                className="refresh-button"
                disabled={actionLoading}
                onClick={() => setShowAgreementForm(false)}
                style={{ marginLeft: '10px' }}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {showInspectionForm && selectedInspectionOrder && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>Equipment Inspection</h2>

            <p>
              Equipment: <strong>{selectedInspectionOrder.equipmentId}</strong>
            </p>

            <p>
              Purchase Order: <strong>{selectedInspectionOrder.purchaseOrderId}</strong>
            </p>

            <form onSubmit={handleInspection}>
              <div className="form-group">
                <label> Inspection Result </label>

                <select
                  value={inspectionForm.result}
                  onChange={(event) =>
                    setInspectionForm((previous) => ({
                      ...previous,
                      result: event.target.value,
                    }))
                  }
                >
                  <option value="APPROVED"> Approve </option>
                  <option value="REJECTED"> Reject </option>
                </select>
              </div>

              <div className="form-group">
                <label> Inspection Remarks </label>

                <textarea
                  value={inspectionForm.remarks}
                  onChange={(event) =>
                    setInspectionForm((previous) => ({
                      ...previous,
                      remarks: event.target.value,
                    }))
                  }
                  placeholder="Enter inspection remarks..."
                  // required
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    setShowInspectionForm(false);
                    setSelectedInspectionOrder(null);
                  }}
                  disabled={actionLoading}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Submitting...' : 'Submit Inspection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAgreementReview && selectedReviewOrder && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>Review Commercial Agreement</h2>

            <p>
              Equipment: <strong>{selectedReviewOrder.equipmentId}</strong>
            </p>

            <p>
              Purchase Order: <strong>{selectedReviewOrder.purchaseOrderId}</strong>
            </p>

            {agreementLoading ? (
              <p>Loading confidential agreement...</p>
            ) : agreementDetails ? (
              <>
                <div className="agreement-details">
                  <div>
                    <span>Original Price - </span>
                    <strong>
                      {Number(agreementDetails.originalPrice).toLocaleString('en-IN')} IDC
                    </strong>
                  </div>

                  <div>
                    <span>Discount - </span>
                    <strong>
                      {Number(agreementDetails.discount).toLocaleString('en-IN')} IDC
                    </strong>
                  </div>

                  <div>
                    <span>Final Price - </span>
                    <strong>
                      {Number(agreementDetails.finalPrice).toLocaleString('en-IN')} IDC
                    </strong>
                  </div>
                </div>

                <p className="muted-message">
                  1 IDC = ₹1
                </p>

                <div className="form-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setShowAgreementReview(false);
                      setSelectedReviewOrder(null);
                      setAgreementDetails(null);
                    }}
                    disabled={actionLoading}
                  >
                    Close
                  </button>

                  <button
                    type="button"
                    className="primary-button"
                    disabled={actionLoading}
                    onClick={async () => {
                      const accepted = await handleAcceptAgreement(
                        selectedReviewOrder.purchaseOrderId
                      );

                      if (accepted) {
                        setShowAgreementReview(false);
                        setSelectedReviewOrder(null);
                        setAgreementDetails(null);
                      }
                    }}
                  >
                    {actionLoading ? 'Accepting...' : 'I Agree'}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>Purchase Order Records</h3>
            <p>{orders.length} purchase order(s)</p>
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Equipment ID</th>
                <th>Buyer</th>
                <th>Order Status</th>
                <th>Payment</th>
                  {(selectedRole === 'org1Sales' ||
                  selectedRole === 'org2Procurement' ||
                  selectedRole === 'org1Logistics' ||
                  selectedRole === 'org3QA' ||
                  selectedRole === 'org2Finance' ) && <th>Action</th>}
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => (
                <tr key={order.purchaseOrderId}>
                  <td><strong>{order.purchaseOrderId}</strong></td>
                  <td>{order.equipmentId}</td>
                  <td>{order.buyer}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td><StatusBadge status={order.paymentStatus} /></td>

                  {(selectedRole === 'org1Sales' ||
                    selectedRole === 'org2Procurement' ||
                    selectedRole === 'org1Logistics'||
                    selectedRole === 'org3QA' ||
                    selectedRole === 'org2Finance') && (
                    <td>
                      
                      { selectedRole === 'org2Finance' ? (
                        order.status === 'INSPECTION_APPROVED' &&
                        order.paymentStatus === 'UNPAID' ? (
                          <button
                            className="primary-button"
                            disabled={actionLoading}
                            onClick={() => handlePayment(order)}
                          >
                            Pay Now
                          </button>
                        ) : order.paymentStatus === 'PAID' ? (
                          <span className="muted-message">Paid</span>
                        ) : order.status === 'INSPECTION_REJECTED' ? (
                          <span className="muted-message">Payment Blocked</span>
                        ) : (
                          <span className="muted-message">Awaiting Approval</span>
                        )
                      ) : selectedRole === 'org3QA' ? (
                        order.status === 'DISPATCHED' ? (
                          <button
                            className="primary-button"
                            disabled={actionLoading}
                            onClick={() => {
                              setSelectedInspectionOrder({
                                equipmentId: order.equipmentId,
                                purchaseOrderId: order.purchaseOrderId,
                              });

                              setInspectionForm({
                                result: 'APPROVED',
                                remarks: '',
                              });

                              setShowInspectionForm(true);
                              setActionMessage('');
                            }}
                          >
                            Inspect
                          </button>
                        ) : order.status === 'INSPECTION_APPROVED' ? (
                          <span className="muted-message">Approved</span>
                        ) : order.status === 'INSPECTION_REJECTED' ? (
                          <span className="muted-message">Rejected</span>
                        ) : (
                          <span className="muted-message">Waiting for Dispatch</span>
                        )
                      ) : selectedRole === 'org1Logistics' ? (
                        order.status === 'CREATED' &&
                        agreementStatuses[order.purchaseOrderId] === 'AGREED' ? (
                          <button
                            className="primary-button"
                            disabled={actionLoading}
                            onClick={() => handleDispatch(order)}
                          >
                            Dispatch
                          </button>
                        ) : order.status === 'DISPATCHED' ? (
                          <span className="muted-message">Dispatched</span>
                        ) : (
                          <span className="muted-message">Waiting for Agreement</span>
                        )
                      ) : agreementStatuses[order.purchaseOrderId] === 'PROPOSED' ? (
                        selectedRole === 'org1Sales' ? (
                          <span className="muted-message">Waiting for Confirmation</span>
                        ) : (
                          <button
                            className="primary-button"
                            disabled={actionLoading || agreementLoading}
                            onClick={() => handleViewAgreement(order)}
                          >
                            Review Agreement
                          </button>
                        )
                      ) : agreementStatuses[order.purchaseOrderId] === 'AGREED' ? (
                        <span className="muted-message">Agreement Accepted</span>
                      ) : selectedRole === 'org1Sales' &&
                        order.status === 'CREATED' ? (
                        <button
                          className="primary-button"
                          onClick={() => {
                            setSelectedAgreementOrder({
                              equipmentId: order.equipmentId,
                              purchaseOrderId: order.purchaseOrderId,
                            });
                            setShowAgreementForm(true);
                            setActionMessage('');
                            setAgreementForm({
                              originalPrice: '',
                              discount: '',
                              finalPrice: '',
                            });
                          }}
                        >
                          Create Agreement
                        </button>
                      ) : (
                        <span className="muted-message">Unavailable</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}

              {orders.length === 0 && (
                <tr>
                  <td colSpan={
                      selectedRole === 'org1Sales' ||
                      selectedRole === 'org2Procurement' ? 7 : 5
                    }>
                    No purchase orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );

  const renderTokens = () => (
    <>
      <PageHeading title="IndustrialCoin" description="Token balances and total supply." />
      <div className="stats-grid">
        <StatCard icon={Wallet} label="Supplier Balance" value={`${formatNumber(balances.Org1MSP)} IDC`} detail="Org1MSP" />
        <StatCard icon={Factory} label="Manufacturer Balance" value={`${formatNumber(balances.Org2MSP)} IDC`} detail="Org2MSP" />
        <StatCard icon={Coins} label="Total Supply" value={`${formatNumber(balances.totalSupply)} IDC`} detail="1 IDC = ₹1" />
      </div>
    </>
  );

  const renderHistory = () => (
    <>
      <PageHeading title="Equipment History" description="Select an equipment item to view its ledger history." />
      <HistoryViewer equipment={equipment} />
    </>
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Factory size={23} /></div>
          <div>
            <h1>IndusChain</h1>
            <span>Procurement Network</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav>
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${activePage === name ? 'active' : ''}`}
              onClick={() => setActivePage(name)}
            >
              <Icon size={19} />
              <span>{name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="network-indicator">
            <span className="online-dot" />
            <div>
              <strong>Fabric Network</strong>
              <small>procurementchannel</small>
            </div>
          </div>
          <p>Hyperledger Fabric 2.5</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Procurement Network</span>
            <h2>{activePage}</h2>
          </div>
          <div className="topbar-right">
      <span className="connection-label">
        <span className="online-dot" /> API Connected
      </span>

      <div className="identity-selector">
        <label htmlFor="role-select">Acting as</label>

        <select
          id="role-select"
          className="identity-select"
          value={selectedRole}
          onChange={(event) => setSelectedRole(event.target.value)}
        >
          {roles.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
      </div>

        <div className="user-avatar">
          {currentRole?.short || 'U'}
        </div>
      </div>
        </header>

        <div className="page-content">
          {loading ? (
            <div className="loading-state"><RefreshCw className="spin" size={24} /> Loading ledger data...</div>
          ) : (
            <>
              {activePage === 'Overview' && renderOverview()}
              {activePage === 'Equipment' && renderEquipment()}
              {activePage === 'Purchase Orders' && renderOrders()}
              {activePage === 'IndustrialCoin' && renderTokens()}
              {activePage === 'History' && renderHistory()}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <div className="stat-icon"><Icon size={19} /></div>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </div>
  );
}

function PageHeading({ title, description }) {
  return (
    <div className="page-heading">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const value = status || 'UNKNOWN';

    let className = 'pending';

    if (
      ['COMPLETED', 'TRANSFERRED', 'INSPECTION_APPROVED', 'PAID'].includes(value)
    ) {
      className = 'success';
    } else if (value === 'INSPECTION_REJECTED') {
      className = 'danger';
    }

    return (
      <span className={`status-badge ${className}`}>
        {value.replaceAll('_', ' ')}
      </span>
    );
}

function EquipmentTable({ items }) {
  if (!items.length) return <EmptyState message="No equipment records found." />;

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Equipment</th>
            <th>Equipment ID</th>
            <th>Owner</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.equipmentId}>
              <td><strong>{item.name}</strong><small>{item.manufacturer}</small></td>
              <td>{item.equipmentId}</td>
              <td>{item.owner}</td>
              <td><StatusBadge status={item.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrderTable({ orders }) {
  if (!orders.length) return <EmptyState message="No purchase orders found." />;

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Equipment ID</th>
            <th>Buyer</th>
            <th>Order Status</th>
            <th>Payment</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.purchaseOrderId}>
              <td><strong>{order.purchaseOrderId}</strong></td>
              <td>{order.equipmentId}</td>
              <td>{order.buyer}</td>
              <td><StatusBadge status={order.status} /></td>
              <td><StatusBadge status={order.paymentStatus} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HistoryViewer({ equipment }) {
  const [selectedId, setSelectedId] = useState('');
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    if (!selectedId) {
      setHistory([]);
      return;
    }

    let cancelled = false;

    const loadHistory = async () => {
      setLoadingHistory(true);
      setHistoryError('');

      try {
        const response = await fetch(`${API}/equipment/${encodeURIComponent(selectedId)}/history`);
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || 'Unable to retrieve history.');
        }

        if (!cancelled) setHistory(result.data || []);
      } catch (err) {
        if (!cancelled) setHistoryError(err.message);
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    };

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  return (
    <section className="panel">
      <label className="field-label" htmlFor="equipment-select">Choose equipment</label>
      <select id="equipment-select" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
        <option value="">Select an equipment ID</option>
        {equipment.map((item) => (
          <option key={item.equipmentId} value={item.equipmentId}>
            {item.equipmentId} — {item.name}
          </option>
        ))}
      </select>

      {loadingHistory && <p className="muted-message">Loading history...</p>}
      {historyError && <div className="error-message">{historyError}</div>}
      {!selectedId && <EmptyState message="Select equipment to view its transaction history." />}

      {history.length > 0 && (
        <div className="history-list">
          {history.map((entry, index) => (
            <div className="history-entry" key={entry.transactionId || index}>
              <div className="history-marker"><Clock size={16} /></div>
              <div className="history-body">
                <strong>{entry.value?.status || 'Ledger update'}</strong>
                <p>{entry.value?.owner ? `Owner: ${entry.value.owner}` : 'Equipment record updated'}</p>
                <small>Transaction: {entry.transactionId}</small>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function EmptyState({ message }) {
  return <div className="empty-state">{message}</div>;
}

export default App;

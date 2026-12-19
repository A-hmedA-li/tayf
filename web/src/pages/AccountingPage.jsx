import { useEffect, useState } from 'react';
import {
  Table,
  Tabs,
  Button,
  Modal,
  Form,
  Select,
  Input,
  InputNumber,
  Tag,
  Space,
  Typography,
  message,
} from 'antd';
import api from '../api';

const { Title } = Typography;

const LEDGER_TYPES = [
  'STORAGE_FEE',
  'HANDLING_FEE',
  'DELIVERY_FEE',
  'COMMISSION',
  'ADJUSTMENT',
  'PAYOUT',
];

export default function AccountingPage({ user, t }) {
  const [codRecords, setCodRecords] = useState([]);
  const [entries, setEntries] = useState([]);
  const [balances, setBalances] = useState([]);
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);

  const [settleTarget, setSettleTarget] = useState(null);
  const [entryOpen, setEntryOpen] = useState(false);

  const [settleForm] = Form.useForm();
  const [entryForm] = Form.useForm();

  const canWrite = ['ADMIN', 'ACCOUNTANT'].includes(user.role);
  const canViewCod = ['ADMIN', 'ACCOUNTANT', 'AUDITOR', 'COURIER'].includes(user.role);
  const canViewLedger = ['ADMIN', 'ACCOUNTANT', 'AUDITOR', 'MERCHANT'].includes(user.role);

  const loadData = () => {
    const requests = [];
    if (canViewCod) {
      requests.push(
        api.get('/accounting/cod').then((res) => setCodRecords(res.data.records || []))
      );
    }
    if (canViewLedger) {
      requests.push(
        api.get('/accounting/ledger').then((res) => {
          setEntries(res.data.entries || []);
          setBalances(res.data.balances || []);
        })
      );
    }
    Promise.all(requests).finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    if (canWrite) {
      api.get('/merchants').then((res) => setMerchants(res.data.merchants || [])).catch(() => {});
    }
  }, [canWrite, canViewCod, canViewLedger]);

  const handleSettle = async (values) => {
    try {
      await api.post(`/accounting/cod/${settleTarget.id}/settle`, values);
      message.success(t.accounting.settledMsg);
      setSettleTarget(null);
      settleForm.resetFields();
      loadData();
    } catch (err) {
      message.error(err.response?.data?.message || t.accounting.error);
    }
  };

  const handleCreateEntry = async (values) => {
    try {
      await api.post('/accounting/ledger', values);
      setEntryOpen(false);
      entryForm.resetFields();
      loadData();
    } catch (err) {
      message.error(err.response?.data?.message || t.accounting.error);
    }
  };

  const codColumns = [
    { title: t.accounting.orderNumber, key: 'order', render: (_, r) => r.order?.orderNumber || r.orderId },
    { title: t.accounting.courier, key: 'courier', render: (_, r) => r.courier?.name || r.courierId },
    { title: t.accounting.amount, dataIndex: 'amount', key: 'amount' },
    {
      title: t.accounting.status,
      dataIndex: 'status',
      key: 'status',
      render: (s) => <Tag color={s === 'SETTLED' ? 'green' : 'gold'}>{s}</Tag>,
    },
    { title: t.accounting.collectedAt, dataIndex: 'collectedAt', key: 'collectedAt', render: (v) => new Date(v).toLocaleString() },
    { title: t.accounting.settledAt, dataIndex: 'settledAt', key: 'settledAt', render: (v) => (v ? new Date(v).toLocaleString() : '-') },
    { title: t.accounting.settledBy, key: 'settledBy', render: (_, r) => r.settledBy?.name || '-' },
    ...(canWrite
      ? [{
          title: '',
          key: 'actions',
          render: (_, r) =>
            r.status === 'COLLECTED' ? (
              <Button size="small" type="primary" onClick={() => setSettleTarget(r)}>
                {t.accounting.settle}
              </Button>
            ) : null,
        }]
      : []),
  ];

  const balanceColumns = [
    { title: t.accounting.merchant, dataIndex: 'businessName', key: 'businessName' },
    {
      title: t.accounting.balance,
      dataIndex: 'balance',
      key: 'balance',
      render: (b) => <Tag color={b >= 0 ? 'green' : 'red'}>{b.toFixed(2)}</Tag>,
    },
  ];

  const ledgerColumns = [
    { title: t.accounting.merchant, key: 'merchant', render: (_, r) => r.merchant?.businessName || r.merchantId },
    { title: t.accounting.type, dataIndex: 'type', key: 'type', render: (v) => <Tag color={v === 'COD_CREDIT' ? 'green' : 'blue'}>{v}</Tag> },
    {
      title: t.accounting.amount,
      dataIndex: 'amount',
      key: 'amount',
      render: (v) => <Tag color={v >= 0 ? 'green' : 'volcano'}>{v > 0 ? `+${v}` : v}</Tag>,
    },
    { title: t.accounting.description, dataIndex: 'description', key: 'description' },
    { title: t.accounting.orderNumber, key: 'order', render: (_, r) => r.order?.orderNumber || '-' },
    { title: t.accounting.createdBy, key: 'createdBy', render: (_, r) => r.createdBy?.name || r.createdById },
    { title: t.accounting.date, dataIndex: 'createdAt', key: 'createdAt', render: (v) => new Date(v).toLocaleString() },
  ];

  const tabs = [
    ...(canViewCod
      ? [{
          key: 'cod',
          label: t.accounting.codTab,
          children: <Table rowKey="id" loading={loading} columns={codColumns} dataSource={codRecords} />,
        }]
      : []),
    ...(canViewLedger
      ? [
          {
            key: 'balances',
            label: t.accounting.balancesTab,
            children: <Table rowKey="merchantId" loading={loading} columns={balanceColumns} dataSource={balances} />,
          },
          {
            key: 'ledger',
            label: t.accounting.ledgerTab,
            children: <Table rowKey="id" loading={loading} columns={ledgerColumns} dataSource={entries} />,
          },
        ]
      : []),
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>{t.accounting.title}</Title>
        {canWrite && (
          <Button type="primary" onClick={() => setEntryOpen(true)}>
            {t.accounting.addEntry}
          </Button>
        )}
      </div>

      <Tabs items={tabs} />

      <Modal
        title={t.accounting.settle}
        open={Boolean(settleTarget)}
        onCancel={() => {
          setSettleTarget(null);
          settleForm.resetFields();
        }}
        onOk={() => settleForm.submit()}
        okText={t.accounting.save}
      >
        <Form form={settleForm} layout="vertical" onFinish={handleSettle}>
          <Form.Item label={t.accounting.notes} name="notes">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t.accounting.addEntry}
        open={entryOpen}
        onCancel={() => setEntryOpen(false)}
        onOk={() => entryForm.submit()}
        okText={t.accounting.save}
      >
        <Form form={entryForm} layout="vertical" onFinish={handleCreateEntry} initialValues={{ type: 'DELIVERY_FEE' }}>
          <Form.Item label={t.accounting.merchant} name="merchantId" rules={[{ required: true, message: t.accounting.required }]}>
            <Select options={merchants.map((m) => ({ label: m.businessName, value: m.id }))} />
          </Form.Item>
          <Form.Item label={t.accounting.type} name="type" rules={[{ required: true, message: t.accounting.required }]}>
            <Select options={LEDGER_TYPES.map((type) => ({ label: type, value: type }))} />
          </Form.Item>
          <Form.Item label={t.accounting.amount} name="amount" rules={[{ required: true, message: t.accounting.required }]}>
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t.accounting.description} name="description" rules={[{ required: true, message: t.accounting.required }]}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
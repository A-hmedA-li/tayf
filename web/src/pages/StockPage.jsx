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

const MOVEMENT_COLORS = {
  RECEIVE: 'green',
  TRANSFER: 'blue',
  RETURN: 'gold',
  ADJUSTMENT_IN: 'cyan',
  ADJUSTMENT_OUT: 'orange',
  DAMAGE_HOLD: 'red',
};

export default function StockPage({ user, t }) {
  const [balances, setBalances] = useState([]);
  const [movements, setMovements] = useState([]);
  const [items, setItems] = useState([]);
  const [bins, setBins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [receiveForm] = Form.useForm();
  const [transferForm] = Form.useForm();

  const canOperate = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'].includes(user.role);

  const loadStock = () => {
    Promise.all([api.get('/stock/balances'), api.get('/stock/movements')])
      .then(([balRes, movRes]) => {
        setBalances(balRes.data.balances || []);
        setMovements(movRes.data.movements || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStock();
    if (canOperate) {
      Promise.all([api.get('/items'), api.get('/warehouses')])
        .then(([itemsRes, whRes]) => {
          setItems(itemsRes.data.items || []);
          const allBins = (whRes.data.warehouses || []).flatMap((wh) =>
            (wh.bins || []).map((bin) => ({
              label: `${wh.code} — ${bin.code} (${bin.type})`,
              value: bin.id,
            }))
          );
          setBins(allBins);
        })
        .catch(() => {});
    }
  }, [canOperate]);

  const handleReceive = async (values) => {
    try {
      await api.post('/stock/receive', values);
      message.success(t.stock.receiveSuccess);
      receiveForm.resetFields();
      setReceiveOpen(false);
      loadStock();
    } catch (err) {
      message.error(err.response?.data?.message || t.stock.error);
    }
  };

  const handleTransfer = async (values) => {
    try {
      await api.post('/stock/transfer', values);
      message.success(t.stock.transferSuccess);
      transferForm.resetFields();
      setTransferOpen(false);
      loadStock();
    } catch (err) {
      message.error(err.response?.data?.message || t.stock.error);
    }
  };

  const itemOptions = items.map((i) => ({ label: `${i.sku} — ${i.name}`, value: i.id }));

  const balanceColumns = [
    { title: t.stock.item, key: 'item', render: (_, r) => r.item ? `${r.item.sku} — ${r.item.name}` : r.itemId },
    { title: t.stock.bin, key: 'bin', render: (_, r) => r.bin ? <Tag color="blue">{r.bin.code}</Tag> : r.binId },
    { title: t.warehouses.type, key: 'binType', render: (_, r) => r.bin?.type || '-' },
    { title: t.stock.batchNumber, dataIndex: 'batchNumber', key: 'batchNumber', render: (v) => v || '-' },
    { title: t.stock.quantity, dataIndex: 'quantity', key: 'quantity', render: (q) => <Tag color={q > 0 ? 'green' : 'default'}>{q}</Tag> },
  ];

  const movementColumns = [
    { title: t.stock.type, dataIndex: 'type', key: 'type', render: (v) => <Tag color={MOVEMENT_COLORS[v] || 'default'}>{v}</Tag> },
    { title: t.stock.item, key: 'item', render: (_, r) => r.item ? `${r.item.sku} — ${r.item.name}` : r.itemId },
    { title: t.stock.fromBin, key: 'fromBin', render: (_, r) => r.fromBin?.code || '-' },
    { title: t.stock.toBin, key: 'toBin', render: (_, r) => r.toBin?.code || '-' },
    { title: t.stock.quantity, dataIndex: 'quantity', key: 'quantity' },
    { title: t.stock.reference, dataIndex: 'reference', key: 'reference', render: (v) => v || '-' },
    { title: t.stock.performedBy, key: 'performedBy', render: (_, r) => r.performedBy?.name || r.performedById },
    { title: t.stock.date, dataIndex: 'createdAt', key: 'createdAt', render: (v) => new Date(v).toLocaleString() },
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Title level={4} style={{ margin: 0 }}>{t.stock.title}</Title>
        {canOperate && (
          <Space>
            <Button type="primary" onClick={() => setReceiveOpen(true)}>
              {t.stock.receive}
            </Button>
            <Button onClick={() => setTransferOpen(true)}>
              {t.stock.transfer}
            </Button>
          </Space>
        )}
      </div>

      <Tabs
        items={[
          {
            key: 'balances',
            label: t.stock.balancesTab,
            children: <Table rowKey="id" loading={loading} columns={balanceColumns} dataSource={balances} />,
          },
          {
            key: 'movements',
            label: t.stock.movementsTab,
            children: <Table rowKey="id" loading={loading} columns={movementColumns} dataSource={movements} />,
          },
        ]}
      />

      {/* Receive Modal */}
      <Modal
        title={t.stock.receive}
        open={receiveOpen}
        onCancel={() => setReceiveOpen(false)}
        onOk={() => receiveForm.submit()}
        okText={t.stock.save}
      >
        <Form form={receiveForm} layout="vertical" onFinish={handleReceive} initialValues={{ quantity: 1 }}>
          <Form.Item label={t.stock.item} name="itemId" rules={[{ required: true, message: t.stock.required }]}>
            <Select showSearch optionFilterProp="label" options={itemOptions} />
          </Form.Item>
          <Form.Item label={t.stock.toBin} name="toBinId" rules={[{ required: true, message: t.stock.required }]}>
            <Select showSearch optionFilterProp="label" options={bins} />
          </Form.Item>
          <Form.Item label={t.stock.quantity} name="quantity" rules={[{ required: true, message: t.stock.required }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t.stock.batchNumber} name="batchNumber">
            <Input />
          </Form.Item>
          <Form.Item label={t.stock.serialNumber} name="serialNumber">
            <Input />
          </Form.Item>
          <Form.Item label={t.stock.reference} name="reference">
            <Input />
          </Form.Item>
          <Form.Item label={t.stock.reason} name="reason">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        title={t.stock.transfer}
        open={transferOpen}
        onCancel={() => setTransferOpen(false)}
        onOk={() => transferForm.submit()}
        okText={t.stock.save}
      >
        <Form form={transferForm} layout="vertical" onFinish={handleTransfer} initialValues={{ quantity: 1 }}>
          <Form.Item label={t.stock.item} name="itemId" rules={[{ required: true, message: t.stock.required }]}>
            <Select showSearch optionFilterProp="label" options={itemOptions} />
          </Form.Item>
          <Form.Item label={t.stock.fromBin} name="fromBinId" rules={[{ required: true, message: t.stock.required }]}>
            <Select showSearch optionFilterProp="label" options={bins} />
          </Form.Item>
          <Form.Item label={t.stock.toBin} name="toBinId" rules={[{ required: true, message: t.stock.required }]}>
            <Select showSearch optionFilterProp="label" options={bins} />
          </Form.Item>
          <Form.Item label={t.stock.quantity} name="quantity" rules={[{ required: true, message: t.stock.required }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t.stock.batchNumber} name="batchNumber">
            <Input />
          </Form.Item>
          <Form.Item label={t.stock.reference} name="reference">
            <Input />
          </Form.Item>
          <Form.Item label={t.stock.reason} name="reason">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
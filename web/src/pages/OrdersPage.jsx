import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Tag,
  Space,
  Typography,
  message,
} from 'antd';
import api from '../api';

const { Title } = Typography;

const STATUS_COLORS = {
  NEW: 'default',
  RESERVED: 'blue',
  PICKING: 'cyan',
  READY: 'purple',
  WITH_COURIER: 'gold',
  DELIVERED: 'green',
  FAILED: 'red',
  RETURNED: 'volcano',
  CANCELLED: 'default',
};

export default function OrdersPage({ user, t }) {
  const [orders, setOrders] = useState([]);
  const [merchants, setMerchants] = useState([]);
  const [items, setItems] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [bins, setBins] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [actionModal, setActionModal] = useState(null); // { type: 'handover'|'deliver'|'fail'|'return', order }

  const [createForm] = Form.useForm();
  const [actionForm] = Form.useForm();

  const isMerchant = user.role === 'MERCHANT';
  const isStaff = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'].includes(user.role);
  const canCreate = ['ADMIN', 'WAREHOUSE_MANAGER', 'MERCHANT'].includes(user.role);
  const canDeliver = ['ADMIN', 'WAREHOUSE_MANAGER', 'COURIER'].includes(user.role);

  const loadOrders = () => {
    api.get('/orders')
      .then((res) => setOrders(res.data.orders || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
    if (canCreate) {
      api.get('/items').then((res) => setItems(res.data.items || [])).catch(() => {});
      if (!isMerchant) {
        api.get('/merchants').then((res) => setMerchants(res.data.merchants || [])).catch(() => {});
      }
    }
    if (isStaff) {
      api.get('/orders/couriers').then((res) => setCouriers(res.data.couriers || [])).catch(() => {});
      api.get('/warehouses')
        .then((res) => {
          const allBins = (res.data.warehouses || []).flatMap((wh) =>
            (wh.bins || []).map((bin) => ({
              label: `${wh.code} — ${bin.code} (${bin.type})`,
              value: bin.id,
            }))
          );
          setBins(allBins);
        })
        .catch(() => {});
    }
  }, [canCreate, isMerchant, isStaff]);

  const handleCreate = async (values) => {
    try {
      await api.post('/orders', values);
      createForm.resetFields();
      setCreateOpen(false);
      loadOrders();
    } catch (err) {
      message.error(err.response?.data?.message || t.orders.error);
    }
  };

  const runDirectAction = async (orderId, action) => {
    try {
      await api.post(`/orders/${orderId}/${action}`);
      loadOrders();
    } catch (err) {
      message.error(err.response?.data?.message || t.orders.error);
    }
  };

  const handleActionSubmit = async (values) => {
    try {
      await api.post(`/orders/${actionModal.order.id}/${actionModal.type}`, values);
      actionForm.resetFields();
      setActionModal(null);
      loadOrders();
    } catch (err) {
      message.error(err.response?.data?.message || t.orders.error);
    }
  };

  const columns = [
    { title: t.orders.orderNumber, dataIndex: 'orderNumber', key: 'orderNumber', render: (v) => <Tag color="blue">{v}</Tag> },
    { title: t.orders.parcelCode, dataIndex: 'parcelCode', key: 'parcelCode', render: (v) => v || '-' },
    { title: t.orders.status, dataIndex: 'status', key: 'status', render: (s) => <Tag color={STATUS_COLORS[s]}>{s}</Tag> },
    ...(!isMerchant ? [{ title: t.orders.merchant, key: 'merchant', render: (_, r) => r.merchant?.businessName || r.merchantId }] : []),
    { title: t.orders.customerName, dataIndex: 'customerName', key: 'customerName' },
    { title: t.orders.customerPhone, dataIndex: 'customerPhone', key: 'customerPhone' },
    { title: t.orders.codAmount, dataIndex: 'codAmount', key: 'codAmount' },
    { title: t.orders.courier, key: 'courier', render: (_, r) => r.courier?.name || '-' },
    {
      title: '',
      key: 'actions',
      render: (_, r) => (
        <Space wrap>
          {isStaff && r.status === 'NEW' && (
            <Button size="small" type="primary" onClick={() => runDirectAction(r.id, 'reserve')}>
              {t.orders.reserve}
            </Button>
          )}
          {isStaff && r.status === 'RESERVED' && (
            <Button size="small" type="primary" onClick={() => runDirectAction(r.id, 'pack')}>
              {t.orders.pack}
            </Button>
          )}
          {isStaff && r.status === 'READY' && (
            <Button size="small" onClick={() => setActionModal({ type: 'handover', order: r })}>
              {t.orders.handover}
            </Button>
          )}
          {canDeliver && r.status === 'WITH_COURIER' && (
            <>
              <Button size="small" type="primary" onClick={() => setActionModal({ type: 'deliver', order: r })}>
                {t.orders.deliver}
              </Button>
              <Button size="small" danger onClick={() => setActionModal({ type: 'fail', order: r })}>
                {t.orders.fail}
              </Button>
            </>
          )}
          {isStaff && r.status === 'FAILED' && (
            <Button size="small" onClick={() => setActionModal({ type: 'return', order: r })}>
              {t.orders.returnOrder}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const lineColumns = [
    { title: t.orders.item, key: 'item', render: (_, l) => l.item ? `${l.item.sku} — ${l.item.name}` : l.itemId },
    { title: t.orders.quantity, dataIndex: 'quantity', key: 'quantity' },
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>{t.orders.title}</Title>
        {canCreate && (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t.orders.newOrder}
          </Button>
        )}
      </div>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={orders}
        expandable={{
          expandedRowRender: (order) => (
            <Table rowKey="id" size="small" pagination={false} columns={lineColumns} dataSource={order.lines || []} />
          ),
        }}
      />

      {/* Create Order Modal */}
      <Modal
        title={t.orders.newOrder}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        okText={t.orders.save}
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreate}
          initialValues={{ codAmount: 0, lines: [{ quantity: 1 }] }}
        >
          {!isMerchant && (
            <Form.Item label={t.orders.merchant} name="merchantId" rules={[{ required: true, message: t.orders.required }]}>
              <Select options={merchants.map((m) => ({ label: m.businessName, value: m.id }))} />
            </Form.Item>
          )}
          <Form.Item label={t.orders.customerName} name="customerName" rules={[{ required: true, message: t.orders.required }]}>
            <Input />
          </Form.Item>
          <Form.Item label={t.orders.customerPhone} name="customerPhone" rules={[{ required: true, message: t.orders.required }]}>
            <Input />
          </Form.Item>
          <Form.Item label={t.orders.deliveryAddress} name="deliveryAddress" rules={[{ required: true, message: t.orders.required }]}>
            <Input />
          </Form.Item>
          <Form.Item label={t.orders.codAmount} name="codAmount">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>

          <Form.List name="lines">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name }) => (
                  <Space key={key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Form.Item name={[name, 'itemId']} rules={[{ required: true, message: t.orders.required }]}>
                      <Select
                        showSearch
                        optionFilterProp="label"
                        placeholder={t.orders.item}
                        style={{ width: 240 }}
                        options={items.map((i) => ({ label: `${i.sku} — ${i.name}`, value: i.id }))}
                      />
                    </Form.Item>
                    <Form.Item name={[name, 'quantity']} rules={[{ required: true, message: t.orders.required }]}>
                      <InputNumber min={1} placeholder={t.orders.quantity} />
                    </Form.Item>
                    {fields.length > 1 && (
                      <Button danger size="small" onClick={() => remove(name)}>×</Button>
                    )}
                  </Space>
                ))}
                <Button type="dashed" block onClick={() => add({ quantity: 1 })}>
                  + {t.orders.addLine}
                </Button>
              </>
            )}
          </Form.List>
        </Form>
      </Modal>

      {/* Action Modal (Handover / Deliver / Fail / Return) */}
      <Modal
        title={actionModal ? `${actionModal.order.orderNumber} — ${actionModal.type.toUpperCase()}` : ''}
        open={Boolean(actionModal)}
        onCancel={() => {
          setActionModal(null);
          actionForm.resetFields();
        }}
        onOk={() => actionForm.submit()}
        okText={t.orders.save}
      >
        <Form form={actionForm} layout="vertical" onFinish={handleActionSubmit}>
          {actionModal?.type === 'handover' && (
            <Form.Item label={t.orders.courier} name="courierId" rules={[{ required: true, message: t.orders.required }]}>
              <Select options={couriers.map((c) => ({ label: `${c.name} (${c.email})`, value: c.id }))} />
            </Form.Item>
          )}
          {actionModal?.type === 'deliver' && (
            <Form.Item label={t.orders.deliveryProof} name="deliveryProof">
              <Input />
            </Form.Item>
          )}
          {actionModal?.type === 'fail' && (
            <Form.Item label={t.orders.failureReason} name="failureReason" rules={[{ required: true, message: t.orders.required }]}>
              <Input.TextArea rows={2} />
            </Form.Item>
          )}
          {actionModal?.type === 'return' && (
            <Form.Item label={t.orders.inspectionBin} name="toBinId" rules={[{ required: true, message: t.orders.required }]}>
              <Select showSearch optionFilterProp="label" options={bins} />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </Space>
  );
}
import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  Tag,
  Space,
  Typography,
  message,
} from 'antd';
import api from '../api';

const { Title } = Typography;

const TRACKING_LEVELS = ['SKU', 'BATCH', 'SERIAL'];

export default function ItemsPage({ user, t }) {
  const [items, setItems] = useState([]);
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const isMerchant = user.role === 'MERCHANT';
  const canCreate = ['ADMIN', 'WAREHOUSE_MANAGER', 'MERCHANT'].includes(user.role);

  const loadItems = () => {
    api.get('/items')
      .then((res) => setItems(res.data.items || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadItems();
    if (!isMerchant) {
      api.get('/merchants')
        .then((res) => setMerchants(res.data.merchants || []))
        .catch(() => {});
    }
  }, [isMerchant]);

  const handleSearchBarcode = async (value) => {
    const code = value.trim();
    if (!code) {
      loadItems();
      return;
    }
    try {
      const res = await api.get(`/items/barcode/${encodeURIComponent(code)}`);
      setItems([res.data.item]);
    } catch {
      message.warning(t.items.notFound);
      setItems([]);
    }
  };

  const handleCreate = async (values) => {
    try {
      await api.post('/items', values);
      form.resetFields();
      setOpen(false);
      loadItems();
    } catch {
      message.error(t.items.createError);
    }
  };

  const columns = [
    { title: t.items.sku, dataIndex: 'sku', key: 'sku', render: (v) => <Tag color="blue">{v}</Tag> },
    { title: t.items.barcode, dataIndex: 'barcode', key: 'barcode' },
    { title: t.items.name, dataIndex: 'name', key: 'name' },
    ...(!isMerchant
      ? [{ title: t.items.merchant, key: 'merchant', render: (_, row) => row.merchant?.businessName || row.merchantId }]
      : []),
    { title: t.items.category, dataIndex: 'category', key: 'category' },
    { title: t.items.unit, dataIndex: 'unit', key: 'unit' },
    {
      title: t.items.trackingLevel,
      dataIndex: 'trackingLevel',
      key: 'trackingLevel',
      render: (v) => <Tag color="purple">{v}</Tag>,
    },
    { title: t.items.referencePrice, dataIndex: 'referencePrice', key: 'referencePrice' },
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Title level={4} style={{ margin: 0 }}>{t.items.title}</Title>
        <Space>
          <Input.Search
            allowClear
            placeholder={t.items.searchBarcode}
            onSearch={handleSearchBarcode}
            style={{ width: 220 }}
          />
          {canCreate && (
            <Button type="primary" onClick={() => setOpen(true)}>
              {t.items.addItem}
            </Button>
          )}
        </Space>
      </div>

      <Table rowKey="id" loading={loading} columns={columns} dataSource={items} />

      <Modal
        title={t.items.addItem}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        okText={t.items.save}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreate}
          initialValues={{ unit: 'piece', trackingLevel: 'SKU', requiresExpiry: false }}
        >
          {!isMerchant && (
            <Form.Item
              label={t.items.merchant}
              name="merchantId"
              rules={[{ required: true, message: t.items.required }]}
            >
              <Select options={merchants.map((m) => ({ label: m.businessName, value: m.id }))} />
            </Form.Item>
          )}
          <Form.Item label={t.items.sku} name="sku" rules={[{ required: true, message: t.items.required }]}>
            <Input placeholder="TSHIRT-BLK-L" />
          </Form.Item>
          <Form.Item label={t.items.barcode} name="barcode" rules={[{ required: true, message: t.items.required }]}>
            <Input placeholder="6281234567890" />
          </Form.Item>
          <Form.Item label={t.items.name} name="name" rules={[{ required: true, message: t.items.required }]}>
            <Input />
          </Form.Item>
          <Form.Item label={t.items.category} name="category">
            <Input />
          </Form.Item>
          <Form.Item label={t.items.unit} name="unit">
            <Input />
          </Form.Item>
          <Form.Item label={t.items.trackingLevel} name="trackingLevel">
            <Select options={TRACKING_LEVELS.map((lvl) => ({ label: lvl, value: lvl }))} />
          </Form.Item>
          <Form.Item label={t.items.requiresExpiry} name="requiresExpiry" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item label={t.items.referencePrice} name="referencePrice">
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>
          <Form.Item label={t.items.costPrice} name="costPrice">
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
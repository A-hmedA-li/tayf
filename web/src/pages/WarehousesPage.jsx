import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, Tag, Space, Typography, message } from 'antd';
import api from '../api';

const { Title, Text } = Typography;

const BIN_TYPES = ['AVAILABLE', 'HOLD_INSPECTION', 'DAMAGED', 'REJECTED'];
const BIN_COLORS = {
  AVAILABLE: 'green',
  HOLD_INSPECTION: 'gold',
  DAMAGED: 'red',
  REJECTED: 'volcano',
};

export default function WarehousesPage({ user, t }) {
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [whOpen, setWhOpen] = useState(false);
  const [binWarehouseId, setBinWarehouseId] = useState(null);
  const [whForm] = Form.useForm();
  const [binForm] = Form.useForm();

  const canManage = ['ADMIN', 'WAREHOUSE_MANAGER'].includes(user.role);

  const loadWarehouses = () => {
    api.get('/warehouses')
      .then((res) => setWarehouses(res.data.warehouses || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWarehouses();
  }, []);

  const handleCreateWarehouse = async (values) => {
    try {
      await api.post('/warehouses', values);
      whForm.resetFields();
      setWhOpen(false);
      loadWarehouses();
    } catch {
      message.error(t.warehouses.createError);
    }
  };

  const handleCreateBin = async (values) => {
    try {
      await api.post(`/warehouses/${binWarehouseId}/bins`, values);
      binForm.resetFields();
      setBinWarehouseId(null);
      loadWarehouses();
    } catch {
      message.error(t.warehouses.createError);
    }
  };

  const columns = [
    { title: t.warehouses.code, dataIndex: 'code', key: 'code', render: (v) => <Tag color="blue">{v}</Tag> },
    { title: t.warehouses.name, dataIndex: 'name', key: 'name' },
    { title: t.warehouses.address, dataIndex: 'address', key: 'address' },
    { title: t.warehouses.binsCount, key: 'binsCount', render: (_, row) => row.bins?.length || 0 },
    ...(canManage
      ? [{
          title: '',
          key: 'actions',
          render: (_, row) => (
            <Button size="small" onClick={() => setBinWarehouseId(row.id)}>
              {t.warehouses.addBin}
            </Button>
          ),
        }]
      : []),
  ];

  const binColumns = [
    { title: t.warehouses.code, dataIndex: 'code', key: 'code' },
    { title: t.warehouses.zone, dataIndex: 'zone', key: 'zone' },
    { title: t.warehouses.aisle, dataIndex: 'aisle', key: 'aisle' },
    { title: t.warehouses.shelf, dataIndex: 'shelf', key: 'shelf' },
    { title: t.warehouses.binLabel, dataIndex: 'binLabel', key: 'binLabel' },
    {
      title: t.warehouses.type,
      dataIndex: 'type',
      key: 'type',
      render: (type) => <Tag color={BIN_COLORS[type] || 'default'}>{type}</Tag>,
    },
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>{t.warehouses.title}</Title>
        {canManage && (
          <Button type="primary" onClick={() => setWhOpen(true)}>
            {t.warehouses.addWarehouse}
          </Button>
        )}
      </div>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={warehouses}
        expandable={{
          expandedRowRender: (wh) =>
            wh.bins?.length ? (
              <Table rowKey="id" size="small" pagination={false} columns={binColumns} dataSource={wh.bins} />
            ) : (
              <Text type="secondary">{t.warehouses.noBins}</Text>
            ),
        }}
      />

      <Modal
        title={t.warehouses.addWarehouse}
        open={whOpen}
        onCancel={() => setWhOpen(false)}
        onOk={() => whForm.submit()}
        okText={t.warehouses.save}
      >
        <Form form={whForm} layout="vertical" onFinish={handleCreateWarehouse}>
          <Form.Item label={t.warehouses.name} name="name" rules={[{ required: true, message: t.warehouses.required }]}>
            <Input placeholder="Tartus Main" />
          </Form.Item>
          <Form.Item label={t.warehouses.code} name="code" rules={[{ required: true, message: t.warehouses.required }]}>
            <Input placeholder="WH1" />
          </Form.Item>
          <Form.Item label={t.warehouses.address} name="address">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={t.warehouses.addBin}
        open={Boolean(binWarehouseId)}
        onCancel={() => setBinWarehouseId(null)}
        onOk={() => binForm.submit()}
        okText={t.warehouses.save}
      >
        <Form form={binForm} layout="vertical" onFinish={handleCreateBin} initialValues={{ type: 'AVAILABLE' }}>
          <Form.Item label={t.warehouses.zone} name="zone" rules={[{ required: true, message: t.warehouses.required }]}>
            <Input placeholder="A" />
          </Form.Item>
          <Form.Item label={t.warehouses.aisle} name="aisle" rules={[{ required: true, message: t.warehouses.required }]}>
            <Input placeholder="01" />
          </Form.Item>
          <Form.Item label={t.warehouses.shelf} name="shelf" rules={[{ required: true, message: t.warehouses.required }]}>
            <Input placeholder="S2" />
          </Form.Item>
          <Form.Item label={t.warehouses.binLabel} name="binLabel" rules={[{ required: true, message: t.warehouses.required }]}>
            <Input placeholder="B3" />
          </Form.Item>
          <Form.Item label={t.warehouses.type} name="type">
            <Select options={BIN_TYPES.map((type) => ({ label: type, value: type }))} />
          </Form.Item>
          <Form.Item label={t.warehouses.code} name="code">
            <Input placeholder={t.warehouses.autoCodeHint} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
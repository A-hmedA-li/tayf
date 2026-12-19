import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Tag, Space, Typography, message } from 'antd';
import api from '../api';

const { Title } = Typography;

export default function MerchantsPage({ user, t }) {
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const canManage = ['ADMIN', 'WAREHOUSE_MANAGER'].includes(user.role);

  const loadMerchants = () => {
    api.get('/merchants')
      .then((res) => setMerchants(res.data.merchants || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMerchants();
  }, []);

  const handleCreate = async (values) => {
    try {
      await api.post('/merchants', values);
      form.resetFields();
      setOpen(false);
      loadMerchants();
    } catch {
      message.error(t.merchants.createError);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
    { title: t.merchants.businessName, dataIndex: 'businessName', key: 'businessName' },
    { title: t.merchants.contactName, dataIndex: 'contactName', key: 'contactName' },
    { title: t.merchants.phone, dataIndex: 'phone', key: 'phone' },
    { title: t.merchants.address, dataIndex: 'address', key: 'address' },
    {
      title: t.merchants.linked,
      dataIndex: 'userId',
      key: 'userId',
      render: (userId) =>
        userId ? <Tag color="green">#{userId}</Tag> : <Tag>{t.merchants.unlinked}</Tag>,
    },
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>{t.merchants.title}</Title>
        {canManage && (
          <Button type="primary" onClick={() => setOpen(true)}>
            {t.merchants.addMerchant}
          </Button>
        )}
      </div>

      <Table rowKey="id" loading={loading} columns={columns} dataSource={merchants} />

      <Modal
        title={t.merchants.addMerchant}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        okText={t.merchants.save}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item
            label={t.merchants.businessName}
            name="businessName"
            rules={[{ required: true, message: t.merchants.required }]}
          >
            <Input />
          </Form.Item>
          <Form.Item label={t.merchants.contactName} name="contactName">
            <Input />
          </Form.Item>
          <Form.Item label={t.merchants.phone} name="phone">
            <Input />
          </Form.Item>
          <Form.Item label={t.merchants.address} name="address">
            <Input />
          </Form.Item>
          <Form.Item label={t.merchants.userId} name="userId">
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
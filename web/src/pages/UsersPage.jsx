import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Tag,
  Space,
  Typography,
  message,
} from 'antd';
import api from '../api';

const { Title } = Typography;

const ROLES = [
  'ADMIN',
  'WAREHOUSE_MANAGER',
  'WAREHOUSE_STAFF',
  'MERCHANT',
  'COURIER',
  'ACCOUNTANT',
  'AUDITOR',
];

export default function UsersPage({ t }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const loadUsers = () => {
    api.get('/auth/users')
      .then((res) => setUsers(res.data.users || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (values) => {
    try {
      await api.post('/auth/register', values);
      message.success(t.users.createdMsg);
      form.resetFields();
      setOpen(false);
      loadUsers();
    } catch (err) {
      message.error(err.response?.data?.message || t.users.error);
    }
  };

  const handleToggleActive = async (userId, isActive) => {
    try {
      await api.patch(`/auth/users/${userId}/active`, { isActive });
      loadUsers();
    } catch (err) {
      message.error(err.response?.data?.message || t.users.error);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
    { title: t.users.name, dataIndex: 'name', key: 'name' },
    { title: t.users.email, dataIndex: 'email', key: 'email' },
    { title: t.users.role, dataIndex: 'role', key: 'role', render: (r) => <Tag color="blue">{r}</Tag> },
    {
      title: t.users.status,
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive, row) => (
        <Switch
          checked={isActive}
          checkedChildren={t.users.active}
          unCheckedChildren={t.users.inactive}
          onChange={(checked) => handleToggleActive(row.id, checked)}
        />
      ),
    },
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>{t.users.title}</Title>
        <Button type="primary" onClick={() => setOpen(true)}>
          {t.users.addUser}
        </Button>
      </div>

      <Table rowKey="id" loading={loading} columns={columns} dataSource={users} />

      <Modal
        title={t.users.addUser}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        okText={t.users.save}
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} initialValues={{ role: 'COURIER' }}>
          <Form.Item label={t.users.name} name="name" rules={[{ required: true, message: t.users.required }]}>
            <Input />
          </Form.Item>
          <Form.Item label={t.users.email} name="email" rules={[{ required: true, message: t.users.required }]}>
            <Input type="email" />
          </Form.Item>
          <Form.Item label={t.users.password} name="password" rules={[{ required: true, message: t.users.required }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item label={t.users.role} name="role">
            <Select options={ROLES.map((r) => ({ label: r, value: r }))} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
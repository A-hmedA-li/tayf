import { useState } from 'react';
import { Card, Form, Input, Select, Button, Typography, Alert } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';

const { Title, Text } = Typography;

const ROLES = [
  'ADMIN',
  'WAREHOUSE_MANAGER',
  'WAREHOUSE_STAFF',
  'MERCHANT',
  'COURIER',
  'ACCOUNTANT',
  'AUDITOR',
];

export default function SignupPage({ t }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleFinish = async (values) => {
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/register', values);
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || t.auth.signupFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card style={{ width: '100%', maxWidth: 400 }}>
      <Title level={3} style={{ textAlign: 'center', marginBottom: 24 }}>
        {t.auth.signup}
      </Title>
      {error && <Alert type="error" message={error} style={{ marginBottom: 16 }} />}
      <Form layout="vertical" onFinish={handleFinish} initialValues={{ role: 'WAREHOUSE_STAFF' }}>
        <Form.Item
          label={t.auth.name}
          name="name"
          rules={[{ required: true, message: t.auth.nameRequired }]}
        >
          <Input placeholder="Ahmed" />
        </Form.Item>
        <Form.Item
          label={t.auth.email}
          name="email"
          rules={[{ required: true, message: t.auth.emailRequired }]}
        >
          <Input type="email" placeholder="ahmed@tayf.com" />
        </Form.Item>
        <Form.Item
          label={t.auth.password}
          name="password"
          rules={[{ required: true, message: t.auth.passwordRequired }]}
        >
          <Input.Password placeholder="••••••" />
        </Form.Item>
        <Form.Item label={t.auth.role} name="role">
          <Select options={ROLES.map((r) => ({ label: r, value: r }))} />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          {t.auth.signup}
        </Button>
      </Form>
      <div style={{ textAlign: 'center', marginTop: 16 }}>
        <Text>{t.auth.alreadyHaveAccount} </Text>
        <Link to="/login">{t.auth.login}</Link>
      </div>
    </Card>
  );
}
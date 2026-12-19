import { useState } from 'react';
import { Card, Form, Input, Button, Typography, Alert } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';

const { Title, Text } = Typography;

export default function LoginPage({ onLoginSuccess, t }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleFinish = async (values) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/login', values);
      localStorage.setItem('token', res.data.token);
      onLoginSuccess(res.data.user);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || t.auth.loginFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card style={{ width: '100%', maxWidth: 400 }}>
      <Title level={3} style={{ textAlign: 'center', marginBottom: 24 }}>
        {t.auth.login}
      </Title>
      {error && <Alert type="error" message={error} style={{ marginBottom: 16 }} />}
      <Form layout="vertical" onFinish={handleFinish}>
        <Form.Item
          label={t.auth.email}
          name="email"
          rules={[{ required: true, message: t.auth.emailRequired }]}
        >
          <Input type="email" placeholder="admin@tayf.com" />
        </Form.Item>
        <Form.Item
          label={t.auth.password}
          name="password"
          rules={[{ required: true, message: t.auth.passwordRequired }]}
        >
          <Input.Password placeholder="••••••" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          {t.auth.login}
        </Button>
      </Form>
      <div style={{ textAlign: 'center', marginTop: 16 }}>
        <Text>{t.auth.noAccount} </Text>
        <Link to="/signup">{t.auth.signup}</Link>
      </div>
    </Card>
  );
}
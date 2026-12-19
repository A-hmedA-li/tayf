import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Button, Space, Tag, Typography, Spin, message } from 'antd';
import api from '../api';

const { Title, Text } = Typography;

export default function LandingPage({ user, t }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/reports/summary')
      .then((res) => setSummary(res.data))
      .finally(() => setLoading(false));
  }, []);

  const downloadExcel = async (endpoint, filename) => {
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      message.error(t.dashboard.exportError);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <Spin size="large" />
      </div>
    );
  }

  const canExportStock = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'AUDITOR', 'MERCHANT'].includes(user.role);
  const canExportOrders = ['ADMIN', 'WAREHOUSE_MANAGER', 'ACCOUNTANT', 'AUDITOR', 'MERCHANT'].includes(user.role);

  return (
    <Space orientation="vertical" size="large" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <Title level={4} style={{ margin: 0 }}>{t.dashboard.title}</Title>
          <Text type="secondary">
            {user.name} • <Tag color="blue">{user.role}</Tag>
          </Text>
        </div>

        <Space wrap>
          {canExportStock && (
            <Button onClick={() => downloadExcel('/reports/export/stock', 'tayf-stock.xlsx')}>
              {t.dashboard.exportStock}
            </Button>
          )}
          {canExportOrders && (
            <Button type="primary" onClick={() => downloadExcel('/reports/export/orders', 'tayf-orders.xlsx')}>
              {t.dashboard.exportOrders}
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.availableUnits} value={summary?.totalUnitsAvailable ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.reservedUnits} value={summary?.totalUnitsReserved ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.onHandUnits} value={summary?.totalUnitsOnHand ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.totalOrders} value={summary?.totalOrders ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.deliveredOrders} value={summary?.ordersByStatus?.DELIVERED ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.unsettledCod} value={summary?.unsettledCodAmount ?? 0} precision={2} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.openIncidents} value={summary?.openIncidents ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.pendingCounts} value={summary?.pendingCounts ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.avgPackMinutes} value={summary?.avgPackMinutes ?? 0} /></Card>
        </Col>
        <Col xs={24} sm={12} md={8}>
          <Card><Statistic title={t.dashboard.avgDeliveryHours} value={summary?.avgDeliveryHours ?? 0} /></Card>
        </Col>
      </Row>
    </Space>
  );
}
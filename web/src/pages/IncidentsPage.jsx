import { useEffect, useState } from 'react';
import {
  Table,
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

const INCIDENT_TYPES = ['SHORTAGE', 'DAMAGE', 'TAMPERING', 'OTHER'];
const NEXT_STATUS = {
  NEW: 'UNDER_REVIEW',
  UNDER_REVIEW: 'RESOLVED',
  RESOLVED: 'CLOSED',
};
const STATUS_COLORS = {
  NEW: 'red',
  UNDER_REVIEW: 'gold',
  RESOLVED: 'blue',
  CLOSED: 'green',
};

export default function IncidentsPage({ user, t }) {
  const [incidents, setIncidents] = useState([]);
  const [items, setItems] = useState([]);
  const [bins, setBins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [activeIncident, setActiveIncident] = useState(null);
  const [reportForm] = Form.useForm();
  const [statusForm] = Form.useForm();

  const canReport = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'].includes(user.role);
  const canManage = ['ADMIN', 'WAREHOUSE_MANAGER'].includes(user.role);

  const loadIncidents = () => {
    api.get('/incidents')
      .then((res) => setIncidents(res.data.incidents || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadIncidents();
    if (canReport) {
      Promise.all([api.get('/items'), api.get('/warehouses')])
        .then(([itemsRes, whRes]) => {
          setItems(itemsRes.data.items || []);
          const allBins = (whRes.data.warehouses || []).flatMap((wh) =>
            (wh.bins || []).map((bin) => ({
              label: `${wh.code} — ${bin.code}`,
              value: bin.id,
            }))
          );
          setBins(allBins);
        })
        .catch(() => {});
    }
  }, [canReport]);

  const handleReport = async (values) => {
    try {
      await api.post('/incidents', values);
      reportForm.resetFields();
      setReportOpen(false);
      loadIncidents();
    } catch (err) {
      message.error(err.response?.data?.message || t.incidents.error);
    }
  };

  const openAdvanceModal = (incident) => {
    statusForm.setFieldsValue({ resolution: incident.resolution || '' });
    setActiveIncident(incident);
  };

  const handleAdvanceStatus = async (values) => {
    const next = NEXT_STATUS[activeIncident.status];
    if (next === 'CLOSED' && !values.resolution?.trim()) {
      message.warning(t.incidents.resolutionRequired);
      return;
    }

    try {
      await api.patch(`/incidents/${activeIncident.id}/status`, {
        status: next,
        resolution: values.resolution,
      });
      setActiveIncident(null);
      statusForm.resetFields();
      loadIncidents();
    } catch (err) {
      message.error(err.response?.data?.message || t.incidents.error);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
    { title: t.incidents.type, dataIndex: 'type', key: 'type', render: (v) => <Tag color="volcano">{v}</Tag> },
    { title: t.incidents.status, dataIndex: 'status', key: 'status', render: (s) => <Tag color={STATUS_COLORS[s]}>{s}</Tag> },
    { title: t.incidents.item, key: 'item', render: (_, r) => r.item ? `${r.item.sku} — ${r.item.name}` : r.itemId },
    { title: t.incidents.bin, key: 'bin', render: (_, r) => r.bin?.code || '-' },
    { title: t.incidents.quantity, dataIndex: 'quantity', key: 'quantity' },
    { title: t.incidents.description, dataIndex: 'description', key: 'description' },
    { title: t.incidents.resolution, dataIndex: 'resolution', key: 'resolution', render: (v) => v || '-' },
    { title: t.incidents.reportedBy, key: 'reportedBy', render: (_, r) => r.reportedBy?.name || r.reportedById },
    ...(canManage
      ? [{
          title: '',
          key: 'actions',
          render: (_, r) =>
            NEXT_STATUS[r.status] ? (
              <Button size="small" onClick={() => openAdvanceModal(r)}>
                {NEXT_STATUS[r.status]}
              </Button>
            ) : null,
        }]
      : []),
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>{t.incidents.title}</Title>
        {canReport && (
          <Button type="primary" danger onClick={() => setReportOpen(true)}>
            {t.incidents.report}
          </Button>
        )}
      </div>

      <Table rowKey="id" loading={loading} columns={columns} dataSource={incidents} />

      <Modal
        title={t.incidents.report}
        open={reportOpen}
        onCancel={() => setReportOpen(false)}
        onOk={() => reportForm.submit()}
        okText={t.incidents.save}
      >
        <Form form={reportForm} layout="vertical" onFinish={handleReport} initialValues={{ type: 'SHORTAGE', quantity: 1 }}>
          <Form.Item label={t.incidents.type} name="type" rules={[{ required: true, message: t.incidents.required }]}>
            <Select options={INCIDENT_TYPES.map((type) => ({ label: type, value: type }))} />
          </Form.Item>
          <Form.Item label={t.incidents.item} name="itemId" rules={[{ required: true, message: t.incidents.required }]}>
            <Select showSearch optionFilterProp="label" options={items.map((i) => ({ label: `${i.sku} — ${i.name}`, value: i.id }))} />
          </Form.Item>
          <Form.Item label={t.incidents.bin} name="binId">
            <Select allowClear showSearch optionFilterProp="label" options={bins} />
          </Form.Item>
          <Form.Item label={t.incidents.quantity} name="quantity" rules={[{ required: true, message: t.incidents.required }]}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t.incidents.estimatedValue} name="estimatedValue">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t.incidents.description} name="description" rules={[{ required: true, message: t.incidents.required }]}>
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`${t.incidents.advanceStatus}: ${activeIncident ? NEXT_STATUS[activeIncident.status] : ''}`}
        open={Boolean(activeIncident)}
        onCancel={() => setActiveIncident(null)}
        onOk={() => statusForm.submit()}
        okText={t.incidents.save}
      >
        <Form form={statusForm} layout="vertical" onFinish={handleAdvanceStatus}>
          <Form.Item label={t.incidents.resolution} name="resolution">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
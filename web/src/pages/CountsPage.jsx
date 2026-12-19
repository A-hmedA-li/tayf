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

const { Title, Text } = Typography;

const STATUS_COLORS = {
  OPEN: 'blue',
  SUBMITTED: 'gold',
  APPROVED: 'green',
  REJECTED: 'red',
};

export default function CountsPage({ user, t }) {
  const [counts, setCounts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitCount, setSubmitCount] = useState(null);
  const [countedValues, setCountedValues] = useState({});
  const [createForm] = Form.useForm();

  const canOperate = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF'].includes(user.role);
  const canApprove = ['ADMIN', 'WAREHOUSE_MANAGER'].includes(user.role);

  const loadCounts = () => {
    api.get('/counts')
      .then((res) => setCounts(res.data.counts || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCounts();
    if (canOperate) {
      api.get('/warehouses')
        .then((res) => setWarehouses(res.data.warehouses || []))
        .catch(() => {});
    }
  }, [canOperate]);

  const handleCreate = async (values) => {
    try {
      await api.post('/counts', values);
      createForm.resetFields();
      setCreateOpen(false);
      loadCounts();
    } catch (err) {
      message.error(err.response?.data?.message || t.counts.error);
    }
  };

  const openSubmitModal = (count) => {
    const initial = {};
    (count.lines || []).forEach((line) => {
      initial[line.id] = line.countedQty ?? 0;
    });
    setCountedValues(initial);
    setSubmitCount(count);
  };

  const handleSubmitLines = async () => {
    try {
      const lines = (submitCount.lines || []).map((line) => ({
        id: line.id,
        countedQty: countedValues[line.id] ?? 0,
      }));
      await api.post(`/counts/${submitCount.id}/submit`, { lines });
      setSubmitCount(null);
      loadCounts();
    } catch (err) {
      message.error(err.response?.data?.message || t.counts.error);
    }
  };

  const handleApprove = async (id) => {
    try {
      await api.post(`/counts/${id}/approve`);
      message.success(t.counts.approvedMsg);
      loadCounts();
    } catch (err) {
      message.error(err.response?.data?.message || t.counts.error);
    }
  };

  const handleReject = async (id) => {
    try {
      await api.post(`/counts/${id}/reject`);
      message.info(t.counts.rejectedMsg);
      loadCounts();
    } catch (err) {
      message.error(err.response?.data?.message || t.counts.error);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 70 },
    { title: t.counts.warehouse, key: 'warehouse', render: (_, r) => r.warehouse?.name || r.warehouseId },
    { title: t.counts.status, dataIndex: 'status', key: 'status', render: (s) => <Tag color={STATUS_COLORS[s]}>{s}</Tag> },
    { title: t.counts.createdBy, key: 'createdBy', render: (_, r) => r.createdBy?.name || r.createdById },
    { title: t.counts.approvedBy, key: 'approvedBy', render: (_, r) => r.approvedBy?.name || '-' },
    { title: t.counts.notes, dataIndex: 'notes', key: 'notes', render: (v) => v || '-' },
    {
      title: '',
      key: 'actions',
      render: (_, r) => (
        <Space>
          {canOperate && r.status === 'OPEN' && r.lines?.length > 0 && (
            <Button size="small" type="primary" onClick={() => openSubmitModal(r)}>
              {t.counts.submitCount}
            </Button>
          )}
          {canApprove && r.status === 'SUBMITTED' && r.createdById !== user.id && (
            <>
              <Button size="small" type="primary" onClick={() => handleApprove(r.id)}>
                {t.counts.approve}
              </Button>
              <Button size="small" danger onClick={() => handleReject(r.id)}>
                {t.counts.reject}
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  const lineColumns = [
    { title: t.counts.item, key: 'item', render: (_, l) => l.item ? `${l.item.sku} — ${l.item.name}` : l.itemId },
    { title: t.counts.bin, key: 'bin', render: (_, l) => l.bin ? <Tag color="blue">{l.bin.code}</Tag> : l.binId },
    {
      title: t.counts.expectedQty,
      dataIndex: 'expectedQty',
      key: 'expectedQty',
      render: (v) => (v === undefined ? <Text type="secondary">{t.counts.hidden}</Text> : v),
    },
    { title: t.counts.countedQty, dataIndex: 'countedQty', key: 'countedQty', render: (v) => v ?? '-' },
    {
      title: t.counts.variance,
      dataIndex: 'variance',
      key: 'variance',
      render: (v) => {
        if (v === undefined || v === null) return '-';
        return <Tag color={v === 0 ? 'green' : 'volcano'}>{v > 0 ? `+${v}` : v}</Tag>;
      },
    },
  ];

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title level={4} style={{ margin: 0 }}>{t.counts.title}</Title>
        {canOperate && (
          <Button type="primary" onClick={() => setCreateOpen(true)}>
            {t.counts.newCount}
          </Button>
        )}
      </div>

      <Table
        rowKey="id"
        loading={loading}
        columns={columns}
        dataSource={counts}
        expandable={{
          expandedRowRender: (count) =>
            count.lines?.length ? (
              <Table rowKey="id" size="small" pagination={false} columns={lineColumns} dataSource={count.lines} />
            ) : (
              <Text type="secondary">{t.counts.noLines}</Text>
            ),
        }}
      />

      <Modal
        title={t.counts.newCount}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        okText={t.counts.save}
      >
        <Form form={createForm} layout="vertical" onFinish={handleCreate}>
          <Form.Item label={t.counts.warehouse} name="warehouseId" rules={[{ required: true, message: t.counts.required }]}>
            <Select options={warehouses.map((w) => ({ label: `${w.code} — ${w.name}`, value: w.id }))} />
          </Form.Item>
          <Form.Item label={t.counts.notes} name="notes">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`${t.counts.submitCount} #${submitCount?.id || ''}`}
        open={Boolean(submitCount)}
        onCancel={() => setSubmitCount(null)}
        onOk={handleSubmitLines}
        okText={t.counts.save}
      >
        <Space orientation="vertical" size="small" style={{ width: '100%' }}>
          {(submitCount?.lines || []).map((line) => (
            <div key={line.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <Text>
                {line.item ? `${line.item.sku} — ${line.item.name}` : line.itemId} ({line.bin?.code || line.binId})
              </Text>
              <InputNumber
                min={0}
                value={countedValues[line.id]}
                onChange={(val) => setCountedValues((prev) => ({ ...prev, [line.id]: val ?? 0 }))}
              />
            </div>
          ))}
        </Space>
      </Modal>
    </Space>
  );
}
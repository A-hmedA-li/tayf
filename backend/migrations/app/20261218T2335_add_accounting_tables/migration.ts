#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0c888d3a8283275e9975c8d432d175fbac0c7c09d62d41d4d25313afc2a5449c/contract';
import startContract from '../../snapshots/0c888d3a8283275e9975c8d432d175fbac0c7c09d62d41d4d25313afc2a5449c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e5d1f5e4a0475e2fb189f6bd6b9f3fd07dc7490ca1cb867777e3b0d989c93fdf/contract';
import endContract from '../../snapshots/e5d1f5e4a0475e2fb189f6bd6b9f3fd07dc7490ca1cb867777e3b0d989c93fdf/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'cod_records',
        columns: [
          col('amount', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('collected_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('courier_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('order_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('settled_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('settled_by_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('COLLECTED'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'cod_records_status_check_9d7c2253',
            sql`"status" IN ('COLLECTED', 'SETTLED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'merchant_ledger_entries',
        columns: [
          col('amount', 'float8', { notNull: true, codecRef: { codecId: 'pg/float8@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('merchant_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('order_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'merchant_ledger_entries_type_check_b98eb3ee',
            sql`"type" IN ('COD_CREDIT', 'STORAGE_FEE', 'HANDLING_FEE', 'DELIVERY_FEE', 'COMMISSION', 'ADJUSTMENT', 'PAYOUT')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'cod_records',
        constraint: 'cod_records_order_id_key',
        columns: ['order_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'cod_records',
        index: 'cod_records_courier_id_idx_8d2a554b',
        columns: ['courier_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'cod_records',
        index: 'cod_records_settled_by_id_idx_eeae7e93',
        columns: ['settled_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'merchant_ledger_entries',
        index: 'merchant_ledger_entries_created_by_id_idx_2b1d9a03',
        columns: ['created_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'merchant_ledger_entries',
        index: 'merchant_ledger_entries_merchant_id_idx_92be5ce7',
        columns: ['merchant_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'merchant_ledger_entries',
        index: 'merchant_ledger_entries_order_id_idx_39ad19ad',
        columns: ['order_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'cod_records',
        foreignKey: {
          name: 'cod_records_courier_id_fkey',
          columns: ['courier_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'cod_records',
        foreignKey: {
          name: 'cod_records_settled_by_id_fkey',
          columns: ['settled_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'cod_records',
        foreignKey: {
          name: 'cod_records_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'orders', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'merchant_ledger_entries',
        foreignKey: {
          name: 'merchant_ledger_entries_created_by_id_fkey',
          columns: ['created_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'merchant_ledger_entries',
        foreignKey: {
          name: 'merchant_ledger_entries_merchant_id_fkey',
          columns: ['merchant_id'],
          references: { schema: 'public', table: 'merchants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'merchant_ledger_entries',
        foreignKey: {
          name: 'merchant_ledger_entries_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'orders', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);

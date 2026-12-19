#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4a019bbb159393e833c350ca1556753142886b2317e77c5b53258395e31c5f7c/contract';
import endContract from '../../snapshots/4a019bbb159393e833c350ca1556753142886b2317e77c5b53258395e31c5f7c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/714fad2e7c2180d8fcdeb75c676e067b297afe3b41e3edb20b52fc7feeb3ff95/contract';
import startContract from '../../snapshots/714fad2e7c2180d8fcdeb75c676e067b297afe3b41e3edb20b52fc7feeb3ff95/contract.json' with { type: 'json' };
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
        table: 'incidents',
        columns: [
          col('bin_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('closed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('closed_by_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('estimated_value', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('item_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('reported_by_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('resolution', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('NEW'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'incidents_status_check_cb3bf752',
            sql`"status" IN ('NEW', 'UNDER_REVIEW', 'RESOLVED', 'CLOSED')`,
          ),
          checkExpression(
            'incidents_type_check_56895ad3',
            sql`"type" IN ('SHORTAGE', 'DAMAGE', 'TAMPERING', 'OTHER')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'stock_count_lines',
        columns: [
          col('batch_number', 'text', {
            notNull: true,
            default: lit(''),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('bin_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('counted_qty', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('expected_qty', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('item_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('stock_count_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('variance', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'stock_counts',
        columns: [
          col('approved_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('approved_by_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('created_by_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('OPEN'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('warehouse_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'stock_counts_status_check_7aa001ad',
            sql`"status" IN ('OPEN', 'SUBMITTED', 'APPROVED', 'REJECTED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'stock_count_lines',
        constraint: 'stock_count_lines_stock_count_id_item_id_bin_id_batch_number_ke',
        columns: ['stock_count_id', 'item_id', 'bin_id', 'batch_number'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incidents',
        index: 'incidents_bin_id_idx_a269d99e',
        columns: ['bin_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incidents',
        index: 'incidents_closed_by_id_idx_faa103f9',
        columns: ['closed_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incidents',
        index: 'incidents_item_id_idx_4b8ce5fb',
        columns: ['item_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'incidents',
        index: 'incidents_reported_by_id_idx_9dfceb44',
        columns: ['reported_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_count_lines',
        index: 'stock_count_lines_bin_id_idx_a269d99e',
        columns: ['bin_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_count_lines',
        index: 'stock_count_lines_item_id_idx_4b8ce5fb',
        columns: ['item_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_count_lines',
        index: 'stock_count_lines_stock_count_id_idx_eae46c55',
        columns: ['stock_count_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_counts',
        index: 'stock_counts_approved_by_id_idx_0d5fa022',
        columns: ['approved_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_counts',
        index: 'stock_counts_created_by_id_idx_2b1d9a03',
        columns: ['created_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_counts',
        index: 'stock_counts_warehouse_id_idx_ead2e837',
        columns: ['warehouse_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incidents',
        foreignKey: {
          name: 'incidents_bin_id_fkey',
          columns: ['bin_id'],
          references: { schema: 'public', table: 'bins', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incidents',
        foreignKey: {
          name: 'incidents_closed_by_id_fkey',
          columns: ['closed_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incidents',
        foreignKey: {
          name: 'incidents_item_id_fkey',
          columns: ['item_id'],
          references: { schema: 'public', table: 'items', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'incidents',
        foreignKey: {
          name: 'incidents_reported_by_id_fkey',
          columns: ['reported_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_count_lines',
        foreignKey: {
          name: 'stock_count_lines_bin_id_fkey',
          columns: ['bin_id'],
          references: { schema: 'public', table: 'bins', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_count_lines',
        foreignKey: {
          name: 'stock_count_lines_item_id_fkey',
          columns: ['item_id'],
          references: { schema: 'public', table: 'items', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_count_lines',
        foreignKey: {
          name: 'stock_count_lines_stock_count_id_fkey',
          columns: ['stock_count_id'],
          references: { schema: 'public', table: 'stock_counts', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_counts',
        foreignKey: {
          name: 'stock_counts_approved_by_id_fkey',
          columns: ['approved_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_counts',
        foreignKey: {
          name: 'stock_counts_created_by_id_fkey',
          columns: ['created_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_counts',
        foreignKey: {
          name: 'stock_counts_warehouse_id_fkey',
          columns: ['warehouse_id'],
          references: { schema: 'public', table: 'warehouses', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);

#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/54f838ec954d7ab93d7f8c728e9bd17ae320a6c7f83b7820ce0e9dd96e576269/contract';
import endContract from '../../snapshots/54f838ec954d7ab93d7f8c728e9bd17ae320a6c7f83b7820ce0e9dd96e576269/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/9462f2f1d52f0eaadc4294b863abb3a3bc35ca6d0d4923bad9adc1c6a804500c/contract';
import startContract from '../../snapshots/9462f2f1d52f0eaadc4294b863abb3a3bc35ca6d0d4923bad9adc1c6a804500c/contract.json' with { type: 'json' };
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
        table: 'bins',
        columns: [
          col('aisle', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('bin_label', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('shelf', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', {
            notNull: true,
            default: lit('AVAILABLE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('warehouse_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('zone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'bins_type_check_936475e1',
            sql`"type" IN ('AVAILABLE', 'HOLD_INSPECTION', 'DAMAGED', 'REJECTED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'items',
        columns: [
          col('barcode', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('category', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cost_price', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('image_path', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('merchant_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reference_price', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('requires_expiry', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('sku', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tracking_level', 'text', {
            notNull: true,
            default: lit('SKU'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('unit', 'text', {
            notNull: true,
            default: lit('piece'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'items_tracking_level_check_f508adf8',
            sql`"tracking_level" IN ('SKU', 'BATCH', 'SERIAL')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'merchants',
        columns: [
          col('address', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('business_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('contact_name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('user_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'warehouses',
        columns: [
          col('address', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('is_active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'bins',
        constraint: 'bins_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'items',
        constraint: 'items_barcode_key',
        columns: ['barcode'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'items',
        constraint: 'items_sku_key',
        columns: ['sku'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'merchants',
        constraint: 'merchants_user_id_key',
        columns: ['user_id'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'warehouses',
        constraint: 'warehouses_code_key',
        columns: ['code'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'bins',
        index: 'bins_warehouse_id_idx_ead2e837',
        columns: ['warehouse_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'items',
        index: 'items_merchant_id_idx_92be5ce7',
        columns: ['merchant_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'bins',
        foreignKey: {
          name: 'bins_warehouse_id_fkey',
          columns: ['warehouse_id'],
          references: { schema: 'public', table: 'warehouses', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'items',
        foreignKey: {
          name: 'items_merchant_id_fkey',
          columns: ['merchant_id'],
          references: { schema: 'public', table: 'merchants', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'merchants',
        foreignKey: {
          name: 'merchants_user_id_fkey',
          columns: ['user_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);

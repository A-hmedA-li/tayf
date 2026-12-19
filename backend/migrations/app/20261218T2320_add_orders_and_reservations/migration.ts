#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/0c888d3a8283275e9975c8d432d175fbac0c7c09d62d41d4d25313afc2a5449c/contract';
import endContract from '../../snapshots/0c888d3a8283275e9975c8d432d175fbac0c7c09d62d41d4d25313afc2a5449c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/4a019bbb159393e833c350ca1556753142886b2317e77c5b53258395e31c5f7c/contract';
import startContract from '../../snapshots/4a019bbb159393e833c350ca1556753142886b2317e77c5b53258395e31c5f7c/contract.json' with { type: 'json' };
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
      this.dropCheckConstraint({
        schema: 'public',
        table: 'stock_movements',
        constraint: 'stock_movements_type_check_b5bbfbf3',
      }),
      this.createTable({
        schema: 'public',
        table: 'order_items',
        columns: [
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('item_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('order_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'orders',
        columns: [
          col('cod_amount', 'float8', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/float8@1' },
          }),
          col('courier_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('customer_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('customer_phone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('delivered_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('delivery_address', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('delivery_proof', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('failure_reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('handed_over_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('merchant_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('order_number', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('packed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('parcel_code', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reserved_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('NEW'),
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
            'orders_status_check_7f27226e',
            sql`"status" IN ('NEW', 'RESERVED', 'PICKING', 'READY', 'WITH_COURIER', 'DELIVERED', 'FAILED', 'RETURNED', 'CANCELLED')`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'stock_balances',
        column: col('reserved_qty', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'orders',
        constraint: 'orders_order_number_key',
        columns: ['order_number'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'orders',
        constraint: 'orders_parcel_code_key',
        columns: ['parcel_code'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'stock_movements',
        constraint: 'stock_movements_type_check_64216d26',
        expression: sql`"type" IN ('RECEIVE', 'TRANSFER', 'PICK', 'RETURN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE_HOLD')`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'order_items',
        index: 'order_items_item_id_idx_4b8ce5fb',
        columns: ['item_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'order_items',
        index: 'order_items_order_id_idx_39ad19ad',
        columns: ['order_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'orders',
        index: 'orders_courier_id_idx_8d2a554b',
        columns: ['courier_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'orders',
        index: 'orders_merchant_id_idx_92be5ce7',
        columns: ['merchant_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_items',
        foreignKey: {
          name: 'order_items_item_id_fkey',
          columns: ['item_id'],
          references: { schema: 'public', table: 'items', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_items',
        foreignKey: {
          name: 'order_items_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'orders', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'orders',
        foreignKey: {
          name: 'orders_courier_id_fkey',
          columns: ['courier_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'orders',
        foreignKey: {
          name: 'orders_merchant_id_fkey',
          columns: ['merchant_id'],
          references: { schema: 'public', table: 'merchants', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);

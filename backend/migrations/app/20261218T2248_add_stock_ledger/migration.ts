#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/54f838ec954d7ab93d7f8c728e9bd17ae320a6c7f83b7820ce0e9dd96e576269/contract';
import startContract from '../../snapshots/54f838ec954d7ab93d7f8c728e9bd17ae320a6c7f83b7820ce0e9dd96e576269/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/714fad2e7c2180d8fcdeb75c676e067b297afe3b41e3edb20b52fc7feeb3ff95/contract';
import endContract from '../../snapshots/714fad2e7c2180d8fcdeb75c676e067b297afe3b41e3edb20b52fc7feeb3ff95/contract.json' with { type: 'json' };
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
        table: 'stock_balances',
        columns: [
          col('batch_number', 'text', {
            notNull: true,
            default: lit(''),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('bin_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('expiry_date', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('item_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updated_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'stock_movements',
        columns: [
          col('batch_number', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('created_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('from_bin_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('item_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('performed_by_id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantity', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('serial_number', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('to_bin_id', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'stock_movements_type_check_b5bbfbf3',
            sql`"type" IN ('RECEIVE', 'TRANSFER', 'RETURN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE_HOLD')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'stock_balances',
        constraint: 'stock_balances_item_id_bin_id_batch_number_key',
        columns: ['item_id', 'bin_id', 'batch_number'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_balances',
        index: 'stock_balances_bin_id_idx_a269d99e',
        columns: ['bin_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_balances',
        index: 'stock_balances_item_id_idx_4b8ce5fb',
        columns: ['item_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_from_bin_id_idx_c2d7eab3',
        columns: ['from_bin_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_item_id_idx_4b8ce5fb',
        columns: ['item_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_performed_by_id_idx_ab51579b',
        columns: ['performed_by_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_movements',
        index: 'stock_movements_to_bin_id_idx_e8685e9d',
        columns: ['to_bin_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_balances',
        foreignKey: {
          name: 'stock_balances_bin_id_fkey',
          columns: ['bin_id'],
          references: { schema: 'public', table: 'bins', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_balances',
        foreignKey: {
          name: 'stock_balances_item_id_fkey',
          columns: ['item_id'],
          references: { schema: 'public', table: 'items', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_from_bin_id_fkey',
          columns: ['from_bin_id'],
          references: { schema: 'public', table: 'bins', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_item_id_fkey',
          columns: ['item_id'],
          references: { schema: 'public', table: 'items', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_performed_by_id_fkey',
          columns: ['performed_by_id'],
          references: { schema: 'public', table: 'users', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_movements',
        foreignKey: {
          name: 'stock_movements_to_bin_id_fkey',
          columns: ['to_bin_id'],
          references: { schema: 'public', table: 'bins', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);

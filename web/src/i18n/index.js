import { common } from './common';
import { auth } from './auth';
import { warehouses } from './warehouses';
import { merchants } from './merchants';
import { items } from './items';
import { stock } from './stock';
import { counts } from './counts';
import { incidents } from './incidents';
import { orders } from './orders';
import { users } from './users';
import { accounting } from './accounting';
import { dashboard } from './dashboard';

export const translations = {
  ar: {
    common: common.ar,
    auth: auth.ar,
    warehouses: warehouses.ar,
    merchants: merchants.ar,
    items: items.ar,
    stock: stock.ar,
    counts: counts.ar,
    incidents: incidents.ar,
    orders: orders.ar,
    users: users.ar,
    accounting: accounting.ar,
    dashboard: dashboard.ar,
  },
  en: {
    common: common.en,
    auth: auth.en,
    warehouses: warehouses.en,
    merchants: merchants.en,
    items: items.en,
    stock: stock.en,
    counts: counts.en,
    incidents: incidents.en,
    orders: orders.en,
    users: users.en,
    accounting: accounting.en,
    dashboard: dashboard.en,
  },
};
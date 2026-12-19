import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

// ROUTERS
import authRouter from './router/auth.js';
import warehousesRouter from './router/warehouses.js';
import merchantsRouter from './router/merchants.js';
import itemsRouter from './router/items.js';
import stockRouter from './router/stock.js';
import countsRouter from './router/counts.js';
import incidentsRouter from './router/incidents.js';
import ordersRouter from './router/orders.js';
import accountingRouter from './router/accounting.js';
import reportsRouter from './router/reports.js';

const app = express();
const PORT = process.env.PORT || 3000;

// 1. Middlewares first
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 2. Routers after
app.use('/api/auth', authRouter);
app.use('/api/warehouses', warehousesRouter);
app.use('/api/merchants', merchantsRouter);
app.use('/api/items', itemsRouter);
app.use('/api/stock', stockRouter);
app.use('/api/counts', countsRouter);
app.use('/api/incidents', incidentsRouter)
app.use('/api/orders', ordersRouter);
app.use('/api/accounting', accountingRouter);
app.use('/api/reports', reportsRouter);
app.get('/', (req, res) => {
  res.send('hi');
});

app.listen(PORT, () => {
  console.log(`Server is Running on PORT ${PORT}`);
});
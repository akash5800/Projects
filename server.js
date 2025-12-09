require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const createError = require('http-errors');

const app = express();
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json());

// Routes
app.use('/api/auth', require('./src/routes/auth.routes'));
app.use('/api/company', require('./src/routes/company.routes'));

// health check
app.get('/health', (req, res) => res.json({ success: true, ts: Date.now() }));

// 404 handler
app.use((req, res, next) => next(createError(404, 'Not Found')));

// error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ success: false, message: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));

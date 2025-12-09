const express = require('express');
const router = express.Router();
const admin = require('../services/firebase');
const pool = require('../db');
const bcrypt = require('bcrypt');
const { body, validationResult } = require('express-validator');
const { signJwt } = require('../utils/jwt');

/* ============================================================
   REGISTER USER
   Endpoint: POST /api/auth/register
   ============================================================ */
router.post(
  '/register',
  [
    body('email').isEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
    body('full_name').notEmpty().withMessage('Full name required'),
    body('gender').isIn(['m', 'f', 'o']).withMessage('Invalid gender'),
    body('mobile_no').notEmpty().withMessage('Mobile number required'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty())
        return res.status(400).json({ success: false, errors: errors.array() });

      const { email, password, full_name, gender, mobile_no, signup_type = 'e' } = req.body;

      // Create user in Firebase
      try {
        await admin.auth().createUser({
          email,
          password,
          displayName: full_name,
          phoneNumber: mobile_no,
        });
      } catch (fbError) {
        // If Firebase throws “email-exists” or similar, stop and return error
        return res
          .status(400)
          .json({ success: false, message: fbError.message });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Insert user into PostgreSQL
      const result = await pool.query(
        `INSERT INTO users 
           (email, password, full_name, signup_type, gender, mobile_no) 
         VALUES ($1, $2, $3, $4, $5, $6) 
         RETURNING id`,
        [email, hashedPassword, full_name, signup_type, gender, mobile_no]
      );

      return res.json({
        success: true,
        message: 'User registered. Please verify mobile using OTP.',
        data: { user_id: result.rows[0].id },
      });
    } catch (err) {
      next(err);
    }
  }
);

/* ============================================================
   LOGIN USER
   Endpoint: POST /api/auth/login
   ============================================================ */
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email required'),
    body('password').notEmpty().withMessage('Password required'),
  ],
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      // Fetch user
      const r = await pool.query(
        'SELECT id, password FROM users WHERE email = $1',
        [email]
      );
      if (r.rows.length === 0)
        return res
          .status(401)
          .json({ success: false, message: 'Invalid email or password' });

      // Compare passwords
      const match = await bcrypt.compare(password, r.rows[0].password);
      if (!match)
        return res
          .status(401)
          .json({ success: false, message: 'Invalid email or password' });

      // Generate JWT
      const token = signJwt({ user_id: r.rows[0].id, email });

      return res.json({
        success: true,
        token,
        expiresInDays: process.env.JWT_EXPIRES_DAYS || 90,
      });
    } catch (err) {
      next(err);
    }
  }
);

/* ============================================================
   VERIFY MOBILE (OTP)
   Client must send Firebase ID Token after OTP confirmation.
   Endpoint: POST /api/auth/verify-mobile
   ============================================================ */
router.post(
  '/verify-mobile',
  [body('firebase_id_token').notEmpty().withMessage('ID token required')],
  async (req, res, next) => {
    try {
      const { firebase_id_token } = req.body;

      if (!admin || !admin.auth)
        return res
          .status(500)
          .json({ success: false, message: 'Firebase Admin not configured' });

      // Decode token from Firebase
      const decoded = await admin.auth().verifyIdToken(firebase_id_token);

      const phone = decoded.phone_number;
      const email = decoded.email;

      if (!phone)
        return res
          .status(400)
          .json({ success: false, message: 'Phone number missing in token' });

      // Update DB
      await pool.query(
        'UPDATE users SET is_mobile_verified = true WHERE mobile_no = $1 OR email = $2',
        [phone, email]
      );

      return res.json({
        success: true,
        message: 'Mobile number verified successfully',
      });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;

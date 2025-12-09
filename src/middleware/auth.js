const { verifyJwt } = require('../utils/jwt');

module.exports = (req, res, next) => {
  const auth = req.headers.authorization;

  if (!auth) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }
  try {
    const token = auth.replace('Bearer ', '');
    req.user = verifyJwt(token);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

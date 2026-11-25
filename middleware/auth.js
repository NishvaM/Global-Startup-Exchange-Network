const jwt = require('jsonwebtoken');
module.exports = function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in to continue.' });
  try { req.user = jwt.verify(token, process.env.JWT_SECRET || 'change-this-secret-before-deploying'); next(); }
  catch (_error) { return res.status(401).json({ error: 'Your session is invalid or has expired. Please log in again.' }); }
};

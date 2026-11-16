const express = require('express');
const jwt = require('jsonwebtoken');
const path = require('path');
const { jwt_token } = require('./auth');

// Admin panel lives on its own subdomain (e.g. admin.tootrade.kz), the public site on the main domain.
// Read the Host header itself: behind "trust proxy" req.hostname takes X-Forwarded-Host, which the client controls
const getHost = (req) => (req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
const isAdminHost = (req) => getHost(req) === process.env.ADMIN_HOST;

// Each API is reachable only from its own host
const onlyAdminHost = (req, res, next) => {
  if (!isAdminHost(req)) {
    return res.status(404).json({ message: 'Not found' });
  }
  next();
};

const onlyClientHost = (req, res, next) => {
  if (isAdminHost(req)) {
    return res.status(404).json({ message: 'Not found' });
  }
  next();
};

// Static files
const clientStatic = express.static(path.join(__dirname, '../../frontend/client'));
const adminStatic = express.static(path.join(__dirname, '../../frontend/admin'));

// Admin pages are served only to authorized users, except the login page
const serveAdminPages = (req, res, next) => {
  // Check the path the way express.static resolves it, so "/login/../x" or "/login/%2e%2e/x" can't skip auth
  let pagePath;
  try {
    pagePath = path.posix.normalize(decodeURIComponent(req.path));
  } catch (error) {
    return res.status(400).end();
  }

  if (pagePath.startsWith('/login/') || pagePath === '/favicon.ico') {
    return adminStatic(req, res, next);
  }

  try {
    jwt.verify(req.cookies.token, jwt_token);
  } catch (error) {
    return res.redirect('/login/login.html');
  }

  if (req.path === '/') {
    return res.redirect('/companies/companies.html');
  }
  adminStatic(req, res, next);
};

const servePages = (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  if (isAdminHost(req)) {
    return serveAdminPages(req, res, next);
  }
  clientStatic(req, res, next);
};

module.exports = { isAdminHost, onlyAdminHost, onlyClientHost, servePages };

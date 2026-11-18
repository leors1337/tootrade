const express = require('express');
const path = require('path');
const { loadSession } = require('./auth');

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

// Each role has its own start page and sees only its own part of the panel
const BROKER_HOME = '/companies/companies.html';
const SUPERADMIN_HOME = '/superadmin/superadmin.html';

// Admin pages are served only to authorized users, except the login page
const serveAdminPages = async (req, res, next) => {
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

  const user = await loadSession(req.cookies.token);
  if (!user) {
    return res.redirect('/login/login.html');
  }

  const home = user.role === 'superadmin' ? SUPERADMIN_HOME : BROKER_HOME;
  const isSuperAdminPage = pagePath.startsWith('/superadmin/');
  const isShared = pagePath.startsWith('/shared/');

  if (pagePath === '/') {
    return res.redirect(home);
  }
  if (!isShared && isSuperAdminPage !== (user.role === 'superadmin')) {
    return res.redirect(home);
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

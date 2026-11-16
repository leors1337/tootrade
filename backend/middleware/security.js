const helmet = require('helmet');
const { isAdminHost } = require('./hosts');

const CDN = ['https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net'];

// Yandex Maps API 2.1 on the public site (list from the Yandex Maps CSP docs)
const YANDEX = ['https://api-maps.yandex.ru', 'https://yandex.ru', 'https://yastatic.net', 'https://*.maps.yandex.net', 'https://suggest-maps.yandex.ru'];

const baseDirectives = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'", ...CDN],
  // Pages set inline style attributes through innerHTML templates
  styleSrc: ["'self'", "'unsafe-inline'", ...CDN],
  fontSrc: ["'self'", ...CDN],
  imgSrc: ["'self'", 'data:'],
  connectSrc: ["'self'"],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  // Nobody may frame the pages (clickjacking)
  frameAncestors: ["'none'"],
  // HTTPS is enforced by nginx and HSTS; upgrading would break local http
  upgradeInsecureRequests: null,
};

const clientDirectives = {
  ...baseDirectives,
  // Yandex Maps evaluates its modules at runtime
  scriptSrc: [...baseDirectives.scriptSrc, ...YANDEX, "'unsafe-eval'"],
  styleSrc: [...baseDirectives.styleSrc, 'blob:'],
  imgSrc: [...baseDirectives.imgSrc, 'blob:', ...YANDEX],
  connectSrc: [...baseDirectives.connectSrc, ...YANDEX],
  frameSrc: ['https://api-maps.yandex.ru', 'https://yandex.ru'],
  workerSrc: ["'self'", 'blob:'],
  childSrc: ['blob:'],
};

const helmetOptions = (directives) => ({
  contentSecurityPolicy: { directives },
  // Yandex Maps API key may be restricted by referrer, so send the origin to other sites
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});

const adminHeaders = helmet(helmetOptions(baseDirectives));
const clientHeaders = helmet(helmetOptions(clientDirectives));

// Security headers: strict CSP for the admin panel, CSP with Yandex Maps for the public site
const securityHeaders = (req, res, next) => {
  if (isAdminHost(req)) {
    return adminHeaders(req, res, next);
  }
  clientHeaders(req, res, next);
};

module.exports = { securityHeaders };

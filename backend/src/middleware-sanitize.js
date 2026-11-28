// Sanitization middleware for Express.js (ES module syntax)
// Use as: router.use('/path', sanitizeMiddleware) or per-route: router.post('/', sanitizeBody('field1', 'field2'))

// Fields that should be trimmed of whitespace
export function trimBody(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const key of Object.keys(req.body)) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    }
  }
  next();
}

// Sanitize specific fields: trim, escape basic HTML, validate non-empty
// IMPORTANT: Do NOT call next() before validation completes, or ERR_HTTP_HEADERS_SENT will be triggered.
// Validation errors must return early without calling next().
export function sanitizeBody(...fields) {
  return async (req, res, next) => {
    // Inline trimming: trim body fields first
    if (req.body && typeof req.body === 'object') {
      for (const key of Object.keys(req.body)) {
        if (typeof req.body[key] === 'string') {
          req.body[key] = req.body[key].trim();
        }
      }
    }

    for (const field of fields) {
      if (field in req.body) {
        let value = req.body[field];

        // Ensure string values are trimmed and sanitized
        if (typeof value === 'string') {
          // Remove any HTML/JS injection attempts
          value = value.replace(/[<>'"]/g, (c) => {
            if (c === '<') return '<';
            if (c === '>') return '>';
            if (c === "'") return "''";
            if (c === '"') return '""';
          });

          // Remove control characters except whitespace
          value = value.replace(/[\x00-\x1f\x7f]/g, '');

          req.body[field] = value;
        }
        // For non-string fields, ensure they're valid
        else if (field === 'email' && typeof value === 'string') {
          // Normalize email: lowercase + trim
          req.body[field] = value.toLowerCase().trim();
        }
        else if ((field === 'password' || field === 'name' || field === 'restaurantName') && typeof value === 'string') {
          // Ensure minimum length after trim
          if (value.length < 1) {
            return res.status(400).json({ error: `O campo "${field}" é obrigatório.` });
          }
        }
      }
    }
    next();
  };
}

// Validate email format
export function validateEmail(req, res, next) {
  if (req.body && req.body.email && typeof req.body.email === 'string') {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(req.body.email)) {
      return res.status(400).json({ error: 'Email inválido.' });
    }
  }
  next();
}

// Sanitize numeric fields - ensure they're valid numbers
export function sanitizeNumber(...fields) {
  return (req, res, next) => {
    for (const field of fields) {
      if (field in req.body) {
        const value = req.body[field];
        const num = Number(value);
        if (Number.isNaN(num)) {
          return res.status(400).json({ error: `O campo "${field}" deve ser um número válido.` });
        }
        req.body[field] = num;
      }
    }
    next();
  };
}
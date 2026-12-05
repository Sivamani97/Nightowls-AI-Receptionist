export function validateRequest({ body, query, params } = {}) {
  return (req, _res, next) => {
    try {
      if (body) {
        req.body = body.parse(req.body);
      }
      if (params) {
        req.params = params.parse(req.params);
      }
      if (query) {
        const parsedQuery = query.parse(req.query);
        // Express 5 defines req.query as a getter on IncomingMessage; redefine cleanly.
        Object.defineProperty(req, "query", {
          value: parsedQuery,
          writable: true,
          configurable: true,
          enumerable: true,
        });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

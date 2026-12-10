'use strict';

const Module = require('module');

// react-scripts 5 starts webpack-dev-server with version 4 options.
// Version 5.2.7 is the patched release for the open dev-server advisories,
// and it rejects those options. Translate them before the constructor runs.
const originalLoad = Module._load;

Module._load = function load(request, parent, isMain) {
  const exported = originalLoad.call(this, request, parent, isMain);
  if (request !== 'webpack-dev-server') {
    return exported;
  }

  const WebpackDevServer = exported;

  function CompatibleWebpackDevServer(options, compiler) {
    return new WebpackDevServer(translateDevServerOptions(options), compiler);
  }

  return CompatibleWebpackDevServer;
};

const translateDevServerOptions = (options) => {
  const next = { ...options };
  const before = next.onBeforeSetupMiddleware;
  const after = next.onAfterSetupMiddleware;

  delete next.onBeforeSetupMiddleware;
  delete next.onAfterSetupMiddleware;

  if (Object.prototype.hasOwnProperty.call(next, 'https')) {
    const https = next.https;
    delete next.https;

    if (https && typeof https === 'object') {
      next.server = { type: 'https', options: https };
    } else if (https === true) {
      next.server = 'https';
    }
  }

  if (next.proxy == null) {
    delete next.proxy;
  }

  // Create React App turns the host check off and sends
  // Access-Control-Allow-Origin: * whenever there is no proxy.
  // webpack-dev-server 5.2.4 and later only apply the cross-origin
  // resource policy when neither of those opt-outs is set.
  if (next.allowedHosts === 'all') {
    next.allowedHosts = 'auto';
  }

  if (next.headers && typeof next.headers === 'object' && !Array.isArray(next.headers)) {
    const headers = { ...next.headers };
    const originKey = Object.keys(headers).find(
      (key) => key.toLowerCase() === 'access-control-allow-origin'
    );
    if (originKey && String(headers[originKey]).trim() === '*') {
      delete headers[originKey];
    }
    next.headers = headers;
  }

  if (next.client && next.client.webSocketURL) {
    const webSocketURL = Object.fromEntries(
      Object.entries(next.client.webSocketURL).filter(([, value]) => value !== undefined)
    );
    const client = { ...next.client };
    if (Object.keys(webSocketURL).length === 0) {
      delete client.webSocketURL;
    } else {
      client.webSocketURL = webSocketURL;
    }
    next.client = client;
  }

  if (typeof before === 'function' || typeof after === 'function') {
    const previous = next.setupMiddlewares;
    next.setupMiddlewares = (middlewares, devServer) => {
      if (typeof before === 'function') {
        before(devServer);
      }
      const result = typeof previous === 'function'
        ? previous(middlewares, devServer)
        : middlewares;
      if (typeof after === 'function') {
        after(devServer);
      }
      return result;
    };
  }

  return next;
};

require('react-scripts/scripts/start');

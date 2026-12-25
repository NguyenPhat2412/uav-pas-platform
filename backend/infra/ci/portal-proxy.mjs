// One origin for the three portals, with the same path rules as deploy/nginx/uav.all1.vn.conf.
import http from 'node:http';

const {UAV_PROXY_PORT, UAV_CUSTOMER_PORT, UAV_OPERATIONS_PORT, UAV_ADMIN_PORT} = process.env;
const portFor = url => /^\/(admin|admin-static)([/?]|$)/.test(url) ? UAV_ADMIN_PORT
    : /^\/(operations|operations-static)([/?]|$)/.test(url) ? UAV_OPERATIONS_PORT
        : UAV_CUSTOMER_PORT;

http.createServer((req, res) => {
    const upstream = http.request({
        host: '127.0.0.1', port: portFor(req.url), path: req.url, method: req.method, headers: req.headers,
    }, answer => {
        res.writeHead(answer.statusCode, answer.headers);
        answer.pipe(res);
    });
    upstream.on('error', () => {
        if (res.headersSent) return res.destroy();
        res.writeHead(502).end();
    });
    req.pipe(upstream);
}).listen(Number(UAV_PROXY_PORT));

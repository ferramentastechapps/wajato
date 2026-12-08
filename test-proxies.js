// Test proxies from revendedor list
const https = require('https');
const http = require('http');

const proxies = [
  'ggstory.com.br:11500:1d5b0a9a3b2af37bf156:c4dd2491320c2fed',
  'ggstory.com.br:11501:1d5b0a9a3b2af37bf156:c4dd2491320c2fed',
  'ggstory.com.br:11502:1d5b0a9a3b2af37bf156:c4dd2491320c2fed',
  'ggstory.com.br:11503:1d5b0a9a3b2af37bf156:c4dd2491320c2fed',
  'ggstory.com.br:11504:1d5b0a9a3b2af37bf156:c4dd2491320c2fed',
];

async function testProxy(host, port, user, pass) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      resolve({ host, port, status: 'TIMEOUT', time: 5000 });
    }, 5000);

    const start = Date.now();
    const proxyAuth = `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`;

    const req = http.request({
      host,
      port,
      method: 'CONNECT',
      path: 'api.ipify.org:443',
      headers: { 'Proxy-Authorization': proxyAuth },
    });

    req.on('connect', (res, socket) => {
      clearTimeout(timeout);
      const time = Date.now() - start;

      if (res.statusCode === 200) {
        socket.end();
        resolve({ host, port, status: 'OK', time });
      } else {
        socket.end();
        resolve({ host, port, status: `HTTP ${res.statusCode}`, time });
      }
    });

    req.on('error', (err) => {
      clearTimeout(timeout);
      resolve({ host, port, status: `ERROR: ${err.message}`, time: Date.now() - start });
    });

    req.end();
  });
}

async function main() {
  console.log('Testing proxies...\n');

  for (const proxy of proxies) {
    const [host, port, user, pass] = proxy.split(':');
    const result = await testProxy(host, port, user, pass);

    const statusColor = result.status === 'OK' ? '✓' : '✗';
    console.log(`${statusColor} ${host}:${port} - ${result.status} (${result.time}ms)`);
  }
}

main();

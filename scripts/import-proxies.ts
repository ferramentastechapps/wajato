import { prisma } from '../src/lib/prisma';

async function importProxies() {
  const proxies = [
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10000',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10001',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10002',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10003',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10004',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10005',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10006',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10007',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10008',
    'http://5a4a095b07bd7867f5d2:0444b90d78a6ecd6@sv2.allanproxys.com:10009',
  ];

  for (const url of proxies) {
    await prisma.proxy.create({
      data: { url },
    });
  }

  console.log(`${proxies.length} proxies allanproxys 4G/5G importadas`);
}

importProxies()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });

/**
 * Habilita chips para disparos em massa
 */

import { prisma } from '../src/lib/prisma';

(async () => {
  try {
    // Habilita chips com saúde >= 70
    const result = await prisma.whatsAppInstance.updateMany({
      where: {
        healthScore: { gte: 70 }
      },
      data: {
        allowCampaigns: true,
        status: 'PENDING'
      }
    });

    console.log(`✅ ${result.count} chips habilitados para campanhas`);

    const instances = await prisma.whatsAppInstance.findMany({
      select: { name: true, status: true, allowCampaigns: true, healthScore: true }
    });

    console.table(instances);
    await prisma.$disconnect();
  } catch (err) {
    console.error('❌ Erro:', err);
    process.exit(1);
  }
})();

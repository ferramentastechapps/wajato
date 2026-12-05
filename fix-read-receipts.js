// Fix: Adiciona READ_RECEIPT a todas instâncias conectadas
import axios from 'axios';

const API_URL = 'http://localhost:8080';
const API_KEY = 'wajato_global_api_key_5544';
const WEBHOOK_URL = 'http://host.docker.internal:3000/api/webhook';

async function fixReadReceipts() {
  try {
    const { data } = await axios.get(`${API_URL}/instance/all`, {
      headers: { apikey: API_KEY }
    });

    const instances = data.data || [];
    console.log(`Encontradas ${instances.length} instâncias. Reconfigurando eventos...`);

    for (const inst of instances) {
      const token = inst.token;
      const name = inst.name;

      // Eventos corretos com READ_RECEIPT
      const events = ['MESSAGE', 'SEND_MESSAGE', 'READ_RECEIPT', 'CONNECTION'];

      try {
        await axios.post(
          `${API_URL}/instance/connect`,
          {
            instanceName: name,
            webhookUrl: WEBHOOK_URL,
            subscribe: events
          },
          { headers: { apikey: token } }
        );
        console.log(`✅ ${name}: READ_RECEIPT adicionado`);
      } catch (err) {
        console.error(`❌ ${name}: ${err.response?.data || err.message}`);
      }
    }

    console.log('\n✅ Reconfiguração concluída. Agora confirmações de entrega/leitura serão registradas.');
  } catch (err) {
    console.error('Erro:', err.message);
  }
}

fixReadReceipts();

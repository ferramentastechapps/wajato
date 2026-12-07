'use client';

import React from 'react';

const LABEL_STYLE: React.CSSProperties = {
  fontWeight: 600,
  fontSize: '0.8rem',
  color: '#e2e8f0',
  marginBottom: '0.4rem',
  display: 'block',
};

export function CompanyInfoTab({
  name,
  onNameChange,
  segment,
  onSegmentChange,
  description,
  onDescriptionChange,
  isDefault,
  onIsDefaultChange,
}: {
  name: string;
  onNameChange: (v: string) => void;
  segment: string;
  onSegmentChange: (v: string) => void;
  description: string;
  onDescriptionChange: (v: string) => void;
  isDefault: boolean;
  onIsDefaultChange: (v: boolean) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.5fr 1fr',
          gap: '1rem',
        }}
      >
        <div className="form-group">
          <label className="form-label" style={LABEL_STYLE}>
            Nome da Empresa / Marca *
          </label>
          <input
            type="text"
            className="input-control"
            placeholder="Ex: WaJato Tech, Calçados Brasil, etc."
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            required
            style={{ width: '100%' }}
          />
        </div>

        <div className="form-group">
          <label className="form-label" style={LABEL_STYLE}>
            Ramo / Segmento
          </label>
          <input
            type="text"
            className="input-control"
            placeholder="Ex: Moda Feminina, SaaS, Imobiliária..."
            value={segment}
            onChange={(e) => onSegmentChange(e.target.value)}
            style={{ width: '100%' }}
          />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" style={LABEL_STYLE}>
          Sobre a Empresa (Descrição Institucional) *
        </label>
        <textarea
          className="input-control"
          placeholder="Descreva quem é a empresa, história resumida, valores e posicionamento no mercado..."
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          required
          style={{
            minHeight: '120px',
            fontSize: '0.82rem',
            resize: 'vertical',
            width: '100%',
          }}
        />
        <span
          style={{
            fontSize: '0.68rem',
            color: '#94a3b8',
            marginTop: '0.2rem',
            display: 'block',
          }}
        >
          A IA usará esta descrição quando o cliente perguntar &quot;quem são
          vocês?&quot;, &quot;onde fica?&quot;, etc.
        </span>
      </div>

      <div
        style={{
          background: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid rgba(255, 255, 255, 0.05)',
          borderRadius: '8px',
          padding: '1rem',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            cursor: 'pointer',
            fontSize: '0.85rem',
            fontWeight: 600,
            color: '#f8fafc',
            userSelect: 'none',
          }}
        >
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => onIsDefaultChange(e.target.checked)}
            style={{ accentColor: '#3b82f6' }}
          />
          Definir como Empresa Padrão (Fallback quando nenhuma empresa
          específica for selecionada)
        </label>
      </div>
    </div>
  );
}

export function CompanyFaqAndAiTabs({
  activeTab,
  faq,
  onFaqChange,
  policies,
  onPoliciesChange,
  contactInfo,
  onContactInfoChange,
  toneOfVoice,
  onToneOfVoiceChange,
  aiInstructions,
  onAiInstructionsChange,
}: {
  activeTab: 'faq' | 'ai';
  faq: string;
  onFaqChange: (v: string) => void;
  policies: string;
  onPoliciesChange: (v: string) => void;
  contactInfo: string;
  onContactInfoChange: (v: string) => void;
  toneOfVoice: string;
  onToneOfVoiceChange: (v: string) => void;
  aiInstructions: string;
  onAiInstructionsChange: (v: string) => void;
}) {
  if (activeTab === 'faq') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        <div className="form-group">
          <label className="form-label" style={LABEL_STYLE}>
            Perguntas e Respostas Frequentes (FAQ)
          </label>
          <textarea
            className="input-control"
            placeholder={`Exemplo:\nP: Vocês entregam para todo o Brasil?\nR: Sim, enviamos via Sedex e PAC para todo o território nacional.\n\nP: Tem garantia?\nR: Sim, garantia total de 90 dias contra qualquer defeito.`}
            value={faq}
            onChange={(e) => onFaqChange(e.target.value)}
            style={{
              minHeight: '140px',
              fontSize: '0.82rem',
              resize: 'vertical',
              width: '100%',
            }}
          />
        </div>

        <div className="form-group">
          <label className="form-label" style={LABEL_STYLE}>
            Formas de Pagamento, Prazos de Envio e Políticas de Devolução
          </label>
          <textarea
            className="input-control"
            placeholder={`Exemplo:\n- Pagamento: PIX (com 5% de desconto), Cartão de Crédito em até 12x (sem juros até 6x), Boleto Bancário.\n- Prazos: Postagem em até 24h úteis após confirmação.\n- Devoluções: 7 dias para arrependimento com frete grátis de retorno.`}
            value={policies}
            onChange={(e) => onPoliciesChange(e.target.value)}
            style={{
              minHeight: '120px',
              fontSize: '0.82rem',
              resize: 'vertical',
              width: '100%',
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <div className="form-group">
        <label className="form-label" style={LABEL_STYLE}>
          Canais de Contato, Suporte Humano, Site e Endereço
        </label>
        <textarea
          className="input-control"
          placeholder={`Exemplo:\n- Site oficial: https://minhaempresa.com.br\n- Atendente humano / Escalação: Fale com o número (11) 99999-9999\n- Horário de atendimento: Segunda a Sexta das 08h às 18h\n- Endereço físico: Av. Paulista, 1000 - São Paulo/SP`}
          value={contactInfo}
          onChange={(e) => onContactInfoChange(e.target.value)}
          style={{
            minHeight: '100px',
            fontSize: '0.82rem',
            resize: 'vertical',
            width: '100%',
          }}
        />
      </div>

      <div className="form-group">
        <label className="form-label" style={LABEL_STYLE}>
          Tom de Voz Desejado para o Atendente IA
        </label>
        <input
          type="text"
          className="input-control"
          placeholder="Ex: Amigável e descontraído com emojis; Formal e corporativo; Consultivo e direto..."
          value={toneOfVoice}
          onChange={(e) => onToneOfVoiceChange(e.target.value)}
          style={{ width: '100%', fontSize: '0.82rem' }}
        />
      </div>

      <div className="form-group">
        <label className="form-label" style={LABEL_STYLE}>
          Orientações e Comandos Específicos para a IA
        </label>
        <textarea
          className="input-control"
          placeholder={`Exemplo:\n- Sempre tente descobrir a cidade do cliente antes de calcular o frete.\n- Se o cliente pedir desconto, ofereça o cupom BEMVINDO10 para 10% OFF.\n- Nunca prometa prazos menores que 3 dias úteis.`}
          value={aiInstructions}
          onChange={(e) => onAiInstructionsChange(e.target.value)}
          style={{
            minHeight: '110px',
            fontSize: '0.82rem',
            resize: 'vertical',
            width: '100%',
          }}
        />
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';
import { CatalogSpreadsheetImporter } from './CatalogSpreadsheetImporter';

export function CompanyCatalogTab({
  productsServices,
  onProductsServicesChange,
}: {
  productsServices: string;
  onProductsServicesChange: (
    updater: string | ((prev: string) => string)
  ) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
      <CatalogSpreadsheetImporter
        hasExistingProducts={Boolean(productsServices.trim())}
        onApplyText={(text, mode) => {
          if (mode === 'replace') {
            onProductsServicesChange(text);
          } else {
            onProductsServicesChange((prev) => `${prev}\n\n${text}`);
          }
        }}
      />

      <div className="form-group">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.4rem',
          }}
        >
          <label
            className="form-label"
            style={{
              fontWeight: 600,
              fontSize: '0.8rem',
              color: '#e2e8f0',
              margin: 0,
            }}
          >
            Catálogo de Produtos, Serviços, Planos e Preços *
          </label>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}
          >
            {productsServices && (
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                {(productsServices.match(/•/g) || []).length || 1} item(ns) |{' '}
                {productsServices.length} caracteres
              </span>
            )}
            {productsServices && (
              <button
                type="button"
                onClick={() => {
                  if (confirm('Deseja limpar todo o texto do catálogo?')) {
                    onProductsServicesChange('');
                  }
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#ef4444',
                  fontSize: '0.7rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                  padding: '0 0.2rem',
                }}
              >
                <Trash2 size={12} /> Limpar
              </button>
            )}
          </div>
        </div>

        <textarea
          className="input-control"
          placeholder={`Descreva seus produtos e serviços detalhadamente ou use a importação de planilha acima:\n\nExemplo:\n• Plano Básico Mensal\n  - Categoria: Software\n  - Preço: R$ 99,00/mês\n  - Descrição: Inclui 1000 mensagens e suporte via ticket\n\n• Tênis Esportivo Nitro\n  - Categoria: Calçados\n  - Preço: R$ 249,00\n  - Descrição: Tamanhos 38 ao 44, Cores Preto e Branco\n  - Código/Link: REF-102`}
          value={productsServices}
          onChange={(e) => onProductsServicesChange(e.target.value)}
          required
          style={{
            minHeight: '220px',
            fontSize: '0.82rem',
            resize: 'vertical',
            width: '100%',
            fontFamily: 'monospace',
            lineHeight: 1.5,
          }}
        />
        <span
          style={{
            fontSize: '0.68rem',
            color: '#94a3b8',
            marginTop: '0.3rem',
            display: 'block',
          }}
        >
          Coloque todos os itens que o cliente pode ter interesse em comprar ou
          tirar dúvidas de preço. A IA responderá consultas baseadas neste
          catálogo.
        </span>
      </div>
    </div>
  );
}

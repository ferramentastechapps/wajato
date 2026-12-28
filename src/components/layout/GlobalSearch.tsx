'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, User, X } from 'lucide-react';
import {
  filterGlobalSearchDestinations,
  isGlobalSearchShortcut,
} from '@/lib/global-search';

interface ContactResult {
  id: string;
  name?: string | null;
  phone: string;
}

/**
 * Busca global Ctrl+K / Cmd+K (padrão "20 coisas", itens 3, 7 e 13):
 * telas do sistema + contatos (API já respeita a permissão de quem busca).
 * Debounce de 350 ms e cancelamento da requisição antiga ao digitar.
 */
export default function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [contacts, setContacts] = useState<ContactResult[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const destinations = filterGlobalSearchDestinations(query);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isGlobalSearchShortcut(event)) {
        event.preventDefault();
        setOpen((prev) => !prev);
      } else if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setContacts([]);
      // Foco depois do paint, p/ o teclado do celular não brigar com a abertura.
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open ]);

  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 2) {
      setContacts([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const handle = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          page: '1',
          limit: '6',
          search: term,
        });
        const response = await fetch(`/api/contacts?${params}`, {
          signal: controller.signal,
        });
        if (response.ok) {
          const data = await response.json();
          setContacts(Array.isArray(data.contacts) ? data.contacts : []);
        } else {
          setContacts([]);
        }
      } catch {
        // Requisição cancelada ao digitar de novo: mantém o resultado atual.
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(handle);
      controller.abort();
    };
  }, [open, query]);

  if (!open) return null;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const nothingFound =
    destinations.length === 0 && contacts.length === 0 && !searching;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Busca global"
      onClick={() => setOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(0, 0, 0, 0.6)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '10dvh 1rem 1rem',
        boxSizing: 'border-box',
      }}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '560px',
          maxHeight: '75dvh',
          overflowY: 'auto',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border)',
          borderRadius: '1rem',
          boxShadow: 'var(--shadow-lg)',
          color: 'var(--text-primary)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.625rem',
            padding: '0.875rem 1rem',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <Search size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && destinations[0]) {
                go(destinations[0].href);
              }
            }}
            placeholder="Buscar tela ou contato…"
            aria-label="Buscar tela ou contato"
            style={{
              flex: 1,
              minWidth: 0,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '1rem',
            }}
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar busca"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
              display: 'flex',
              padding: '0.25rem',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '0.5rem' }}>
          {destinations.map((destination) => (
            <button
              key={destination.href}
              type="button"
              onClick={() => go(destination.href)}
              style={{
                display: 'flex',
                width: '100%',
                alignItems: 'center',
                gap: '0.625rem',
                padding: '0.625rem 0.75rem',
                background: 'transparent',
                border: 'none',
                borderRadius: '0.625rem',
                cursor: 'pointer',
                color: 'var(--text-primary)',
                fontSize: '0.9375rem',
                textAlign: 'left',
              }}
            >
              <Search size={15} style={{ color: 'var(--text-muted)' }} />
              {destination.label}
            </button>
          ))}

          {contacts.length > 0 && (
            <>
              <p
                style={{
                  margin: '0.5rem 0.75rem 0.25rem',
                  fontSize: '0.75rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--text-muted)',
                }}
              >
                Contatos
              </p>
              {contacts.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => go('/contacts')}
                  style={{
                    display: 'flex',
                    width: '100%',
                    alignItems: 'center',
                    gap: '0.625rem',
                    padding: '0.625rem 0.75rem',
                    background: 'transparent',
                    border: 'none',
                    borderRadius: '0.625rem',
                    cursor: 'pointer',
                    color: 'var(--text-primary)',
                    fontSize: '0.9375rem',
                    textAlign: 'left',
                  }}
                >
                  <User size={15} style={{ color: 'var(--text-muted)' }} />
                  <span>
                    {contact.name || contact.phone}
                    {contact.name ? (
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {' '}
                        · {contact.phone}
                      </span>
                    ) : null}
                  </span>
                </button>
              ))}
            </>
          )}

          {searching && (
            <p
              style={{
                margin: 0,
                padding: '0.75rem',
                color: 'var(--text-secondary)',
                fontSize: '0.875rem',
              }}
            >
              Buscando contatos…
            </p>
          )}

          {nothingFound && (
            <p
              style={{
                margin: 0,
                padding: '1rem 0.75rem',
                color: 'var(--text-secondary)',
                fontSize: '0.9375rem',
              }}
            >
              Nada encontrado para “{query.trim()}”. Tente o nome de uma tela
              (ex.: Campanhas) ou de um contato.
            </p>
          )}
        </div>

        <p
          style={{
            margin: 0,
            padding: '0.625rem 1rem',
            borderTop: '1px solid var(--border)',
            color: 'var(--text-muted)',
            fontSize: '0.75rem',
          }}
        >
          Atalhos: Ctrl+K abre/fecha a busca · Enter abre o primeiro resultado
          · Esc fecha
        </p>
      </div>
    </div>
  );
}

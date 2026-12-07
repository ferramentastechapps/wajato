'use client';

import React, { useState } from 'react';
import { FolderOpen, Users } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { AddContactModal } from '@/components/contacts/AddContactModal';
import { BulkDeleteModal } from '@/components/contacts/BulkDeleteModal';
import { ContactGroupsGrid } from '@/components/contacts/ContactGroupsGrid';
import { ConfirmModal } from '@/components/contacts/ContactsPrimitives';
import { ContactsStatsBar } from '@/components/contacts/ContactsStatsBar';
import { ContactsTable } from '@/components/contacts/ContactsTable';
import { ContactsToolbar } from '@/components/contacts/ContactsToolbar';
import { DuplicatesModal } from '@/components/contacts/DuplicatesModal';
import { EditContactDetailModal } from '@/components/contacts/EditContactDetailModal';
import {
  AddGroupModal,
  EditGroupModal,
  MoveGroupModal,
} from '@/components/contacts/GroupModals';
import { ImportCsvModal } from '@/components/contacts/ImportCsvModal';
import { ImportWhatsAppModal } from '@/components/contacts/ImportWhatsAppModal';
import { SanitizeWhatsAppModal } from '@/components/contacts/SanitizeWhatsAppModal';
import type {
  Contact,
  ContactGroup,
} from '@/components/contacts/contacts-types';
import { useContactsData } from '@/components/contacts/useContactsData';

export default function ContactsPage() {
  const data = useContactsData();
  const [activeTab, setActiveTab] = useState<'contacts' | 'groups'>('contacts');
  const [showAddContact, setShowAddContact] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ContactGroup | null>(null);
  const [showImportCSV, setShowImportCSV] = useState(false);
  const [showImportWA, setShowImportWA] = useState(false);
  const [showBulkDelete, setShowBulkDelete] = useState(false);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [showMoveGroup, setShowMoveGroup] = useState(false);
  const [sanitizeInitialScope, setSanitizeInitialScope] = useState<
    'all' | 'selected' | null
  >(null);
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
    danger?: boolean;
    confirmLabel?: string;
  } | null>(null);

  return (
    <AppLayout title="Contatos">
      {data.stats && (
        <ContactsStatsBar stats={data.stats} groupsCount={data.groups.length} />
      )}

      <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1rem' }}>
        {(['contacts', 'groups'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '0.5rem 1.25rem',
              borderRadius: 8,
              border: 'none',
              background:
                activeTab === tab ? 'rgba(59, 130, 246,0.15)' : 'transparent',
              color: activeTab === tab ? '#3b82f6' : '#6b7280',
              fontWeight: activeTab === tab ? 600 : 400,
              cursor: 'pointer',
              fontSize: '0.875rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'all 0.2s',
            }}
          >
            {tab === 'contacts' ? (
              <>
                <Users size={15} />
                Contatos
              </>
            ) : (
              <>
                <FolderOpen size={15} />
                Grupos ({data.groups.length})
              </>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'contacts' && (
        <>
          <ContactsToolbar
            groups={data.groups}
            statusFilter={data.statusFilter}
            onStatusFilterChange={data.setStatusFilter}
            selectedGroupFilter={data.selectedGroupFilter}
            onGroupFilterChange={data.setSelectedGroupFilter}
            search={data.search}
            onSearchChange={data.setSearch}
            selectedCount={data.selectedContacts.length}
            onClearSelection={() => data.setSelectedContacts([])}
            onOpenAddContact={() => setShowAddContact(true)}
            onOpenAddGroup={() => setShowAddGroup(true)}
            onOpenImportCSV={() => setShowImportCSV(true)}
            onOpenImportWA={() => setShowImportWA(true)}
            onOpenSanitize={(scope) => setSanitizeInitialScope(scope)}
            onExportCSV={data.handleExportCSV}
            onOpenDuplicates={() => setShowDuplicates(true)}
            onOpenBulkDelete={() => setShowBulkDelete(true)}
            onOpenMoveGroup={() => setShowMoveGroup(true)}
            onDeleteSelected={() => {
              if (data.selectedContacts.length === 0) return;
              setConfirmModal({
                title: 'Excluir Contatos Selecionados',
                message: `Deseja excluir ${data.selectedContacts.length} contatos selecionados? Esta ação é irreversível.`,
                confirmLabel: `Excluir ${data.selectedContacts.length} contatos`,
                danger: true,
                onConfirm: () => {
                  setConfirmModal(null);
                  data.deleteSelectedContacts();
                },
              });
            }}
          />
          <ContactsTable
            contacts={data.contacts}
            loading={data.loading}
            hasFilters={Boolean(
              data.debouncedSearch ||
              data.selectedGroupFilter ||
              data.statusFilter
            )}
            selectedContacts={data.selectedContacts}
            onSelectAll={(checked) =>
              data.setSelectedContacts(
                checked ? data.contacts.map((c) => c.id) : []
              )
            }
            onToggleSelect={(id) =>
              data.setSelectedContacts((prev) =>
                prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
              )
            }
            onSelectGroupFilter={data.setSelectedGroupFilter}
            onToggleOptOut={data.handleToggleOptOut}
            onEditContact={(c) => setEditingContact(c)}
            onDeleteContact={(id, name) =>
              setConfirmModal({
                title: 'Excluir Contato',
                message: `Deseja excluir o contato${name ? ` "${name}"` : ''}? Esta ação é irreversível.`,
                confirmLabel: 'Excluir',
                danger: true,
                onConfirm: () => {
                  setConfirmModal(null);
                  data.deleteContactById(id);
                },
              })
            }
            onOpenAddContact={() => setShowAddContact(true)}
            onOpenImportCSV={() => setShowImportCSV(true)}
            page={data.page}
            limit={data.limit}
            totalContacts={data.totalContacts}
            totalPages={data.totalPages}
            onPageChange={data.setPage}
            onLimitChange={data.setLimit}
          />
        </>
      )}

      {activeTab === 'groups' && (
        <ContactGroupsGrid
          groups={data.groups}
          onAddGroup={() => setShowAddGroup(true)}
          onEditGroup={(g) => setEditingGroup(g)}
          onDeleteGroup={(group) =>
            setConfirmModal({
              title: 'Excluir Grupo',
              message: `Deseja excluir o grupo "${group.name}"? Os ${group._count?.contacts || 0} contatos do grupo serão mantidos, porém ficarão sem grupo.`,
              confirmLabel: 'Excluir Grupo',
              danger: true,
              onConfirm: () => {
                setConfirmModal(null);
                data.deleteGroupById(group.id);
              },
            })
          }
          onViewContacts={(groupId) => {
            data.setSelectedGroupFilter(groupId);
            setActiveTab('contacts');
          }}
        />
      )}

      {confirmModal && (
        <ConfirmModal
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel={confirmModal.confirmLabel}
          danger={confirmModal.danger}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}
      {showAddContact && (
        <AddContactModal
          groups={data.groups}
          instances={data.connectedInstances}
          onClose={() => setShowAddContact(false)}
          onSaved={() => {
            setShowAddContact(false);
            data.fetchData();
          }}
        />
      )}
      {editingContact && (
        <EditContactDetailModal
          contact={editingContact}
          groups={data.groups}
          instances={data.connectedInstances}
          onClose={() => setEditingContact(null)}
          onSaved={() => {
            setEditingContact(null);
            data.fetchData();
          }}
        />
      )}
      {showAddGroup && (
        <AddGroupModal
          onClose={() => setShowAddGroup(false)}
          onSaved={() => {
            setShowAddGroup(false);
            data.fetchData();
          }}
        />
      )}
      {editingGroup && (
        <EditGroupModal
          group={editingGroup}
          onClose={() => setEditingGroup(null)}
          onSaved={() => {
            setEditingGroup(null);
            data.fetchData();
          }}
        />
      )}
      {showMoveGroup && (
        <MoveGroupModal
          selectedIds={data.selectedContacts}
          groups={data.groups}
          onClose={() => setShowMoveGroup(false)}
          onMoved={() => {
            setShowMoveGroup(false);
            data.setSelectedContacts([]);
            data.fetchData();
          }}
        />
      )}
      {showImportCSV && (
        <ImportCsvModal
          groups={data.groups}
          onClose={() => setShowImportCSV(false)}
          onImported={() => {
            setShowImportCSV(false);
            data.fetchData();
          }}
        />
      )}
      {showBulkDelete && (
        <BulkDeleteModal
          totalContacts={data.totalContacts}
          groups={data.groups}
          onClose={() => setShowBulkDelete(false)}
          onDeleted={() => {
            setShowBulkDelete(false);
            data.setSelectedContacts([]);
            data.fetchData();
          }}
        />
      )}
      {showDuplicates && (
        <DuplicatesModal
          onClose={() => setShowDuplicates(false)}
          onChanged={() => data.fetchData()}
        />
      )}
      {showImportWA && (
        <ImportWhatsAppModal
          groups={data.groups}
          onClose={() => setShowImportWA(false)}
          onImported={() => data.fetchData()}
        />
      )}
      {sanitizeInitialScope && (
        <SanitizeWhatsAppModal
          initialScope={sanitizeInitialScope}
          selectedContacts={data.selectedContacts}
          groups={data.groups}
          instances={data.connectedInstances}
          stats={data.stats}
          onClose={() => setSanitizeInitialScope(null)}
          onCompleted={() => data.fetchData()}
        />
      )}

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </AppLayout>
  );
}

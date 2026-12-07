'use client';

import { useEffect, useState } from 'react';
import type {
  Contact,
  ContactGroup,
  ContactStats,
  WAInstance,
} from './contacts-types';

export function useContactsData() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [groups, setGroups] = useState<ContactGroup[]>([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<ContactStats | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalContacts, setTotalContacts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [connectedInstances, setConnectedInstances] = useState<WAInstance[]>(
    []
  );

  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(h);
  }, [search]);

  useEffect(() => {
    fetch('/api/whatsapp/instances')
      .then((r) => r.json())
      .then((data) => {
        const all: WAInstance[] = Array.isArray(data)
          ? data
          : data.instances || [];
        setConnectedInstances(all.filter((i) => i.status === 'CONNECTED'));
      })
      .catch(() => {});
  }, []);

  const fetchData = async (
    currentPage = page,
    searchVal = debouncedSearch,
    groupFilter = selectedGroupFilter,
    currentLimit = limit,
    statusVal = statusFilter
  ) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({
        page: String(currentPage),
        limit: String(currentLimit),
        search: searchVal,
        groupId: groupFilter,
        status: statusVal,
      });
      const response = await fetch(`/api/contacts?${query}`);
      if (response.ok) {
        const data = await response.json();
        setContacts(data.contacts || []);
        setGroups(data.groups || []);
        if (data.stats) setStats(data.stats);
        if (data.pagination) {
          setTotalContacts(data.pagination.total || 0);
          setTotalPages(data.pagination.totalPages || 1);
          if (data.pagination.page !== page) setPage(data.pagination.page);
        }
      }
    } catch (err) {
      console.error('Erro ao buscar contatos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [selectedGroupFilter, debouncedSearch, limit, statusFilter]);

  useEffect(() => {
    fetchData(page, debouncedSearch, selectedGroupFilter, limit, statusFilter);
  }, [page, selectedGroupFilter, debouncedSearch, limit, statusFilter]);

  const handleExportCSV = () => {
    const query = new URLSearchParams({
      search: debouncedSearch,
      groupId: selectedGroupFilter,
      status: statusFilter,
      export: 'csv',
    });
    window.open(`/api/contacts?${query}`, '_blank');
  };

  const handleToggleOptOut = async (contact: Contact) => {
    try {
      const res = await fetch(`/api/contacts/${contact.id}/optout`, {
        method: 'PATCH',
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const deleteContactById = async (id: string) => {
    try {
      const res = await fetch(`/api/contacts?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchData();
        setSelectedContacts((prev) => prev.filter((i) => i !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteSelectedContacts = async () => {
    try {
      const res = await fetch('/api/contacts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedContacts }),
      });
      if (res.ok) {
        fetchData();
        setSelectedContacts([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteGroupById = async (groupId: string) => {
    try {
      await fetch(`/api/contacts/groups?id=${groupId}`, { method: 'DELETE' });
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  return {
    contacts,
    groups,
    search,
    setSearch,
    debouncedSearch,
    selectedGroupFilter,
    setSelectedGroupFilter,
    statusFilter,
    setStatusFilter,
    selectedContacts,
    setSelectedContacts,
    loading,
    stats,
    page,
    setPage,
    limit,
    setLimit,
    totalContacts,
    totalPages,
    connectedInstances,
    fetchData,
    handleExportCSV,
    handleToggleOptOut,
    deleteContactById,
    deleteSelectedContacts,
    deleteGroupById,
  };
}

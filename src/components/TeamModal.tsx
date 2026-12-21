'use client';

import { useEffect, useState } from 'react';
import {
  X,
  Users,
  Plus,
  Mail,
  Trash2,
  Shield,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRightLeft,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';
import {
  RBAC_PERMISSION_MATRIX,
  type InviteRole,
  type WorkspaceRole,
} from '@/lib/schemas/persistence';

function roleBadgeStyle(role: WorkspaceRole) {
  if (role === 'owner') {
    return {
      borderColor: 'var(--color-unclear-border)',
      background: 'var(--color-unclear-soft)',
      color: 'var(--color-unclear)',
    };
  }
  if (role === 'admin') {
    return {
      borderColor: '#36548a',
      background: 'var(--color-primary-soft)',
      color: 'var(--color-primary)',
    };
  }
  if (role === 'editor') {
    return {
      borderColor: 'var(--color-confirmed-border)',
      background: 'var(--color-confirmed-soft)',
      color: 'var(--color-confirmed)',
    };
  }
  return {
    borderColor: '#363636',
    background: '#262626',
    color: '#9ca3af',
  };
}

export function TeamModal() {
  const {
    teamModalOpen,
    setTeamModalOpen,
    user,
    workspaces,
    activeWorkspaceId,
    members,
    invites,
    blockingWorkspaces,
    isLoadingMembers,
    fetchMembers,
    createWorkspace,
    inviteMember,
    updateMemberRole,
    removeMemberOrInvite,
    transferWorkspaceOwnership,
    clearBlockingWorkspaces,
    deleteAccount,
  } = useAuthStore();

  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<InviteRole>('editor');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [forceDeleteConfirm, setForceDeleteConfirm] = useState('');
  const [transferSelections, setTransferSelections] = useState<Record<string, string>>({});
  const [transferringWorkspaceId, setTransferringWorkspaceId] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
  const currentRole: WorkspaceRole = activeWorkspace?.role ?? 'viewer';
  const canManage = RBAC_PERMISSION_MATRIX[currentRole].canManageMembers;
  const canTransferOwnership = RBAC_PERMISSION_MATRIX[currentRole].canTransferOwnership;
  const effectiveInviteRole: InviteRole =
    currentRole === 'admin' && inviteRole === 'admin' ? 'editor' : inviteRole;

  useEffect(() => {
    if (!teamModalOpen) return;
    if (activeWorkspaceId) {
      void fetchMembers(activeWorkspaceId);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTeamModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [teamModalOpen, activeWorkspaceId, fetchMembers, setTeamModalOpen]);

  if (!teamModalOpen) return null;

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    setFeedback(null);
    const ws = await createWorkspace(newWorkspaceName.trim());
    if (ws) {
      setNewWorkspaceName('');
      setFeedback({ type: 'ok', text: `Created workspace "${ws.name}".` });
    } else {
      setFeedback({ type: 'err', text: 'Could not create workspace.' });
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setFeedback(null);
    const effectiveRole: InviteRole =
      currentRole === 'admin' && inviteRole === 'admin' ? 'editor' : inviteRole;
    const res = await inviteMember(inviteEmail.trim(), effectiveRole);
    if (res.ok) {
      setInviteEmail('');
      setFeedback({ type: 'ok', text: res.message ?? 'Invite sent.' });
    } else {
      setFeedback({ type: 'err', text: res.message ?? 'Invite failed.' });
    }
  };

  const handleTransferOwnership = async (
    workspaceId: string,
    workspaceName: string,
    newOwnerUserId: string,
    memberLabel: string
  ) => {
    const confirmed = window.confirm(
      `Transfer ownership of "${workspaceName}" to ${memberLabel}? You will be demoted from Owner.`
    );
    if (!confirmed) return;

    setFeedback(null);
    setTransferringWorkspaceId(workspaceId);
    try {
      const res = await transferWorkspaceOwnership(workspaceId, newOwnerUserId);
      if (res.ok) {
        setFeedback({
          type: 'ok',
          text: res.message ?? `Ownership of "${workspaceName}" transferred to ${memberLabel}.`,
        });
      } else {
        setFeedback({ type: 'err', text: res.message ?? 'Ownership transfer failed.' });
      }
    } finally {
      setTransferringWorkspaceId(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm.trim() !== 'DELETE') return;
    setFeedback(null);
    setDeletingAccount(true);
    try {
      const res = await deleteAccount();
      if (res.ok) {
        setDeleteConfirm('');
        setForceDeleteConfirm('');
        setTeamModalOpen(false);
      } else if (res.blocked && res.blockingWorkspaces?.length) {
        setFeedback({
          type: 'err',
          text:
            res.message ??
            'Resolve sole-owner shared workspaces below before deleting your account.',
        });
      } else {
        setFeedback({ type: 'err', text: res.message ?? 'Account deletion failed.' });
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleForceDeleteAccount = async () => {
    if (
      forceDeleteConfirm.trim() !== 'DELETE TEAM DATA' ||
      blockingWorkspaces.length === 0
    ) {
      return;
    }
    setFeedback(null);
    setDeletingAccount(true);
    try {
      const res = await deleteAccount(blockingWorkspaces.map((w) => w.workspace_id));
      if (res.ok) {
        setDeleteConfirm('');
        setForceDeleteConfirm('');
        setTeamModalOpen(false);
      } else {
        setFeedback({ type: 'err', text: res.message ?? 'Force deletion failed.' });
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-modal-title"
      onClick={() => setTeamModalOpen(false)}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        style={{ background: '#1f1f1f', borderColor: '#333333' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-3 border-b pb-4" style={{ borderColor: '#262626' }}>
          <div>
            <h2
              id="team-modal-title"
              className="flex items-center gap-2 text-base font-semibold"
              style={{ color: 'var(--color-ink)' }}
            >
              <Users className="h-4 w-4" style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              Team &amp; Access
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span style={{ color: 'var(--color-muted)' }}>
                Workspace:{' '}
                <strong style={{ color: 'var(--color-ink)' }}>
                  {activeWorkspace?.name ?? 'None selected'}
                </strong>
              </span>
              {activeWorkspace && (
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                  style={roleBadgeStyle(currentRole)}
                >
                  {currentRole}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTeamModalOpen(false)}
            className="rounded-lg p-1.5 transition-colors hover:bg-white/10"
            style={{ color: 'var(--color-muted)' }}
            aria-label="Close team settings"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {feedback && (
          <div
            className="mb-4 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{
              borderColor:
                feedback.type === 'ok'
                  ? 'var(--color-confirmed-border)'
                  : 'var(--color-danger-border)',
              background:
                feedback.type === 'ok'
                  ? 'var(--color-confirmed-soft)'
                  : 'var(--color-danger-soft)',
              color:
                feedback.type === 'ok' ? 'var(--color-confirmed)' : 'var(--color-danger)',
            }}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Create New Workspace */}
        <section className="mb-5 rounded-xl border p-4" style={{ borderColor: '#2a2a2a', background: '#191919' }}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: '#8c8c8c' }}>
            Create Workspace
          </h3>
          <form onSubmit={(e) => void handleCreateWorkspace(e)} className="flex gap-2">
            <input
              type="text"
              value={newWorkspaceName}
              onChange={(e) => setNewWorkspaceName(e.target.value)}
              placeholder="e.g., Acme Client Scoping"
              aria-label="New workspace name"
              className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs"
              style={{ borderColor: '#333333', background: '#282828', color: '#fcfcfc' }}
            />
            <button
              type="submit"
              disabled={!newWorkspaceName.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors hover:brightness-95 disabled:opacity-50"
              style={{ background: '#f1f3f5', color: '#141416' }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create
            </button>
          </form>
        </section>

        {/* Invite Bar (owner / admin only) */}
        {canManage && activeWorkspace && (
          <section className="mb-5 rounded-xl border p-4" style={{ borderColor: '#2a2a2a', background: '#191919' }}>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: '#8c8c8c' }}>
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Invite Collaborator
            </h3>
            <form onSubmit={(e) => void handleInvite(e)} className="flex flex-wrap gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="collaborator@company.com"
                aria-label="Collaborator email address"
                className="min-w-[200px] flex-1 rounded-xl border px-3 py-2 text-xs"
                style={{ borderColor: '#333333', background: '#282828', color: '#fcfcfc' }}
              />
              <select
                value={effectiveInviteRole}
                onChange={(e) => setInviteRole(e.target.value as InviteRole)}
                aria-label="Invite role"
                className="rounded-xl border px-3 py-2 text-xs"
                style={{ borderColor: '#333333', background: '#282828', color: '#fcfcfc' }}
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
                {currentRole === 'owner' && <option value="admin">Admin</option>}
              </select>
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110"
                style={{ background: 'var(--color-primary-solid)' }}
              >
                Send Invite
              </button>
            </form>
            {currentRole === 'admin' && (
              <p className="mt-2 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                Admins can invite Editors or Viewers. Only Owners can invite Admins or transfer
                ownership.
              </p>
            )}
          </section>
        )}

        {/* Members List */}
        <section className="mb-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: '#8c8c8c' }}>
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Members ({members.length})
            </h3>
            {isLoadingMembers && (
              <span className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                Refreshing...
              </span>
            )}
          </div>

          {members.length === 0 ? (
            <p className="rounded-xl border p-3 text-xs" style={{ borderColor: '#2a2a2a', color: 'var(--color-muted)' }}>
              No members loaded for this workspace yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {members.map((member) => {
                const isSelf = member.user_id === user?.id;
                const targetIsOwner = member.role === 'owner';
                const targetIsAdmin = member.role === 'admin';
                const memberLabel = member.display_name || member.email || 'Workspace member';
                const canEditTarget =
                  canManage &&
                  !isSelf &&
                  !targetIsOwner &&
                  !(currentRole === 'admin' && targetIsAdmin);
                const canTransferToTarget =
                  canTransferOwnership && Boolean(activeWorkspaceId) && !isSelf && !targetIsOwner;

                return (
                  <li
                    key={member.user_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs"
                    style={{ borderColor: '#2a2a2a', background: '#191919' }}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium" style={{ color: 'var(--color-ink)' }}>
                        {memberLabel}
                        {isSelf && (
                          <span className="ml-1.5 text-[10px]" style={{ color: 'var(--color-muted)' }}>
                            (You)
                          </span>
                        )}
                      </p>
                      {member.email && (
                        <p className="truncate text-[11px]" style={{ color: 'var(--color-muted)' }}>
                          {member.email}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {canTransferToTarget && activeWorkspace && (
                        <button
                          type="button"
                          disabled={transferringWorkspaceId === activeWorkspace.id}
                          onClick={() =>
                            void handleTransferOwnership(
                              activeWorkspace.id,
                              activeWorkspace.name,
                              member.user_id,
                              memberLabel
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
                          style={{
                            borderColor: 'var(--color-unclear-border)',
                            color: 'var(--color-unclear)',
                          }}
                          title={`Transfer ownership of ${activeWorkspace.name} to ${memberLabel}`}
                        >
                          <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                          Transfer Ownership
                        </button>
                      )}

                      {canEditTarget ? (
                        <>
                          <select
                            value={member.role}
                            onChange={(e) =>
                              void updateMemberRole(
                                member.user_id,
                                e.target.value as InviteRole
                              )
                            }
                            aria-label={`Role for ${memberLabel}`}
                            className="rounded-lg border px-2 py-1 text-[11px]"
                            style={{
                              borderColor: '#333333',
                              background: '#282828',
                              color: '#fcfcfc',
                            }}
                          >
                            {currentRole === 'owner' && <option value="admin">Admin</option>}
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => void removeMemberOrInvite({ userId: member.user_id })}
                            className="rounded-lg p-1.5 transition-colors hover:bg-white/10"
                            style={{ color: 'var(--color-danger)' }}
                            title="Remove member"
                            aria-label={`Remove ${memberLabel}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                          style={roleBadgeStyle(member.role)}
                        >
                          {member.role}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Pending Invites */}
        {invites.length > 0 && (
          <section className="mb-5 space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide" style={{ color: '#8c8c8c' }}>
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Pending Invites ({invites.length})
            </h3>
            <ul className="space-y-2">
              {invites.map((invite) => (
                <li
                  key={invite.id}
                  className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs"
                  style={{ borderColor: '#2a2a2a', background: '#191919' }}
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium" style={{ color: 'var(--color-ink)' }}>
                      {invite.email}
                    </p>
                    <p className="text-[10px]" style={{ color: 'var(--color-muted)' }}>
                      {invite.status} · expires {invite.expires_at.slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                      style={roleBadgeStyle(invite.role)}
                    >
                      {invite.role}
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => void removeMemberOrInvite({ inviteId: invite.id })}
                        className="rounded-lg p-1.5 transition-colors hover:bg-white/10"
                        style={{ color: 'var(--color-danger)' }}
                        title="Revoke invite"
                        aria-label={`Revoke invite for ${invite.email}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Account Deletion Danger Zone */}
        <section
          className="rounded-xl border p-4"
          style={{
            borderColor: 'var(--color-danger-border)',
            background: 'var(--color-danger-soft)',
          }}
        >
          <h3 className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-danger)' }}>
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Delete Account
          </h3>
          <p className="mt-1 text-[11px]" style={{ color: 'var(--color-ink-body)' }}>
            Schedules permanent deletion of your account and personal workspace data. Type{' '}
            <code className="font-mono font-semibold text-[#fcfcfc]">DELETE</code> to confirm.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="Type DELETE"
              aria-label="Type DELETE to confirm account deletion"
              className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs"
              style={{
                borderColor: 'var(--color-danger-border)',
                background: '#191919',
                color: '#fcfcfc',
              }}
            />
            <button
              type="button"
              disabled={deleteConfirm.trim() !== 'DELETE' || deletingAccount}
              onClick={() => void handleDeleteAccount()}
              className="shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-40"
              style={{ background: '#b91c1c' }}
            >
              {deletingAccount ? 'Deleting...' : 'Delete Account'}
            </button>
          </div>

          {/* Sole-Owner Workspace Resolution */}
          {blockingWorkspaces.length > 0 && (
            <div
              className="mt-4 space-y-3 rounded-xl border p-3.5"
              style={{ borderColor: 'var(--color-danger-border)', background: '#191919' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold" style={{ color: 'var(--color-unclear)' }}>
                    Sole-Owner Workspace Resolution
                  </h4>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--color-muted)' }}>
                    You are the sole owner of {blockingWorkspaces.length} shared{' '}
                    {blockingWorkspaces.length === 1 ? 'workspace' : 'workspaces'}. Transfer
                    ownership or explicitly confirm deleting shared team data.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearBlockingWorkspaces}
                  className="rounded-lg p-1 text-[11px] hover:bg-white/10"
                  style={{ color: 'var(--color-muted)' }}
                  aria-label="Dismiss resolution panel"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <ul className="space-y-2">
                {blockingWorkspaces.map((ws) => {
                  const defaultCandidate = ws.transfer_candidates[0]?.user_id ?? '';
                  const selectedUserId = transferSelections[ws.workspace_id] ?? defaultCandidate;
                  const selectedCandidate = ws.transfer_candidates.find(
                    (c) => c.user_id === selectedUserId
                  );
                  const candidateLabel =
                    selectedCandidate?.display_name ||
                    selectedCandidate?.email ||
                    'selected member';

                  return (
                    <li
                      key={ws.workspace_id}
                      className="rounded-lg border p-3 text-xs"
                      style={{ borderColor: '#2a2a2a', background: '#1f1f1f' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>
                            {ws.name}
                          </p>
                          <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
                            {ws.member_count} members
                          </p>
                        </div>

                        {ws.transfer_candidates.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={selectedUserId}
                              onChange={(e) =>
                                setTransferSelections((prev) => ({
                                  ...prev,
                                  [ws.workspace_id]: e.target.value,
                                }))
                              }
                              aria-label={`New owner for ${ws.name}`}
                              className="rounded-lg border px-2 py-1 text-[11px]"
                              style={{
                                borderColor: '#333333',
                                background: '#262626',
                                color: '#fcfcfc',
                              }}
                            >
                              {ws.transfer_candidates.map((cand) => (
                                <option key={cand.user_id} value={cand.user_id}>
                                  {cand.display_name || cand.email || cand.user_id} ({cand.role})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!selectedUserId || transferringWorkspaceId === ws.workspace_id}
                              onClick={() =>
                                void handleTransferOwnership(
                                  ws.workspace_id,
                                  ws.name,
                                  selectedUserId,
                                  candidateLabel
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-white/10 disabled:opacity-50"
                              style={{
                                borderColor: 'var(--color-unclear-border)',
                                color: 'var(--color-unclear)',
                              }}
                            >
                              <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                              Transfer Ownership
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="border-t pt-3" style={{ borderColor: '#262626' }}>
                <p className="text-[11px]" style={{ color: 'var(--color-ink-body)' }}>
                  Or type{' '}
                  <code className="font-mono font-semibold text-[#fcfcfc]">DELETE TEAM DATA</code>{' '}
                  to permanently delete these shared workspaces along with your account.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={forceDeleteConfirm}
                    onChange={(e) => setForceDeleteConfirm(e.target.value)}
                    placeholder="Type DELETE TEAM DATA"
                    aria-label="Type DELETE TEAM DATA to force delete shared workspaces and account"
                    className="min-w-[180px] flex-1 rounded-xl border px-3 py-2 text-xs"
                    style={{
                      borderColor: 'var(--color-danger-border)',
                      background: '#1f1f1f',
                      color: '#fcfcfc',
                    }}
                  />
                  <button
                    type="button"
                    disabled={
                      forceDeleteConfirm.trim() !== 'DELETE TEAM DATA' || deletingAccount
                    }
                    onClick={() => void handleForceDeleteAccount()}
                    className="shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-40"
                    style={{ background: '#991b1b' }}
                  >
                    {deletingAccount
                      ? 'Deleting...'
                      : 'Force Delete Shared Workspaces & Account'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

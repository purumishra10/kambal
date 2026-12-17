import {
  CATEGORIES,
  CATEGORY_LABELS,
  URGENCIES,
  formatCategoryQty,
  type Category,
  type ShelterRequest,
  type SurgeInfo,
  type Urgency,
} from '@blanket-run/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, getErrorMessage } from '../api';
import { RequestProgressBar } from '../components/RequestProgressBar';
import {
  CategoryBadge,
  EmptyState,
  ErrorAlert,
  SkeletonList,
  SurgeBadge,
  UrgencyChip,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function EditableRequestCard({
  req,
  canManage,
}: {
  req: ShelterRequest;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [editing, setEditing] = useState(false);
  const [qtyRequested, setQtyRequested] = useState(req.qtyRequested);
  const [urgency, setUrgency] = useState<Urgency>(req.urgency);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['requests'] });
    void queryClient.invalidateQueries({ queryKey: ['bundles'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    void queryClient.invalidateQueries({ queryKey: ['activity'] });
  };

  const patchMutation = useMutation({
    mutationFn: (body: { qtyRequested?: number; urgency?: Urgency; status?: 'CANCELLED' }) =>
      api.patchRequest(req.requestId, body),
    onSuccess: (updated, vars) => {
      if (vars.status === 'CANCELLED') {
        showToast('Need cancelled. Any over-committed bundles were flagged for reroute.', 'info');
      } else {
        showToast(
          `Updated ${CATEGORY_LABELS[updated.category].toLowerCase()} target to ${updated.qtyRequested}.`,
          'success',
        );
      }
      setEditing(false);
      invalidate();
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CategoryBadge category={req.category} />
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
              req.status === 'OPEN'
                ? 'bg-emerald-50 text-emerald-800'
                : req.status === 'FULFILLED'
                  ? 'bg-sky-50 text-sky-800'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {req.status}
          </span>
        </div>

        <UrgencyChip
          urgency={req.effectiveUrgency ?? req.urgency}
          escalatedFrom={req.urgency}
        />
      </div>

      {req.note && <p className="text-xs text-slate-600">“{req.note}”</p>}

      <RequestProgressBar req={req} />

      {canManage && req.status !== 'CANCELLED' && (
        <div className="pt-2 border-t border-slate-100">
          {!editing ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQtyRequested(req.qtyRequested);
                  setUrgency(req.urgency);
                  setEditing(true);
                }}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-3.5 text-xs font-semibold text-slate-800"
              >
                Edit quantity / urgency
              </button>
              {req.status === 'OPEN' && (
                <button
                  type="button"
                  disabled={patchMutation.isPending}
                  onClick={() => patchMutation.mutate({ status: 'CANCELLED' })}
                  className="min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 text-xs font-semibold text-rose-800 disabled:opacity-50"
                >
                  Cancel need
                </button>
              )}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                patchMutation.mutate({ qtyRequested, urgency });
              }}
              className="grid sm:grid-cols-3 gap-2.5 items-end bg-slate-50 p-3 rounded-xl border border-slate-200"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Target Qty (min {req.qtyDelivered})
                </label>
                <input
                  type="number"
                  min={req.qtyDelivered}
                  max={500}
                  required
                  value={qtyRequested}
                  onChange={(e) => setQtyRequested(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Urgency
                </label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as Urgency)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  {URGENCIES.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={patchMutation.isPending}
                  className="flex-1 min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-xs font-bold px-3"
                >
                  {patchMutation.isPending ? 'Saving…' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export function ShelterDetailPage({
  surgeByShelter,
  renderReceiptsSection,
}: {
  surgeByShelter?: Map<string, SurgeInfo>;
  renderReceiptsSection?: (shelterId: string, canManage: boolean) => React.ReactNode;
}) {
  const { id = '' } = useParams<{ id: string }>();
  const { devUserId, canManageShelter } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState<Category>('BLANKET');
  const [qtyRequested, setQtyRequested] = useState<number>(20);
  const [urgency, setUrgency] = useState<Urgency>('HIGH');
  const [note, setNote] = useState<string>('');

  const shelterQuery = useQuery({
    queryKey: ['location', id, devUserId],
    queryFn: () => api.getLocation(id),
    enabled: Boolean(id),
  });

  const requestsQuery = useQuery({
    queryKey: ['requests', 'shelter', id, devUserId],
    queryFn: () => api.getRequests({ shelterId: id }),
    enabled: Boolean(id),
    refetchInterval: 5_000,
  });

  const canManage = canManageShelter(id);
  const surge = surgeByShelter?.get(id);

  const createMutation = useMutation({
    mutationFn: () =>
      api.createRequest({
        shelterId: id,
        category,
        qtyRequested,
        urgency,
        note: note.trim() || undefined,
      }),
    onSuccess: (created) => {
      showToast(
        `Posted need for ${formatCategoryQty(created.category, created.qtyRequested)}!`,
        'success',
      );
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  if (shelterQuery.isLoading) {
    return <SkeletonList count={3} />;
  }

  if (shelterQuery.error || !shelterQuery.data) {
    return (
      <ErrorAlert
        error={shelterQuery.error ?? new Error('Shelter not found')}
        onRetry={() => void shelterQuery.refetch()}
      />
    );
  }

  const shelter = shelterQuery.data;
  const requests = requestsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/shelters"
          className="inline-flex items-center text-xs font-semibold text-sky-700 hover:underline mb-2"
        >
          ← All Shelters
        </Link>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{shelter.name}</h1>
              <p className="text-sm text-slate-600">{shelter.area}</p>
            </div>
            <div className="flex items-center gap-2">
              <SurgeBadge
                level={surge?.level ?? requests[0]?.surgeLevel}
                minC={surge?.overrideMinC ?? surge?.forecastMinC}
              />
              <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
                Open {shelter.openHours}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Coordinator: {shelter.contactName} · {shelter.contactPhone}
          </p>
        </div>
      </div>

      {canManage ? (
        <section className="rounded-2xl bg-white border border-amber-200 shadow-sm p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Post Shelter Need</h2>
            <p className="text-xs text-slate-500">
              Volunteers matching this category will see your shelter ranked by urgency and
              distance.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="grid sm:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label
                htmlFor="req-category"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Category
              </label>
              <select
                id="req-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="req-qty" className="block text-xs font-semibold text-slate-700 mb-1">
                Qty Needed (1–500)
              </label>
              <input
                id="req-qty"
                type="number"
                min={1}
                max={500}
                required
                value={qtyRequested}
                onChange={(e) => setQtyRequested(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="req-urgency"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Urgency
              </label>
              <select
                id="req-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as Urgency)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              >
                {URGENCIES.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="req-note" className="block text-xs font-semibold text-slate-700 mb-1">
                Note (optional)
              </label>
              <input
                id="req-note"
                type="text"
                maxLength={200}
                placeholder="e.g. Urgent tonight"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-[44px] rounded-xl bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-sm font-bold px-4"
            >
              {createMutation.isPending ? 'Posting…' : '+ Post Need'}
            </button>
          </form>
        </section>
      ) : (
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 text-xs text-slate-600">
          Shelter coordinators assigned to <strong>{shelter.name}</strong> can post or adjust needs
          here.
        </div>
      )}

      {renderReceiptsSection && renderReceiptsSection(id, canManage)}

      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Needs at {shelter.name} ({requests.length})
        </h2>

        {requestsQuery.error && (
          <ErrorAlert error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
        )}

        {requestsQuery.isLoading ? (
          <SkeletonList count={2} />
        ) : requests.length === 0 ? (
          <EmptyState
            title="No requests posted for this shelter yet"
            description="Coordinators can post winter blanket and clothing needs above."
          />
        ) : (
          <div className="grid gap-3">
            {requests.map((req) => (
              <EditableRequestCard key={req.requestId} req={req} canManage={canManage} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

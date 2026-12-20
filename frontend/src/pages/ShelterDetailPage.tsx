import { cityOf } from '@blanket-run/shared';
import { OtherCity } from '../context/CityContext';
import { useCity } from '../context/CityContext';
import { Building } from '../components/illustrations/Building';
import {
  assessFreshness,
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
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ShelterStockForm } from '../components/ShelterStockForm';
import { api, getErrorMessage } from '../api';
import { detectDiscrepancies } from '../lib/commandCenter';
import {
  AlertBeaconSvg,
  CategoryIllustration,
  ClockSvg,
  MapPinSvg,
  ShelterHouseIllustration,
} from '../components/illustrations/WinterIcons';
import { RequestProgressBar } from '../components/RequestProgressBar';
import {
  CategoryBadge,
  EmptyState,
  ErrorAlert,
  FreshnessBadge,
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
    <div className="rounded-3xl bg-ivory-paper border border-midnight/12 shadow-storybook p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-frost-light border border-frost-deep flex items-center justify-center">
            <CategoryIllustration category={req.category} className="w-7 h-7" />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={req.category} />
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                req.status === 'OPEN'
                  ? 'bg-pine-soft text-pine-dark border-pine/25'
                  : req.status === 'FULFILLED'
                    ? 'bg-frost-light text-midnight border-frost-deep'
                    : 'bg-cranberry-soft text-cranberry-dark border-cranberry/30'
              }`}
            >
              {req.status}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <FreshnessBadge kind="NEED" timestamp={req.updatedAt || req.createdAt} />
          <UrgencyChip
            urgency={req.effectiveUrgency ?? req.urgency}
            escalatedFrom={req.urgency}
          />
        </div>
      </div>

      {req.note && <p className="text-xs text-midnight-muted italic">“{req.note}”</p>}

      <RequestProgressBar req={req} />

      {canManage && req.status !== 'CANCELLED' && (
        <div className="pt-3 border-t border-midnight/10">
          {!editing ? (
            <div className="flex flex-wrap items-center gap-2">
              {req.status === 'OPEN' &&
                assessFreshness('NEED', req.updatedAt || req.createdAt).status !== 'FRESH' && (
                  <button
                    type="button"
                    disabled={patchMutation.isPending}
                    onClick={() => patchMutation.mutate({ urgency: req.urgency })}
                    className="min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark px-4 text-xs font-bold text-ivory disabled:opacity-50 transition-colors"
                  >
                    ✓ Verify Need Still Open
                  </button>
                )}
              <button
                type="button"
                onClick={() => {
                  setQtyRequested(req.qtyRequested);
                  setUrgency(req.urgency);
                  setEditing(true);
                }}
                className="min-h-[44px] rounded-xl border border-midnight/20 bg-ivory hover:bg-frost-light px-4 text-xs font-bold text-midnight transition-colors"
              >
                Edit quantity / urgency
              </button>
              {req.status === 'OPEN' && (
                <button
                  type="button"
                  disabled={patchMutation.isPending}
                  onClick={() => patchMutation.mutate({ status: 'CANCELLED' })}
                  className="min-h-[44px] rounded-xl border border-cranberry/35 bg-cranberry-soft hover:bg-cranberry/15 px-4 text-xs font-bold text-cranberry-dark disabled:opacity-50 transition-colors"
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
              className="grid sm:grid-cols-3 gap-3 items-end bg-ivory p-4 rounded-2xl border border-midnight/12"
            >
              <div>
                <label htmlFor={`target-${req.requestId}`} className="block text-[11px] font-bold text-midnight mb-1">
                  Target Qty (min {req.qtyDelivered})
                </label>
                <input
                  id={`target-${req.requestId}`}
                  type="number"
                  min={req.qtyDelivered}
                  max={500}
                  required
                  value={qtyRequested}
                  onChange={(e) => setQtyRequested(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory-paper px-3 text-sm font-bold text-midnight"
                />
              </div>

              <div>
                <label htmlFor={`urgency-${req.requestId}`} className="block text-[11px] font-bold text-midnight mb-1">Urgency</label>
                <select
                  id={`urgency-${req.requestId}`}
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as Urgency)}
                  className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory-paper px-3 text-sm font-medium text-midnight"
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
                  className="flex-1 min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark disabled:bg-midnight/25 text-ivory text-xs font-bold px-3 transition-colors"
                >
                  {patchMutation.isPending ? 'Saving…' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="min-h-[44px] rounded-xl border border-midnight/20 bg-ivory-paper px-3 text-xs font-semibold text-midnight"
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
  const [params] = useSearchParams();
  const { devUserId, canManageShelter } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [category, setCategory] = useState<Category>('BLANKET');
  const [qtyRequested, setQtyRequested] = useState<number>(20);
  const [urgency, setUrgency] = useState<Urgency>('HIGH');
  const [note, setNote] = useState<string>('');

  const { city } = useCity();
  const shelterQuery = useQuery({
    queryKey: ['location', id, devUserId],
    queryFn: () => api.getLocation(id),
    enabled: Boolean(id),
  });

  const requestsQuery = useQuery({
    queryKey: ['requests', 'shelter', id, devUserId, city],
    queryFn: () => api.getRequests({ shelterId: id }, city),
    enabled: Boolean(id),
    refetchInterval: 5_000,
  });

  const deliveredBundlesQuery = useQuery({
    queryKey: ['bundles', 'DELIVERED', id, devUserId],
    queryFn: () => api.getBundles({ status: 'DELIVERED', targetShelterId: id }),
    enabled: Boolean(id),
    refetchInterval: 8_000,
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
  if (cityOf(shelter) !== city) return <OtherCity city={cityOf(shelter)} />;
  const requests = requestsQuery.data ?? [];
  const shelterDiscrepancies = detectDiscrepancies({
    locations: [shelter],
    openRequests: requests.filter((r) => r.status === 'OPEN'),
    deliveredBundles: deliveredBundlesQuery.data ?? [],
  });

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/shelters"
          className="inline-flex items-center min-h-[36px] text-xs font-bold text-pine hover:underline mb-2"
        >
          ← All Shelters
        </Link>

        <div className="rounded-3xl bg-ivory-paper border border-midnight/12 shadow-storybook p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5">
              <Building id={id}/>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-midnight">
                  {shelter.name}
                </h1>
                <p className="text-sm text-midnight-muted flex items-center gap-1 mt-0.5">
                  <MapPinSvg className="w-4 h-4 text-cranberry shrink-0" />
                  <span>{shelter.area}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SurgeBadge
                level={surge?.level ?? requests[0]?.surgeLevel}
                minC={surge?.overrideMinC ?? surge?.forecastMinC}
              />
              {surge?.fetchedAt && (
                <FreshnessBadge kind="FORECAST" timestamp={surge.fetchedAt} />
              )}
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-frost-light border border-frost-deep px-3 py-1.5 text-xs font-semibold text-midnight">
                <ClockSvg className="w-3.5 h-3.5 text-pine" />
                Open {shelter.openHours}
              </span>
            </div>
          </div>

          <p className="text-xs text-midnight-muted">
            Coordinator: <strong className="text-midnight">{shelter.contactName}</strong> ·{' '}
            {shelter.contactPhone}
          </p>

          {shelter.stockReports && Object.keys(shelter.stockReports).length > 0 && (
            <div className="pt-2.5 border-t border-midnight/10 space-y-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-midnight-muted">
                Reported Physical Stock &amp; Freshness
              </p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const rep = shelter.stockReports?.[cat];
                  if (!rep) return null;
                  return (
                    <div
                      key={cat}
                      className="rounded-2xl bg-ivory border border-midnight/10 px-3 py-2 text-xs flex flex-wrap items-center gap-2"
                    >
                      <span className="font-bold text-midnight">{CATEGORY_LABELS[cat]}:</span>
                      <span>
                        <strong>{rep.onHand}</strong> on hand · {rep.issuedLast7Days} issued/7d
                      </span>
                      <FreshnessBadge kind="STOCK" timestamp={rep.reportedAt} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {shelterDiscrepancies.length > 0 && (
        <section
          role="region"
          aria-label="Cross-source mismatch alerts"
          className="rounded-3xl bg-cranberry-soft/75 border border-cranberry/40 shadow-storybook p-4 sm:p-5 space-y-2.5"
        >
          <div className="flex items-center gap-2">
            <AlertBeaconSvg className="w-5 h-5 text-cranberry shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-cranberry-dark">
              Mismatch Alerts ({shelterDiscrepancies.length})
            </h2>
          </div>
          <ul className="space-y-2 text-xs text-midnight">
            {shelterDiscrepancies.map((d) => (
              <li
                key={d.id}
                className="rounded-2xl bg-ivory-paper border border-cranberry/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="font-bold text-midnight">{d.title}</p>
                  <p className="text-midnight-muted mt-0.5">{d.detail}</p>
                </div>
                <span className="rounded-full bg-cranberry text-ivory px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                  {d.severity}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canManage && shelter.type === 'SHELTER' &&
        <ShelterStockForm key={id} shelter={shelter} open={params.get('stock') === '1'} />}
      {canManage ? (
        <section className="rounded-3xl bg-ivory-paper border-2 border-amber-gold/60 shadow-storybook p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-midnight">Post Shelter Need</h2>
            <p className="text-xs sm:text-sm text-midnight-muted mt-0.5">
              Volunteers claiming matching bundles will see your shelter ranked by urgency, open
              need, and distance.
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
              <label htmlFor="req-category" className="block text-xs font-bold text-midnight mb-1">
                Category
              </label>
              <select
                id="req-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-3 text-sm font-medium text-midnight"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="req-qty" className="block text-xs font-bold text-midnight mb-1">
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
                className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-3 text-sm font-bold text-midnight"
              />
            </div>

            <div>
              <label htmlFor="req-urgency" className="block text-xs font-bold text-midnight mb-1">
                Urgency
              </label>
              <select
                id="req-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as Urgency)}
                className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-3 text-sm font-medium text-midnight"
              >
                {URGENCIES.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="req-note" className="block text-xs font-bold text-midnight mb-1">
                Note (optional)
              </label>
              <input
                id="req-note"
                type="text"
                maxLength={200}
                placeholder="e.g. Urgent tonight"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-midnight/20 bg-ivory px-3 text-sm text-midnight"
              />
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-[44px] rounded-xl bg-pine hover:bg-pine-dark disabled:bg-midnight/25 text-ivory text-sm font-bold px-4 shadow-sm transition-colors"
            >
              {createMutation.isPending ? 'Posting…' : '+ Post Need'}
            </button>
          </form>
        </section>
      ) : (
        <div className="rounded-2xl bg-frost-light border border-frost-deep px-4 py-3 text-xs sm:text-sm text-midnight-muted">
          Shelter coordinators assigned to <strong className="text-midnight">{shelter.name}</strong>{' '}
          can post or adjust winter needs here.
        </div>
      )}

      {renderReceiptsSection && renderReceiptsSection(id, canManage)}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold text-midnight">
          Needs at {shelter.name} ({requests.length})
        </h2>

        {requestsQuery.error && (
          <ErrorAlert error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
        )}

        {requestsQuery.isLoading ? (
          <SkeletonList count={2} />
        ) : requests.length === 0 ? (
          <EmptyState
            illustration={<ShelterHouseIllustration className="w-14 h-14" />}
            title="No requests posted for this shelter yet"
            description="Authorized coordinators can post winter blanket and clothing needs above."
          />
        ) : (
          <div className="grid gap-3.5">
            {requests.map((req) => (
              <EditableRequestCard key={req.requestId} req={req} canManage={canManage} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

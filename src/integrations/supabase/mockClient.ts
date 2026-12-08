import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from './types';
import { mockUsers } from '@/lib/mockData';

type Row = Record<string, unknown>;

const uuid = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });

const daysAgo = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
};

const daysFromNow = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const TYPE_IDS = {
  pto: '10000000-0000-4000-8000-000000000001',
  equipment: '10000000-0000-4000-8000-000000000002',
  remote: '10000000-0000-4000-8000-000000000003',
  training: '10000000-0000-4000-8000-000000000004',
};

const REQ_IDS = {
  r1: '20000000-0000-4000-8000-000000000001',
  r2: '20000000-0000-4000-8000-000000000002',
  r3: '20000000-0000-4000-8000-000000000003',
  r4: '20000000-0000-4000-8000-000000000004',
  r5: '20000000-0000-4000-8000-000000000005',
  r6: '20000000-0000-4000-8000-000000000006',
  r7: '20000000-0000-4000-8000-000000000007',
  r8: '20000000-0000-4000-8000-000000000008',
  r9: '20000000-0000-4000-8000-000000000009',
  r10: '20000000-0000-4000-8000-000000000010',
  r11: '20000000-0000-4000-8000-000000000011',
};

const EXTRA_PROFILES = {
  maya: {
    id: '00000000-0000-0000-0001-000000000004',
    user_id: '00000000-0000-0000-0000-000000000004',
    email: 'maya.lin@company.com',
    first_name: 'Maya',
    last_name: 'Lin',
    manager_id: mockUsers.manager.profile.id,
    status: 'active',
    custom_fields: { department: 'Product Design' },
    created_at: daysAgo(45),
    updated_at: daysAgo(45),
  },
  marcus: {
    id: '00000000-0000-0000-0001-000000000005',
    user_id: '00000000-0000-0000-0000-000000000005',
    email: 'marcus.vance@company.com',
    first_name: 'Marcus',
    last_name: 'Vance',
    manager_id: mockUsers.manager.profile.id,
    status: 'active',
    custom_fields: { department: 'Platform Ops' },
    created_at: daysAgo(40),
    updated_at: daysAgo(40),
  },
  elena: {
    id: '00000000-0000-0000-0001-000000000006',
    user_id: '00000000-0000-0000-0000-000000000006',
    email: 'elena.rostova@company.com',
    first_name: 'Elena',
    last_name: 'Rostova',
    manager_id: mockUsers.admin.profile.id,
    status: 'active',
    custom_fields: { department: 'Security' },
    created_at: daysAgo(35),
    updated_at: daysAgo(35),
  },
};

function createSeedTables(): Map<string, Row[]> {
  const tables = new Map<string, Row[]>();

  tables.set('profiles', [
    { ...mockUsers.admin.profile },
    { ...mockUsers.manager.profile },
    { ...mockUsers.employee.profile },
    { ...EXTRA_PROFILES.maya },
    { ...EXTRA_PROFILES.marcus },
    { ...EXTRA_PROFILES.elena },
  ]);

  tables.set('user_roles', [
    { id: uuid(), user_id: mockUsers.admin.id, role: 'admin', created_at: daysAgo(30) },
    { id: uuid(), user_id: mockUsers.admin.id, role: 'manager', created_at: daysAgo(30) },
    { id: uuid(), user_id: mockUsers.admin.id, role: 'employee', created_at: daysAgo(30) },
    { id: uuid(), user_id: mockUsers.manager.id, role: 'manager', created_at: daysAgo(30) },
    { id: uuid(), user_id: mockUsers.employee.id, role: 'employee', created_at: daysAgo(30) },
    { id: uuid(), user_id: EXTRA_PROFILES.maya.user_id, role: 'employee', created_at: daysAgo(30) },
    { id: uuid(), user_id: EXTRA_PROFILES.marcus.user_id, role: 'employee', created_at: daysAgo(30) },
    { id: uuid(), user_id: EXTRA_PROFILES.elena.user_id, role: 'manager', created_at: daysAgo(30) },
  ]);

  tables.set('request_types', [
    {
      id: TYPE_IDS.pto,
      name: 'Paid Time Off',
      description: 'Request vacation days or personal time off',
      category: 'HR',
      requires_dates: true,
      is_active: true,
      form_schema: [
        {
          name: 'coverage_contact',
          label: 'Backup Contact',
          type: 'text',
          required: false,
          placeholder: 'Who is covering while you are away?',
        },
      ],
      created_at: daysAgo(60),
      updated_at: daysAgo(60),
    },
    {
      id: TYPE_IDS.equipment,
      name: 'Equipment Request',
      description: 'Request new equipment or hardware',
      category: 'IT',
      requires_dates: false,
      is_active: true,
      form_schema: [
        {
          name: 'urgency',
          label: 'Urgency',
          type: 'select',
          required: true,
          options: ['Low', 'Normal', 'High'],
        },
      ],
      created_at: daysAgo(60),
      updated_at: daysAgo(60),
    },
    {
      id: TYPE_IDS.remote,
      name: 'Remote Work',
      description: 'Request to work remotely',
      category: 'HR',
      requires_dates: true,
      is_active: true,
      form_schema: [],
      created_at: daysAgo(60),
      updated_at: daysAgo(60),
    },
    {
      id: TYPE_IDS.training,
      name: 'Training Request',
      description: 'Request professional development or training',
      category: 'HR',
      requires_dates: false,
      is_active: true,
      form_schema: [
        {
          name: 'provider',
          label: 'Training Provider',
          type: 'text',
          required: false,
          placeholder: 'Course or conference provider',
        },
      ],
      created_at: daysAgo(60),
      updated_at: daysAgo(60),
    },
  ]);

  tables.set('requests', [
    {
      id: REQ_IDS.r1,
      request_type_id: TYPE_IDS.pto,
      submitter_id: mockUsers.employee.profile.id,
      status: 'submitted',
      description: 'Annual family trip to Colorado with sprint handoff covered.',
      start_date: daysFromNow(14),
      end_date: daysFromNow(21),
      form_data: { title: 'Annual Colorado Vacation', coverage_contact: 'James Wilson' },
      current_step: 1,
      created_at: daysAgo(1),
      updated_at: daysAgo(1),
    },
    {
      id: REQ_IDS.r2,
      request_type_id: TYPE_IDS.equipment,
      submitter_id: mockUsers.manager.profile.id,
      status: 'in_review',
      description: '27-inch 4K calibrated monitor for architecture reviews and UI audits.',
      start_date: null,
      end_date: null,
      form_data: { title: 'Studio 4K Reference Display', urgency: 'Normal' },
      current_step: 1,
      created_at: daysAgo(2),
      updated_at: daysAgo(1),
    },
    {
      id: REQ_IDS.r7,
      request_type_id: TYPE_IDS.remote,
      submitter_id: EXTRA_PROFILES.maya.id,
      status: 'submitted',
      description: 'Working remotely from Vancouver while presenting at Design Systems Week.',
      start_date: daysFromNow(7),
      end_date: daysFromNow(11),
      form_data: { title: 'Remote Work — Design Week' },
      current_step: 1,
      created_at: daysAgo(2),
      updated_at: daysAgo(2),
    },
    {
      id: REQ_IDS.r8,
      request_type_id: TYPE_IDS.equipment,
      submitter_id: EXTRA_PROFILES.marcus.id,
      status: 'in_review',
      description: 'Replacement MacBook Pro M4 Max workstation for build runner testing.',
      start_date: null,
      end_date: null,
      form_data: { title: 'Engineering Workstation Upgrade', urgency: 'High' },
      current_step: 1,
      created_at: daysAgo(3),
      updated_at: daysAgo(2),
    },
    {
      id: REQ_IDS.r9,
      request_type_id: TYPE_IDS.training,
      submitter_id: EXTRA_PROFILES.elena.id,
      status: 'in_review',
      description: 'Annual Zero-Trust Infrastructure Summit workshop and certification exam.',
      start_date: daysFromNow(22),
      end_date: daysFromNow(24),
      form_data: { title: 'Zero-Trust Security Summit', provider: 'CloudSec Forum' },
      current_step: 1,
      created_at: daysAgo(4),
      updated_at: daysAgo(2),
    },
    {
      id: REQ_IDS.r10,
      request_type_id: TYPE_IDS.pto,
      submitter_id: EXTRA_PROFILES.maya.id,
      status: 'submitted',
      description: 'Long weekend personal leave with design critique notes shared ahead.',
      start_date: daysFromNow(10),
      end_date: daysFromNow(12),
      form_data: { title: 'Personal Time Off', coverage_contact: 'Sarah Chen' },
      current_step: 1,
      created_at: daysAgo(4),
      updated_at: daysAgo(4),
    },
    {
      id: REQ_IDS.r5,
      request_type_id: TYPE_IDS.equipment,
      submitter_id: mockUsers.admin.profile.id,
      status: 'change_requested',
      description: 'Ergonomic standing desk converter; waiting on vendor quote and SKU.',
      start_date: null,
      end_date: null,
      form_data: { title: 'Standing Desk Converter', urgency: 'Low' },
      current_step: 1,
      created_at: daysAgo(6),
      updated_at: daysAgo(2),
    },
    {
      id: REQ_IDS.r11,
      request_type_id: TYPE_IDS.training,
      submitter_id: EXTRA_PROFILES.marcus.id,
      status: 'change_requested',
      description: 'Kubernetes observability training; needs invoice breakdown for finance.',
      start_date: null,
      end_date: null,
      form_data: { title: 'Observability Certification', provider: 'CNCF Academy' },
      current_step: 1,
      created_at: daysAgo(7),
      updated_at: daysAgo(3),
    },
    {
      id: REQ_IDS.r3,
      request_type_id: TYPE_IDS.remote,
      submitter_id: mockUsers.admin.profile.id,
      status: 'approved',
      description: 'Work remotely during regional summit',
      start_date: daysFromNow(5),
      end_date: daysFromNow(8),
      form_data: { title: 'Regional Summit Remote Work' },
      current_step: 1,
      created_at: daysAgo(5),
      updated_at: daysAgo(4),
    },
    {
      id: REQ_IDS.r4,
      request_type_id: TYPE_IDS.training,
      submitter_id: mockUsers.admin.profile.id,
      status: 'draft',
      description: 'Executive security governance workshop',
      start_date: null,
      end_date: null,
      form_data: { provider: 'SANS Institute' },
      current_step: 1,
      created_at: daysAgo(3),
      updated_at: daysAgo(3),
    },
    {
      id: REQ_IDS.r6,
      request_type_id: TYPE_IDS.pto,
      submitter_id: mockUsers.employee.profile.id,
      status: 'rejected',
      description: 'Extended holiday leave during launch week',
      start_date: daysAgo(20).split('T')[0],
      end_date: daysAgo(15).split('T')[0],
      form_data: { title: 'Launch Week Leave Request' },
      current_step: 1,
      created_at: daysAgo(25),
      updated_at: daysAgo(24),
    },
  ]);

  tables.set('request_approvals', []);

  tables.set('request_activity_log', [
    {
      id: uuid(),
      request_id: REQ_IDS.r1,
      actor_id: mockUsers.employee.profile.id,
      action: 'submitted',
      details: { to: 'submitted' },
      created_at: daysAgo(1),
    },
    {
      id: uuid(),
      request_id: REQ_IDS.r5,
      actor_id: mockUsers.manager.profile.id,
      action: 'change_requested',
      details: { comment: 'Please include SKU and vendor quote.' },
      created_at: daysAgo(2),
    },
    {
      id: uuid(),
      request_id: REQ_IDS.r11,
      actor_id: mockUsers.admin.profile.id,
      action: 'change_requested',
      details: { comment: 'Please attach the itemized course invoice for cost center coding.' },
      created_at: daysAgo(3),
    },
  ]);

  tables.set('workspace_requests', []);
  tables.set('workspace_permission_rules', []);
  tables.set('workspace_request_events', []);
  tables.set('workspace_settings', []);

  return tables;
}

type QueryResult<T = unknown> = { data: T; error: { message: string } | null };
type AuthListener = (event: string, session: Session | null) => void;

export function createMockSupabaseClient(): SupabaseClient<Database> {
  const tables = createSeedTables();
  const authListeners = new Set<AuthListener>();

  const makeSession = (userId: string, email: string): Session => {
    const user: User = {
      id: userId,
      app_metadata: {},
      user_metadata: {},
      aud: 'authenticated',
      created_at: daysAgo(30),
      email,
    };
    return {
      access_token: 'mock-access-token',
      refresh_token: 'mock-refresh-token',
      expires_in: 3600,
      token_type: 'bearer',
      user,
    };
  };

  let currentSession: Session | null = makeSession(mockUsers.admin.id, mockUsers.admin.email);

  const notifyAuth = (event: string, session: Session | null) => {
    authListeners.forEach((cb) => {
      try {
        cb(event, session);
      } catch {
        // Ignore listener errors
      }
    });
  };

  const enrichRow = (table: string, row: Row): Row => {
    const profiles = tables.get('profiles') ?? [];
    const requestTypes = tables.get('request_types') ?? [];

    if (table === 'requests') {
      const rt = requestTypes.find((t) => t.id === row.request_type_id);
      const sub = profiles.find((p) => p.id === row.submitter_id);
      return {
        ...row,
        request_type: rt ? { id: rt.id, name: rt.name, category: rt.category } : null,
        submitter: sub
          ? { id: sub.id, first_name: sub.first_name, last_name: sub.last_name, email: sub.email }
          : null,
      };
    }

    if (table === 'request_activity_log') {
      const actor = profiles.find((p) => p.id === row.actor_id);
      return {
        ...row,
        actor: actor
          ? { first_name: actor.first_name, last_name: actor.last_name, email: actor.email }
          : null,
      };
    }

    return { ...row };
  };

  class MockQueryBuilder implements PromiseLike<QueryResult> {
    private table: string;
    private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
    private payload: Row | Row[] | null = null;
    private filters: Array<(row: Row) => boolean> = [];
    private orderBy: { col: string; ascending: boolean } | null = null;
    private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';
    private shouldReturnData = false;

    constructor(table: string) {
      this.table = table;
    }

    select(_columns?: string) {
      if (this.op === 'select') {
        this.shouldReturnData = true;
      } else {
        this.shouldReturnData = true;
      }
      return this;
    }

    insert(values: Row | Row[]) {
      this.op = 'insert';
      this.payload = values;
      return this;
    }

    update(values: Row) {
      this.op = 'update';
      this.payload = values;
      return this;
    }

    upsert(values: Row | Row[]) {
      this.op = 'upsert';
      this.payload = values;
      return this;
    }

    delete() {
      this.op = 'delete';
      return this;
    }

    eq(col: string, val: unknown) {
      this.filters.push((row) => row[col] === val);
      return this;
    }

    in(col: string, vals: unknown[]) {
      this.filters.push((row) => vals.includes(row[col]));
      return this;
    }

    order(col: string, opts?: { ascending?: boolean }) {
      this.orderBy = { col, ascending: opts?.ascending ?? true };
      return this;
    }

    single() {
      this.singleMode = 'single';
      return this;
    }

    maybeSingle() {
      this.singleMode = 'maybeSingle';
      return this;
    }

    private execute(): QueryResult {
      const list = tables.get(this.table) ?? [];
      if (!tables.has(this.table)) tables.set(this.table, list);
      const now = new Date().toISOString();

      if (this.op === 'insert') {
        const items = Array.isArray(this.payload) ? this.payload : [this.payload ?? {}];
        const inserted = items.map((item) => {
          const row: Row = {
            id: (item.id as string) || uuid(),
            created_at: (item.created_at as string) || now,
            updated_at: (item.updated_at as string) || now,
            ...item,
          };
          list.push(row);

          if (this.table === 'requests') {
            const logs = tables.get('request_activity_log') ?? [];
            logs.push({
              id: uuid(),
              request_id: row.id,
              actor_id: row.submitter_id ?? null,
              action: row.status === 'draft' ? 'created' : 'submitted',
              details: { to: row.status },
              created_at: now,
            });
          } else if (this.table === 'request_approvals') {
            const logs = tables.get('request_activity_log') ?? [];
            logs.push({
              id: uuid(),
              request_id: row.request_id,
              actor_id: row.approver_id ?? null,
              action: row.action,
              details: { comment: row.comment, step: row.step_order },
              created_at: now,
            });
          }

          return enrichRow(this.table, row);
        });

        if (this.singleMode === 'single' || this.singleMode === 'maybeSingle') {
          return { data: inserted[0] ?? null, error: null };
        }
        return { data: this.shouldReturnData ? inserted : null, error: null };
      }

      if (this.op === 'update') {
        const patch = (this.payload as Row) ?? {};
        const updated: Row[] = [];
        for (let i = 0; i < list.length; i++) {
          if (this.filters.every((fn) => fn(list[i]))) {
            list[i] = { ...list[i], ...patch, updated_at: now };
            updated.push(enrichRow(this.table, list[i]));
          }
        }
        if (this.singleMode === 'single') {
          return updated[0]
            ? { data: updated[0], error: null }
            : { data: null, error: { message: 'Row not found' } };
        }
        if (this.singleMode === 'maybeSingle') {
          return { data: updated[0] ?? null, error: null };
        }
        return { data: this.shouldReturnData ? updated : null, error: null };
      }

      if (this.op === 'upsert') {
        const items = Array.isArray(this.payload) ? this.payload : [this.payload ?? {}];
        const results: Row[] = [];
        for (const item of items) {
          const matchIdx = list.findIndex(
            (r) => (item.id && r.id === item.id) || (item.key && r.key === item.key),
          );
          if (matchIdx >= 0) {
            list[matchIdx] = { ...list[matchIdx], ...item, updated_at: now };
            results.push(enrichRow(this.table, list[matchIdx]));
          } else {
            const row = { id: (item.id as string) || uuid(), created_at: now, updated_at: now, ...item };
            list.push(row);
            results.push(enrichRow(this.table, row));
          }
        }
        return { data: this.singleMode === 'none' ? results : results[0] ?? null, error: null };
      }

      if (this.op === 'delete') {
        const remaining = list.filter((row) => !this.filters.every((fn) => fn(row)));
        tables.set(this.table, remaining);
        return { data: null, error: null };
      }

      // SELECT
      let rows = list.filter((row) => this.filters.every((fn) => fn(row))).map((r) => enrichRow(this.table, r));

      if (this.orderBy) {
        const { col, ascending } = this.orderBy;
        rows = [...rows].sort((a, b) => {
          const av = String(a[col] ?? '');
          const bv = String(b[col] ?? '');
          return ascending ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }

      if (this.singleMode === 'single') {
        return rows[0]
          ? { data: rows[0], error: null }
          : { data: null, error: { message: 'Row not found' } };
      }
      if (this.singleMode === 'maybeSingle') {
        return { data: rows[0] ?? null, error: null };
      }
      return { data: rows, error: null };
    }

    then<TResult1 = QueryResult, TResult2 = never>(
      onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): Promise<TResult1 | TResult2> {
      return Promise.resolve(this.execute()).then(onfulfilled, onrejected);
    }
  }

  const client = {
    from: (table: string) => new MockQueryBuilder(table),
    auth: {
      onAuthStateChange: (callback: AuthListener) => {
        authListeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(callback);
              },
            },
          },
        };
      },
      getUser: async () => ({
        data: { user: currentSession?.user ?? null },
        error: null,
      }),
      getSession: async () => ({
        data: { session: currentSession },
        error: null,
      }),
      signInWithPassword: async ({ email }: { email: string; password: string }) => {
        const profiles = tables.get('profiles') ?? [];
        let profile = profiles.find((p) => String(p.email).toLowerCase() === email.toLowerCase());
        if (!profile) {
          // Allow signing in with any email in local mock mode, defaulting to admin demo profile if unknown
          profile = profiles[0];
        }
        const userId = String(profile?.user_id ?? mockUsers.admin.id);
        const userEmail = String(profile?.email ?? email);
        currentSession = makeSession(userId, userEmail);
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { user: currentSession.user, session: currentSession }, error: null };
      },
      signUp: async ({
        email,
        options,
      }: {
        email: string;
        password: string;
        options?: { data?: { first_name?: string; last_name?: string } };
      }) => {
        const userId = uuid();
        const profileId = uuid();
        const now = new Date().toISOString();
        const profiles = tables.get('profiles') ?? [];
        profiles.push({
          id: profileId,
          user_id: userId,
          email,
          first_name: options?.data?.first_name || 'Demo',
          last_name: options?.data?.last_name || 'User',
          manager_id: mockUsers.manager.profile.id,
          status: 'active',
          custom_fields: {},
          created_at: now,
          updated_at: now,
        });
        const roles = tables.get('user_roles') ?? [];
        roles.push({ id: uuid(), user_id: userId, role: 'employee', created_at: now });
        currentSession = makeSession(userId, email);
        notifyAuth('SIGNED_IN', currentSession);
        return { data: { user: currentSession.user, session: currentSession }, error: null };
      },
      signOut: async () => {
        currentSession = null;
        notifyAuth('SIGNED_OUT', null);
        return { error: null };
      },
    },
  };

  return client as unknown as SupabaseClient<Database>;
}

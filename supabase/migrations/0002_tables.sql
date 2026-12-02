-- 0002_tables.sql
-- All tables. Every business table carries business_id. Child rows point at
-- their parent with a composite key (business_id, id) so a row can never
-- reference a parent that belongs to another business.

-- ---------------------------------------------------------------- people
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text,
  dial_code   text,
  phone       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.businesses (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(btrim(name)) between 1 and 120),
  owner_id         uuid not null references auth.users (id) on delete restrict,
  email            text,
  phone            text,
  address          text,
  logo_path        text,
  business_type    text,
  operating_hours  jsonb,
  setup            text not null default 'solo' check (setup in ('solo', 'staff', 'multi')),
  focus            text[] not null default '{}',
  currency         text not null default 'NGN' check (currency = 'NGN'),
  timezone         text not null default 'Africa/Lagos',
  show_all_tools   boolean not null default false,
  referred_by_code text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists businesses_owner_idx on public.businesses (owner_id);

create table if not exists public.stores (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 120),
  code        text not null check (code ~ '^[A-Z0-9]{1,8}$'),
  address     text,
  phone       text,
  archived    boolean not null default false,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, code)
);

create table if not exists public.custom_roles (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 60),
  description text,
  allowed     text[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (business_id, id)
);
create unique index if not exists custom_roles_name_uq on public.custom_roles (business_id, lower(name));

-- What each built-in role may open. The owner row is fixed at {*}.
create table if not exists public.role_permissions (
  business_id uuid not null references public.businesses (id) on delete cascade,
  role        text not null check (role in ('owner', 'manager', 'cashier', 'staff')),
  allowed     text[] not null default '{}',
  updated_at  timestamptz not null default now(),
  primary key (business_id, role)
);

-- Membership: links an auth user to a business with a role. user_id stays
-- null until the invited person signs up and accepts (accept_staff_invites).
create table if not exists public.staff_members (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses (id) on delete cascade,
  store_id            uuid not null,
  user_id             uuid references auth.users (id) on delete set null,
  staff_code          text not null,
  full_name           text not null check (length(btrim(full_name)) between 1 and 120),
  email               text not null check (email = lower(btrim(email)) and length(email) between 3 and 254),
  phone               text,
  role                text not null default 'staff' check (role in ('owner', 'manager', 'cashier', 'staff')),
  custom_role_id      uuid,
  account_status      text not null default 'invite_pending'
                        check (account_status in ('active', 'invite_pending', 'contract_pending', 'deactivated')),
  monthly_salary      numeric(14,2) not null default 0 check (monthly_salary >= 0),
  commission_rate     numeric(5,2)  not null default 0 check (commission_rate between 0 and 100),
  transport_allowance numeric(14,2) not null default 0 check (transport_allowance >= 0),
  start_date          date,
  permissions         text[],
  all_stores          boolean not null default false,
  profile             jsonb not null default '{}',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, staff_code),
  unique (business_id, email),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete restrict,
  foreign key (business_id, custom_role_id) references public.custom_roles (business_id, id)
    on delete set null (custom_role_id),
  check (role <> 'owner' or (account_status = 'active' and custom_role_id is null and permissions is null))
);
create unique index if not exists staff_one_owner_uq on public.staff_members (business_id) where role = 'owner';
create unique index if not exists staff_user_uq on public.staff_members (business_id, user_id) where user_id is not null;
create index if not exists staff_user_idx on public.staff_members (user_id) where user_id is not null;

-- Extra stores a staff member may work in, on top of their home store.
create table if not exists public.staff_store_access (
  staff_id    uuid not null,
  store_id    uuid not null,
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (staff_id, store_id),
  foreign key (business_id, staff_id) references public.staff_members (business_id, id) on delete cascade,
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade
);

create table if not exists public.customers (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  code        text not null,
  name        text not null check (length(btrim(name)) between 1 and 160),
  phone       text,
  email       text,
  address     text,
  tag         text,
  notes       text,
  is_walk_in  boolean not null default false,
  archived    boolean not null default false,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, code),
  check (not (is_walk_in and archived))
);
create unique index if not exists customers_one_walk_in_uq on public.customers (business_id) where is_walk_in;

create table if not exists public.partners (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  name         text not null check (length(btrim(name)) between 1 and 160),
  kind         text not null check (kind in ('supplier', 'vendor')),
  contact_name text,
  phone        text,
  email        text,
  address      text,
  notes        text,
  archived     boolean not null default false,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (business_id, id)
);
create index if not exists partners_business_idx on public.partners (business_id, archived);

-- ------------------------------------------------------------- catalogue
create table if not exists public.product_categories (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 80),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (business_id, id)
);
create unique index if not exists product_categories_name_uq on public.product_categories (business_id, lower(name));

create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  store_id      uuid not null,
  name          text not null check (length(btrim(name)) between 1 and 200),
  type          text not null default 'product' check (type in ('product', 'service')),
  sku           text,
  -- The app reads and writes the category by name; a trigger keeps
  -- product_categories and category_id in step.
  category      text,
  category_id   uuid,
  description   text,
  image_path    text,
  cost_price    numeric(14,2) not null default 0 check (cost_price >= 0),
  selling_price numeric(14,2) not null default 0 check (selling_price >= 0),
  quantity      integer not null default 0 check (quantity >= 0),
  reorder_level integer not null default 0 check (reorder_level >= 0),
  status        text not null default 'active' check (status in ('active', 'draft', 'archived')),
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete restrict,
  foreign key (business_id, category_id) references public.product_categories (business_id, id)
    on delete set null (category_id),
  check (type = 'product' or quantity = 0)
);
create index if not exists products_store_idx on public.products (business_id, store_id, status);
create index if not exists products_name_idx on public.products (business_id, store_id, lower(name));

create table if not exists public.product_variants (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  product_id    uuid not null,
  name          text not null check (length(btrim(name)) between 1 and 120),
  options       jsonb not null default '{}',
  sku           text,
  stock         integer not null default 0 check (stock >= 0),
  cost_price    numeric(14,2) check (cost_price >= 0),
  selling_price numeric(14,2) check (selling_price >= 0),
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, id),
  unique (product_id, name),
  foreign key (business_id, product_id) references public.products (business_id, id) on delete cascade
);
create index if not exists product_variants_product_idx on public.product_variants (product_id);

-- Audit trail of every stock change. Written by trigger only.
create table if not exists public.stock_movements (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references public.businesses (id) on delete cascade,
  store_id        uuid not null,
  product_id      uuid not null,
  variant_id      uuid,
  movement_type   text not null check (movement_type in
                    ('opening', 'sale', 'void', 'return', 'adjustment', 'purchase',
                     'transfer_out', 'transfer_in', 'manual_edit', 'sample')),
  quantity_change integer not null,
  quantity_after  integer not null check (quantity_after >= 0),
  reason          text,
  reference_type  text,
  reference_id    uuid,
  created_by      uuid,
  created_at      timestamptz not null default now(),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade,
  foreign key (business_id, product_id) references public.products (business_id, id) on delete cascade
);
create index if not exists stock_movements_product_idx on public.stock_movements (product_id, created_at desc);
create index if not exists stock_movements_store_idx on public.stock_movements (business_id, store_id, created_at desc);
create index if not exists stock_movements_ref_idx on public.stock_movements (reference_id) where reference_id is not null;

-- ----------------------------------------------------------------- sales
create table if not exists public.promotions (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 120),
  code        text,
  type        text not null check (type in ('percent', 'amount')),
  value       numeric(14,2) not null check (value >= 0),
  starts_at   timestamptz,
  ends_at     timestamptz,
  active      boolean not null default true,
  archived    boolean not null default false,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (business_id, id),
  check (type <> 'percent' or value <= 100),
  check (starts_at is null or ends_at is null or ends_at >= starts_at)
);
create index if not exists promotions_business_idx on public.promotions (business_id, archived);

create table if not exists public.tax_rates (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  store_id    uuid not null,
  name        text not null check (length(btrim(name)) between 1 and 80),
  rate        numeric(6,3) not null check (rate >= 0 and rate <= 100),
  inclusive   boolean not null default false,
  active      boolean not null default true,
  archived    boolean not null default false,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade
);
create index if not exists tax_rates_store_idx on public.tax_rates (business_id, store_id);

create table if not exists public.sales (
  id                 uuid primary key default gen_random_uuid(),
  business_id        uuid not null references public.businesses (id) on delete cascade,
  store_id           uuid not null,
  receipt_seq        bigint not null,
  receipt_no         text not null,
  customer_id        uuid not null,
  customer_name      text not null,
  subtotal           numeric(14,2) not null check (subtotal >= 0),
  discount_type      text check (discount_type in ('amount', 'percent')),
  discount_value     numeric(14,2) check (discount_value >= 0),
  discount_amount    numeric(14,2) not null default 0 check (discount_amount >= 0),
  promotion_id       uuid,
  promotion_amount   numeric(14,2) not null default 0 check (promotion_amount >= 0),
  tax_amount         numeric(14,2) not null default 0 check (tax_amount >= 0),
  total              numeric(14,2) not null check (total >= 0),
  cost_total         numeric(14,2) not null default 0 check (cost_total >= 0),
  amount_paid        numeric(14,2) not null default 0 check (amount_paid >= 0),
  balance            numeric(14,2) not null default 0 check (balance >= 0),
  payment_status     text not null check (payment_status in ('paid', 'partial', 'unpaid')),
  status             text not null default 'completed' check (status in ('completed', 'voided', 'returned')),
  billed_by_id       uuid references auth.users (id) on delete set null,
  billed_by_staff_id uuid,
  billed_by_name     text not null,
  note               text,
  -- Optional idempotency key from the client: a retried request returns the first sale.
  client_ref         uuid,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, receipt_seq),
  unique (business_id, receipt_no),
  unique (business_id, client_ref),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete restrict,
  foreign key (business_id, customer_id) references public.customers (business_id, id) on delete restrict,
  foreign key (business_id, promotion_id) references public.promotions (business_id, id)
    on delete set null (promotion_id),
  foreign key (business_id, billed_by_staff_id) references public.staff_members (business_id, id)
    on delete set null (billed_by_staff_id),
  check (discount_amount <= subtotal),
  check (amount_paid <= total),
  check (balance = total - amount_paid)
);
create index if not exists sales_store_created_idx on public.sales (business_id, store_id, created_at desc);
create index if not exists sales_customer_idx on public.sales (customer_id, created_at desc);
create index if not exists sales_billed_by_idx on public.sales (business_id, billed_by_id, created_at desc);
create index if not exists sales_owing_idx on public.sales (business_id, customer_id) where balance > 0 and status = 'completed';

create table if not exists public.sale_items (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  sale_id      uuid not null,
  product_id   uuid not null,
  variant_id   uuid,
  name         text not null,
  variant_name text,
  type         text not null check (type in ('product', 'service')),
  quantity     integer not null check (quantity > 0),
  unit_price   numeric(14,2) not null check (unit_price >= 0),
  unit_cost    numeric(14,2) not null check (unit_cost >= 0),
  line_total   numeric(14,2) not null check (line_total >= 0),
  position     integer not null default 0,
  foreign key (business_id, sale_id) references public.sales (business_id, id) on delete cascade,
  -- A product that appears on a sale cannot be deleted; archive it instead.
  foreign key (business_id, product_id) references public.products (business_id, id) on delete restrict,
  foreign key (business_id, variant_id) references public.product_variants (business_id, id)
    on delete set null (variant_id)
);
create index if not exists sale_items_sale_idx on public.sale_items (sale_id);
create index if not exists sale_items_product_idx on public.sale_items (product_id);

create table if not exists public.sale_tax_lines (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  sale_id     uuid not null,
  tax_rate_id uuid,
  name        text not null,
  rate        numeric(6,3) not null,
  inclusive   boolean not null default false,
  amount      numeric(14,2) not null check (amount >= 0),
  foreign key (business_id, sale_id) references public.sales (business_id, id) on delete cascade,
  foreign key (business_id, tax_rate_id) references public.tax_rates (business_id, id)
    on delete set null (tax_rate_id)
);
create index if not exists sale_tax_lines_sale_idx on public.sale_tax_lines (sale_id);

create table if not exists public.sale_payments (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  sale_id     uuid not null,
  store_id    uuid not null,
  method      text not null check (method in ('cash', 'transfer', 'card', 'pos')),
  amount      numeric(14,2) not null check (amount > 0),
  reference   text,
  paid_at     timestamptz not null default now(),
  received_by uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  foreign key (business_id, sale_id) references public.sales (business_id, id) on delete cascade,
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete restrict
);
create index if not exists sale_payments_sale_idx on public.sale_payments (sale_id);
create index if not exists sale_payments_store_paid_idx on public.sale_payments (business_id, store_id, paid_at);

-- One row per voided or returned sale.
create table if not exists public.sale_returns (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  store_id      uuid not null,
  sale_id       uuid not null,
  kind          text not null check (kind in ('void', 'return')),
  reason        text,
  refund_amount numeric(14,2) not null default 0 check (refund_amount >= 0),
  restocked     boolean not null default true,
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (sale_id),
  foreign key (business_id, sale_id) references public.sales (business_id, id) on delete cascade,
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete restrict
);

create table if not exists public.sale_drafts (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  store_id    uuid not null,
  created_by  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 120),
  lines       jsonb not null default '[]' check (jsonb_typeof(lines) = 'array'),
  discount    jsonb,
  total       numeric(14,2) not null default 0 check (total >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade
);
create index if not exists sale_drafts_owner_idx on public.sale_drafts (business_id, store_id, created_by);

create table if not exists public.register_shifts (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses (id) on delete cascade,
  store_id       uuid not null,
  opened_by      uuid references auth.users (id) on delete set null,
  opened_by_name text not null,
  opened_at      timestamptz not null default now(),
  opening_cash   numeric(14,2) not null check (opening_cash >= 0),
  closed_by      uuid references auth.users (id) on delete set null,
  closed_by_name text,
  closed_at      timestamptz,
  closing_cash   numeric(14,2) check (closing_cash >= 0),
  expected_cash  numeric(14,2),
  variance       numeric(14,2),
  note           text,
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade
);
create unique index if not exists register_shifts_one_open_uq on public.register_shifts (store_id) where closed_at is null;
create index if not exists register_shifts_store_idx on public.register_shifts (business_id, store_id, opened_at desc);

-- --------------------------------------------------------------- finance
create table if not exists public.expense_categories (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 80),
  built_in    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (business_id, id)
);
create unique index if not exists expense_categories_name_uq on public.expense_categories (business_id, lower(name));

create table if not exists public.expenses (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses (id) on delete cascade,
  store_id       uuid not null,
  description    text not null check (length(btrim(description)) between 1 and 300),
  category_id    uuid not null,
  amount         numeric(14,2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash', 'transfer', 'card', 'pos', 'credit')),
  expense_date   date not null default current_date,
  receipt_name   text,
  receipt_path   text,
  note           text,
  created_by_id  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete restrict,
  -- A category that still has expenses cannot be deleted.
  foreign key (business_id, category_id) references public.expense_categories (business_id, id) on delete restrict
);
create index if not exists expenses_store_date_idx on public.expenses (business_id, store_id, expense_date desc);
create index if not exists expenses_category_idx on public.expenses (category_id);

create table if not exists public.payslips (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses (id) on delete cascade,
  staff_id            uuid not null,
  period_start        date not null,
  period_end          date not null,
  base_salary         numeric(14,2) not null default 0 check (base_salary >= 0),
  commission          numeric(14,2) not null default 0 check (commission >= 0),
  transport_allowance numeric(14,2) not null default 0 check (transport_allowance >= 0),
  deductions          numeric(14,2) not null default 0 check (deductions >= 0),
  net_pay             numeric(14,2) generated always as
                        (base_salary + commission + transport_allowance - deductions) stored,
  status              text not null default 'pending' check (status in ('pending', 'paid')),
  paid_at             timestamptz,
  paid_by             uuid references auth.users (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (staff_id, period_start, period_end),
  -- Staff with pay history cannot be deleted; deactivate them instead.
  foreign key (business_id, staff_id) references public.staff_members (business_id, id) on delete restrict,
  check (period_end >= period_start),
  check ((status = 'paid') = (paid_at is not null))
);
create index if not exists payslips_business_idx on public.payslips (business_id, period_end desc);

create table if not exists public.attendance_records (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses (id) on delete cascade,
  store_id     uuid not null,
  staff_id     uuid not null,
  work_date    date not null,
  clock_in     timestamptz,
  clock_out    timestamptz,
  status       text not null default 'present' check (status in ('present', 'late', 'absent')),
  hours_worked numeric(6,2) not null default 0 check (hours_worked >= 0),
  note         text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (staff_id, work_date),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade,
  foreign key (business_id, staff_id) references public.staff_members (business_id, id) on delete cascade,
  check (clock_out is null or (clock_in is not null and clock_out >= clock_in))
);
create index if not exists attendance_store_date_idx on public.attendance_records (business_id, store_id, work_date desc);

-- -------------------------------------------------------------- settings
create table if not exists public.business_settings (
  business_id           uuid primary key references public.businesses (id) on delete cascade,
  staff_profile_fields  jsonb not null default '[]',
  shop                  jsonb not null default '{"listed": false, "headline": "", "description": "", "category": ""}',
  sample_data_loaded_at timestamptz,
  updated_at            timestamptz not null default now()
);

create table if not exists public.store_settings (
  store_id                    uuid primary key,
  business_id                 uuid not null references public.businesses (id) on delete cascade,
  receipt_header              text,
  receipt_footer              text not null default 'Thank you for your purchase.',
  show_logo_on_receipt        boolean not null default true,
  show_tax_on_receipt         boolean not null default true,
  low_stock_alerts            boolean not null default true,
  default_reorder_level       integer not null default 5 check (default_reorder_level >= 0),
  loyalty_enabled             boolean not null default false,
  loyalty_points_per_thousand numeric(8,2) not null default 0 check (loyalty_points_per_thousand >= 0),
  attendance_enabled          boolean not null default false,
  opening_time                time not null default '08:00',
  closing_time                time,
  late_after_minutes          integer not null default 15 check (late_after_minutes between 0 and 720),
  require_location            boolean not null default false,
  work_days                   smallint[] not null default '{1,2,3,4,5,6}',
  pay_day                     smallint not null default 28 check (pay_day between 1 and 28),
  commission_enabled          boolean not null default true,
  late_penalty                numeric(14,2) not null default 0 check (late_penalty >= 0),
  credit_reminders            jsonb not null default '{"enabled": false, "daysBeforeDue": 2, "repeatEveryDays": 7, "channel": "whatsapp"}',
  accepted_methods            text[] not null default '{cash,transfer,card,pos,credit}'
                                check (accepted_methods <@ array['cash', 'transfer', 'card', 'pos', 'credit']),
  -- Free text. No payment provider has been chosen yet.
  payment_provider            text,
  updated_at                  timestamptz not null default now(),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade
);

create table if not exists public.bank_accounts (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses (id) on delete cascade,
  store_id       uuid not null,
  bank_name      text not null,
  account_name   text not null,
  account_number text not null check (account_number ~ '^[0-9]{6,20}$'),
  is_default     boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade
);
create unique index if not exists bank_accounts_default_uq on public.bank_accounts (store_id) where is_default;

create table if not exists public.capital_assets (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  store_id    uuid,
  name        text not null check (length(btrim(name)) between 1 and 160),
  kind        text not null check (kind in ('capital', 'asset')),
  amount      numeric(14,2) not null check (amount >= 0),
  entry_date  date not null default current_date,
  note        text,
  created_by  uuid default auth.uid() references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete cascade
);
create index if not exists capital_assets_business_idx on public.capital_assets (business_id);

-- ----------------------------------------------------------------- tools
-- Purchase orders, quotes, bookings and stock transfers.
create table if not exists public.tool_records (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  store_id      uuid not null,
  kind          text not null check (kind in ('purchase-order', 'quote', 'booking', 'stock-transfer')),
  number        text not null,
  partner_id    uuid,
  customer_id   uuid,
  dest_store_id uuid,
  party_name    text not null check (length(btrim(party_name)) between 1 and 160),
  total         numeric(14,2) not null default 0 check (total >= 0),
  status        text not null,
  record_date   timestamptz not null default now(),
  note          text,
  created_by_id uuid default auth.uid() references auth.users (id) on delete set null,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, kind, number),
  foreign key (business_id, store_id) references public.stores (business_id, id) on delete restrict,
  foreign key (business_id, partner_id) references public.partners (business_id, id) on delete set null (partner_id),
  foreign key (business_id, customer_id) references public.customers (business_id, id) on delete set null (customer_id),
  foreign key (business_id, dest_store_id) references public.stores (business_id, id) on delete restrict,
  check (
    (kind = 'purchase-order' and status in ('draft', 'ordered', 'received', 'cancelled')) or
    (kind = 'quote'          and status in ('draft', 'sent', 'accepted', 'declined')) or
    (kind = 'booking'        and status in ('booked', 'completed', 'cancelled', 'no_show')) or
    (kind = 'stock-transfer' and status in ('pending', 'completed', 'cancelled'))
  ),
  check (kind <> 'stock-transfer' or (dest_store_id is not null and dest_store_id <> store_id)),
  check (kind = 'stock-transfer' or dest_store_id is null)
);
create index if not exists tool_records_store_idx on public.tool_records (business_id, kind, store_id, created_at desc);
create index if not exists tool_records_dest_idx on public.tool_records (dest_store_id) where dest_store_id is not null;

create table if not exists public.tool_record_lines (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  record_id   uuid not null,
  product_id  uuid,
  variant_id  uuid,
  name        text not null check (length(btrim(name)) between 1 and 200),
  quantity    integer not null check (quantity > 0),
  unit_price  numeric(14,2) not null default 0 check (unit_price >= 0),
  position    integer not null default 0,
  foreign key (business_id, record_id) references public.tool_records (business_id, id) on delete cascade,
  foreign key (business_id, product_id) references public.products (business_id, id) on delete set null (product_id),
  foreign key (business_id, variant_id) references public.product_variants (business_id, id) on delete set null (variant_id)
);
create index if not exists tool_record_lines_record_idx on public.tool_record_lines (record_id);

-- ------------------------------------------------------- audit and billing
create table if not exists public.activity_log (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses (id) on delete cascade,
  user_id       uuid,
  user_name     text not null default 'System',
  user_email    text not null default '',
  action        text not null check (action in
                  ('AUTH_ATTEMPT', 'LOGOUT', 'CREATE', 'UPDATE', 'DELETE', 'ARCHIVE', 'RESTORE', 'SALE',
                   'CASH_REGISTER_OPEN', 'CASH_REGISTER_CLOSE', 'CLOCK_IN', 'CLOCK_OUT', 'EXPORT', 'IMPORT')),
  status        text not null default 'success' check (status in ('success', 'failed')),
  resource_type text not null,
  resource_id   uuid,
  summary       text,
  details       jsonb,
  created_at    timestamptz not null default now()
);
create index if not exists activity_log_business_idx on public.activity_log (business_id, created_at desc);
create index if not exists activity_log_resource_idx on public.activity_log (resource_id) where resource_id is not null;

-- Trial and plan state. No payment provider is assumed: provider columns are
-- free text and stay null until one is chosen. Only the service role writes here.
create table if not exists public.subscriptions (
  business_id               uuid primary key references public.businesses (id) on delete cascade,
  plan                      text not null default 'solo' check (plan in ('free', 'solo', 'staff', 'multi')),
  status                    text not null default 'trialing'
                              check (status in ('trialing', 'active', 'past_due', 'grace', 'cancelled', 'expired')),
  trial_started_at          timestamptz not null default now(),
  trial_ends_at             timestamptz not null,
  grace_ends_at             timestamptz,
  current_period_start      timestamptz,
  current_period_end        timestamptz,
  cancel_at                 timestamptz,
  provider                  text,
  provider_customer_ref     text,
  provider_subscription_ref text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- Raw billing events (for example provider webhooks). Service role only.
create table if not exists public.subscription_events (
  id                 uuid primary key default gen_random_uuid(),
  business_id        uuid references public.businesses (id) on delete cascade,
  event_type         text not null,
  provider           text,
  provider_event_ref text,
  payload            jsonb not null default '{}',
  created_at         timestamptz not null default now()
);
create unique index if not exists subscription_events_provider_uq
  on public.subscription_events (provider, provider_event_ref) where provider_event_ref is not null;

create table if not exists public.referral_codes (
  code        text primary key check (code ~ '^[A-Z0-9]{4,16}$'),
  business_id uuid not null unique references public.businesses (id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.referrals (
  id                   uuid primary key default gen_random_uuid(),
  referrer_business_id uuid not null references public.businesses (id) on delete cascade,
  referred_business_id uuid not null unique references public.businesses (id) on delete cascade,
  code                 text not null,
  status               text not null default 'pending' check (status in ('pending', 'qualified', 'rewarded', 'void')),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  check (referrer_business_id <> referred_business_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_business_id);

-- Running numbers: receipts, customer codes, staff codes, tool record numbers.
-- No client access at all.
create table if not exists public.business_counters (
  business_id uuid not null references public.businesses (id) on delete cascade,
  key         text not null,
  value       bigint not null default 0,
  primary key (business_id, key)
);

-- Failed sign-in attempts, keyed by a hash of the email or phone. No client access.
create table if not exists public.login_attempts (
  id              bigint generated always as identity primary key,
  identifier_hash text not null,
  created_at      timestamptz not null default now()
);
create index if not exists login_attempts_lookup_idx on public.login_attempts (identifier_hash, created_at desc);

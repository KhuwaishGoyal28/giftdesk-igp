-- Robust Gifting - complete database baseline
-- Captures the full schema (tables, constraints, indexes, functions, triggers,
-- RLS policies, storage buckets and grants) as applied to the Robust Gifting
-- Supabase project. The dated files in supabase/migrations/ are retained as the
-- incremental history; every change in them is already folded into this file.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.activity_status as enum ('upcoming','completed','missed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.activity_type as enum ('call','email','meeting','follow_up','message');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.app_role as enum ('admin','sales','operations','accounts','management','client_admin','client_user');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.campaign_status as enum ('planning','internal_review','published_to_client','client_viewed','client_shortlisted','client_selected','quoted','awaiting_approval','approved','rejected','order_ready','closed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.company_status as enum ('active','inactive','prospect');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.contact_type as enum ('primary','billing','procurement','other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.invoice_status as enum ('unpaid','partially_paid','paid','overdue');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.lead_source as enum ('inbound','referral','event','outbound','website','other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.lead_stage as enum ('cold','warm','hot','client','regular_client');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.mockup_status as enum ('draft','shared','approved','rejected');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.notification_audience as enum ('internal','client');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.offering_visibility as enum ('draft','published','unpublished','archived');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.order_status as enum ('created','confirmed','in_progress','dispatched','delivered','cancelled','procurement','printing','quality_check','ready_to_dispatch');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.payment_method as enum ('bank_transfer','cheque','upi','card','cash','other');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.product_status as enum ('active','discontinued');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.quotation_status as enum ('draft','sent','accepted','rejected','expired','viewed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.requirement_status as enum ('draft','active','quoted','won','lost','closed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.selection_kind as enum ('none','shortlisted','selected','rejected');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Sequences
-- ---------------------------------------------------------------------------
create sequence if not exists public.invoice_seq start with 3001;
create sequence if not exists public.order_seq start with 2001;
create sequence if not exists public.quotation_seq start with 1001;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.activities (
  id uuid default gen_random_uuid() not null,
  title text not null,
  type activity_type default 'follow_up'::activity_type not null,
  due_at timestamp with time zone,
  assigned_to uuid,
  related_type text,
  related_id uuid,
  status activity_status default 'upcoming'::activity_status not null,
  notes text,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.announcements (
  id uuid default gen_random_uuid() not null,
  title text not null,
  body text,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.audit_logs (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  previous_value jsonb,
  new_value jsonb,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.branches (
  id uuid default gen_random_uuid() not null,
  company_id uuid not null,
  name text not null,
  address text,
  city text,
  state text,
  is_head_office boolean default false not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.brands (
  id uuid default gen_random_uuid() not null,
  name text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.campaign_events (
  id uuid default gen_random_uuid() not null,
  campaign_id uuid not null,
  actor_id uuid,
  event_type text not null,
  payload jsonb,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.campaign_products (
  id uuid default gen_random_uuid() not null,
  campaign_id uuid not null,
  product_id uuid not null,
  display_name text not null,
  client_description text,
  client_image_url text,
  selling_price numeric(12,2) not null,
  discount_percent numeric(5,2) default 0 not null,
  quantity_limit integer,
  moq integer,
  personalization_options text,
  variant_availability text,
  estimated_delivery text,
  client_specs text,
  display_order integer default 0 not null,
  visibility offering_visibility default 'draft'::offering_visibility not null,
  published_at timestamp with time zone,
  published_by uuid,
  created_by uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.campaigns (
  id uuid default gen_random_uuid() not null,
  name text not null,
  company_id uuid not null,
  requirement_id uuid,
  owner_id uuid,
  occasion text,
  description text,
  employee_quantity integer default 1 not null,
  budget_per_employee numeric(12,2) default 0 not null,
  total_budget numeric(14,2) default 0 not null,
  required_delivery_date date,
  delivery_locations text,
  preferred_categories text,
  branding_requirements text,
  packaging_requirements text,
  custom_requirements text,
  status campaign_status default 'planning'::campaign_status not null,
  published_to_client_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.categories (
  id uuid default gen_random_uuid() not null,
  name text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.client_comments (
  id uuid default gen_random_uuid() not null,
  campaign_id uuid not null,
  campaign_product_id uuid,
  quotation_id uuid,
  company_id uuid not null,
  user_id uuid not null,
  body text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.client_product_selections (
  id uuid default gen_random_uuid() not null,
  campaign_id uuid not null,
  campaign_product_id uuid not null,
  company_id uuid not null,
  user_id uuid not null,
  kind selection_kind default 'shortlisted'::selection_kind not null,
  quantity integer,
  preference_rank integer,
  comment text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.companies (
  id uuid default gen_random_uuid() not null,
  name text not null,
  industry text,
  website text,
  address text,
  city text,
  state text,
  country text default 'India'::text not null,
  owner_id uuid,
  status company_status default 'prospect'::company_status not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  logo_path text,
  gst_number text,
  company_type text
);

create table if not exists public.company_product_access (
  company_id uuid not null,
  product_id uuid not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.contacts (
  id uuid default gen_random_uuid() not null,
  company_id uuid not null,
  branch_id uuid,
  full_name text not null,
  designation text,
  email text,
  phone text,
  contact_type contact_type default 'primary'::contact_type not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  linkedin text,
  kind text default 'corporate'::text not null,
  department_name text
);

create table if not exists public.courier_partners (
  id uuid default gen_random_uuid() not null,
  name text not null,
  contact_person text,
  phone text,
  email text,
  service_type text,
  notes text,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  city text,
  tracking_supported boolean default true not null
);

create table if not exists public.department_members (
  department_id uuid not null,
  user_id uuid not null
);

create table if not exists public.departments (
  id uuid default gen_random_uuid() not null,
  slug text not null,
  name text not null,
  manager_id uuid,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.goals (
  id uuid default gen_random_uuid() not null,
  title text not null,
  period_type text not null,
  period_start date not null,
  metric text not null,
  target numeric(14,2) not null,
  owner_id uuid,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.invoices (
  id uuid default gen_random_uuid() not null,
  invoice_number text not null,
  order_id uuid not null,
  company_id uuid not null,
  invoice_date date default CURRENT_DATE not null,
  due_date date not null,
  amount numeric(14,2) not null,
  status invoice_status default 'unpaid'::invoice_status not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.lead_stage_history (
  id uuid default gen_random_uuid() not null,
  lead_id uuid not null,
  from_stage lead_stage,
  to_stage lead_stage not null,
  changed_by uuid,
  changed_at timestamp with time zone default now() not null,
  note text
);

create table if not exists public.leads (
  id uuid default gen_random_uuid() not null,
  company_id uuid not null,
  contact_id uuid,
  owner_id uuid,
  source lead_source default 'inbound'::lead_source not null,
  stage lead_stage default 'cold'::lead_stage not null,
  estimated_value numeric(14,2) default 0 not null,
  expected_conversion_date date,
  notes text,
  last_activity_at timestamp with time zone,
  next_follow_up_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.mockups (
  id uuid default gen_random_uuid() not null,
  requirement_id uuid,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  file_size_bytes integer not null,
  status mockup_status default 'draft'::mockup_status not null,
  uploaded_by uuid,
  created_at timestamp with time zone default now() not null,
  order_id uuid,
  product_id uuid
);

create table if not exists public.notifications (
  id uuid default gen_random_uuid() not null,
  audience notification_audience not null,
  company_id uuid,
  user_id uuid,
  title text not null,
  body text,
  link text,
  read_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.order_assignments (
  id uuid default gen_random_uuid() not null,
  order_id uuid not null,
  department_id uuid,
  assigned_to uuid,
  assigned_by uuid,
  note text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.order_items (
  id uuid default gen_random_uuid() not null,
  order_id uuid not null,
  product_id uuid not null,
  description text,
  quantity integer not null,
  unit_price numeric(12,2) not null,
  line_total numeric(14,2) default 0 not null
);

create table if not exists public.order_status_history (
  id uuid default gen_random_uuid() not null,
  order_id uuid not null,
  from_status order_status,
  to_status order_status not null,
  changed_by uuid,
  changed_at timestamp with time zone default now() not null,
  note text
);

create table if not exists public.orders (
  id uuid default gen_random_uuid() not null,
  order_number text not null,
  company_id uuid not null,
  contact_id uuid,
  quotation_id uuid,
  owner_id uuid,
  operations_user_id uuid,
  supplier_id uuid,
  printing_vendor_id uuid,
  courier_partner_id uuid,
  order_value numeric(14,2) default 0 not null,
  po_number text,
  expected_delivery_date date,
  actual_delivery_date date,
  status order_status default 'created'::order_status not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  assigned_to uuid,
  current_department_id uuid,
  stage_due_at date,
  next_action text,
  priority integer default 3 not null,
  requirement_id uuid,
  tracking_number text,
  dispatch_date date,
  product_cost numeric(14,2) default 0 not null,
  printing_cost numeric(14,2) default 0 not null,
  courier_cost numeric(14,2) default 0 not null,
  other_cost numeric(14,2) default 0 not null,
  total_cost numeric(14,2) default 0 not null,
  gross_profit numeric(14,2) default 0 not null,
  campaign_id uuid
);

create table if not exists public.org_settings (
  id integer default 1 not null,
  organisation_name text default 'Robust Gifting'::text not null,
  default_tax_percent numeric(5,2) default 18 not null,
  currency text default 'INR'::text not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.payables (
  id uuid default gen_random_uuid() not null,
  vendor_type text not null,
  vendor_name text not null,
  order_id uuid,
  amount numeric(14,2) not null,
  amount_paid numeric(14,2) default 0 not null,
  due_date date,
  status text default 'unpaid'::text not null,
  notes text,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.payments (
  id uuid default gen_random_uuid() not null,
  invoice_id uuid not null,
  payment_date date default CURRENT_DATE not null,
  amount numeric(14,2) not null,
  method payment_method default 'bank_transfer'::payment_method not null,
  reference text,
  notes text,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.printing_vendors (
  id uuid default gen_random_uuid() not null,
  name text not null,
  contact_person text,
  phone text,
  email text,
  service_type text,
  notes text,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  city text
);

create table if not exists public.product_variants (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  colour text,
  size text,
  gender text,
  material text,
  sku text,
  extra_price numeric(12,2) default 0 not null,
  created_at timestamp with time zone default now() not null,
  display_name text,
  status text default 'active'::text not null,
  sort_order integer default 0 not null
);

-- One product can have many photos, optionally scoped to a single colour
-- variant (variant_id null = shown regardless of colour).
create table if not exists public.product_images (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  variant_id uuid,
  image_url text not null,
  storage_path text,
  sort_order integer default 0 not null,
  is_primary boolean default false not null,
  alt_text text,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.products (
  id uuid default gen_random_uuid() not null,
  name text not null,
  brand_id uuid,
  category_id uuid,
  subcategory_id uuid,
  description text,
  price numeric(12,2) not null,
  moq integer default 1 not null,
  hsn_code text,
  supplier_id uuid,
  image_url text,
  status product_status default 'active'::product_status not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  supplier_cost numeric(12,2),
  internal_margin numeric(12,2),
  internal_notes text,
  visibility text default 'internal_only'::text not null,
  sku text not null,
  catalogue_access text default 'all'::text not null
);

create table if not exists public.profiles (
  id uuid not null,
  full_name text not null,
  email text not null,
  role app_role default 'sales'::app_role not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  company_id uuid,
  department_id uuid
);

create table if not exists public.quotation_history (
  id uuid default gen_random_uuid() not null,
  quotation_id uuid not null,
  from_status quotation_status,
  to_status quotation_status not null,
  changed_by uuid,
  changed_at timestamp with time zone default now() not null,
  note text
);

create table if not exists public.quotation_items (
  id uuid default gen_random_uuid() not null,
  quotation_id uuid not null,
  product_id uuid not null,
  description text,
  quantity integer not null,
  unit_price numeric(12,2) not null,
  discount_percent numeric(5,2) default 0 not null,
  tax_percent numeric(5,2) default 18 not null,
  line_total numeric(14,2) default 0 not null
);

create table if not exists public.quotations (
  id uuid default gen_random_uuid() not null,
  quotation_number text not null,
  requirement_id uuid,
  company_id uuid not null,
  contact_id uuid,
  owner_id uuid,
  discount_percent numeric(5,2) default 0 not null,
  tax_percent numeric(5,2) default 18 not null,
  subtotal numeric(14,2) default 0 not null,
  discount_amount numeric(14,2) default 0 not null,
  tax_amount numeric(14,2) default 0 not null,
  total numeric(14,2) default 0 not null,
  valid_until date,
  status quotation_status default 'draft'::quotation_status not null,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  campaign_id uuid,
  client_comment text,
  responded_at timestamp with time zone,
  responded_by uuid
);

create table if not exists public.requirement_products (
  id uuid default gen_random_uuid() not null,
  requirement_id uuid not null,
  product_id uuid not null,
  quantity integer default 1 not null,
  notes text
);

create table if not exists public.requirements (
  id uuid default gen_random_uuid() not null,
  name text not null,
  company_id uuid not null,
  contact_id uuid,
  lead_id uuid,
  owner_id uuid,
  quantity integer default 1 not null,
  budget numeric(14,2),
  deadline date,
  delivery_city text,
  purpose text,
  payment_terms text,
  description text,
  revenue_opportunity numeric(14,2) default 0 not null,
  status requirement_status default 'draft'::requirement_status not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  branch_id uuid,
  department_name text
);

create table if not exists public.reviews (
  id uuid default gen_random_uuid() not null,
  company_id uuid,
  order_id uuid,
  contact_id uuid,
  rating integer,
  feedback text,
  status text default 'pending'::text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table if not exists public.sample_movements (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  quantity integer not null,
  from_holder text not null,
  to_holder text not null,
  company_id uuid,
  requirement_id uuid,
  cost numeric(12,2) default 0 not null,
  note text,
  created_by uuid,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.sample_stock (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  in_office integer default 0 not null,
  with_client integer default 0 not null,
  pending_supplier integer default 0 not null,
  unit_cost numeric(12,2) default 0 not null,
  with_team integer default 0 not null
);

create table if not exists public.subcategories (
  id uuid default gen_random_uuid() not null,
  category_id uuid not null,
  name text not null,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.suppliers (
  id uuid default gen_random_uuid() not null,
  name text not null,
  contact_person text,
  email text,
  phone text,
  city text,
  category text,
  credit_period_days integer default 0 not null,
  notes text,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  credit_limit numeric(14,2) default 0 not null
);

create table if not exists public.tasks (
  id uuid default gen_random_uuid() not null,
  title text not null,
  description text,
  order_id uuid,
  department_id uuid,
  assigned_to uuid,
  created_by uuid,
  due_at date,
  completed_at timestamp with time zone,
  status text default 'open'::text not null,
  created_at timestamp with time zone default now() not null,
  priority integer default 3 not null,
  company_id uuid,
  requirement_id uuid
);

-- ---------------------------------------------------------------------------
-- Primary keys
-- ---------------------------------------------------------------------------
alter table public.activities add constraint activities_pkey PRIMARY KEY (id);
alter table public.announcements add constraint announcements_pkey PRIMARY KEY (id);
alter table public.audit_logs add constraint audit_logs_pkey PRIMARY KEY (id);
alter table public.branches add constraint branches_pkey PRIMARY KEY (id);
alter table public.brands add constraint brands_pkey PRIMARY KEY (id);
alter table public.campaign_events add constraint campaign_events_pkey PRIMARY KEY (id);
alter table public.campaign_products add constraint campaign_products_pkey PRIMARY KEY (id);
alter table public.campaigns add constraint campaigns_pkey PRIMARY KEY (id);
alter table public.categories add constraint categories_pkey PRIMARY KEY (id);
alter table public.client_comments add constraint client_comments_pkey PRIMARY KEY (id);
alter table public.client_product_selections add constraint client_product_selections_pkey PRIMARY KEY (id);
alter table public.companies add constraint companies_pkey PRIMARY KEY (id);
alter table public.company_product_access add constraint company_product_access_pkey PRIMARY KEY (company_id, product_id);
alter table public.contacts add constraint contacts_pkey PRIMARY KEY (id);
alter table public.courier_partners add constraint courier_partners_pkey PRIMARY KEY (id);
alter table public.department_members add constraint department_members_pkey PRIMARY KEY (department_id, user_id);
alter table public.departments add constraint departments_pkey PRIMARY KEY (id);
alter table public.goals add constraint goals_pkey PRIMARY KEY (id);
alter table public.invoices add constraint invoices_pkey PRIMARY KEY (id);
alter table public.lead_stage_history add constraint lead_stage_history_pkey PRIMARY KEY (id);
alter table public.leads add constraint leads_pkey PRIMARY KEY (id);
alter table public.mockups add constraint mockups_pkey PRIMARY KEY (id);
alter table public.notifications add constraint notifications_pkey PRIMARY KEY (id);
alter table public.order_assignments add constraint order_assignments_pkey PRIMARY KEY (id);
alter table public.order_items add constraint order_items_pkey PRIMARY KEY (id);
alter table public.order_status_history add constraint order_status_history_pkey PRIMARY KEY (id);
alter table public.orders add constraint orders_pkey PRIMARY KEY (id);
alter table public.org_settings add constraint org_settings_pkey PRIMARY KEY (id);
alter table public.payables add constraint payables_pkey PRIMARY KEY (id);
alter table public.payments add constraint payments_pkey PRIMARY KEY (id);
alter table public.printing_vendors add constraint printing_vendors_pkey PRIMARY KEY (id);
alter table public.product_images add constraint product_images_pkey PRIMARY KEY (id);
alter table public.product_variants add constraint product_variants_pkey PRIMARY KEY (id);
alter table public.products add constraint products_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.quotation_history add constraint quotation_history_pkey PRIMARY KEY (id);
alter table public.quotation_items add constraint quotation_items_pkey PRIMARY KEY (id);
alter table public.quotations add constraint quotations_pkey PRIMARY KEY (id);
alter table public.requirement_products add constraint requirement_products_pkey PRIMARY KEY (id);
alter table public.requirements add constraint requirements_pkey PRIMARY KEY (id);
alter table public.reviews add constraint reviews_pkey PRIMARY KEY (id);
alter table public.sample_movements add constraint sample_movements_pkey PRIMARY KEY (id);
alter table public.sample_stock add constraint sample_stock_pkey PRIMARY KEY (id);
alter table public.subcategories add constraint subcategories_pkey PRIMARY KEY (id);
alter table public.suppliers add constraint suppliers_pkey PRIMARY KEY (id);
alter table public.tasks add constraint tasks_pkey PRIMARY KEY (id);

-- ---------------------------------------------------------------------------
-- Unique constraints
-- ---------------------------------------------------------------------------
alter table public.brands add constraint brands_name_key UNIQUE (name);
alter table public.campaign_products add constraint campaign_products_campaign_id_product_id_key UNIQUE (campaign_id, product_id);
alter table public.categories add constraint categories_name_key UNIQUE (name);
alter table public.client_product_selections add constraint client_product_selections_campaign_product_id_user_id_key UNIQUE (campaign_product_id, user_id);
alter table public.departments add constraint departments_slug_key UNIQUE (slug);
alter table public.invoices add constraint invoices_invoice_number_key UNIQUE (invoice_number);
alter table public.invoices add constraint invoices_order_id_key UNIQUE (order_id);
alter table public.mockups add constraint mockups_storage_path_key UNIQUE (storage_path);
alter table public.orders add constraint orders_order_number_key UNIQUE (order_number);
alter table public.orders add constraint orders_quotation_id_key UNIQUE (quotation_id);
alter table public.product_variants add constraint product_variants_sku_key UNIQUE (sku);
alter table public.profiles add constraint profiles_email_key UNIQUE (email);
alter table public.quotations add constraint quotations_quotation_number_key UNIQUE (quotation_number);
alter table public.requirement_products add constraint requirement_products_requirement_id_product_id_key UNIQUE (requirement_id, product_id);
alter table public.sample_stock add constraint sample_stock_product_id_key UNIQUE (product_id);
alter table public.subcategories add constraint subcategories_category_id_name_key UNIQUE (category_id, name);

-- ---------------------------------------------------------------------------
-- Check constraints
-- ---------------------------------------------------------------------------
alter table public.campaign_products add constraint campaign_products_discount_percent_check CHECK (((discount_percent >= (0)::numeric) AND (discount_percent <= (100)::numeric)));
alter table public.campaign_products add constraint campaign_products_selling_price_check CHECK ((selling_price >= (0)::numeric));
alter table public.campaigns add constraint campaigns_budget_per_employee_check CHECK ((budget_per_employee >= (0)::numeric));
alter table public.campaigns add constraint campaigns_employee_quantity_check CHECK ((employee_quantity >= 1));
alter table public.campaigns add constraint campaigns_total_budget_check CHECK ((total_budget >= (0)::numeric));
alter table public.client_product_selections add constraint client_product_selections_quantity_check CHECK (((quantity IS NULL) OR (quantity >= 1)));
alter table public.contacts add constraint contacts_kind_check CHECK ((kind = ANY (ARRAY['corporate'::text, 'direct'::text])));
alter table public.goals add constraint goals_metric_check CHECK ((metric = ANY (ARRAY['revenue'::text, 'order_value'::text, 'requirement_value'::text, 'conversion_pct'::text])));
alter table public.goals add constraint goals_period_type_check CHECK ((period_type = ANY (ARRAY['monthly'::text, 'quarterly'::text, 'yearly'::text])));
alter table public.goals add constraint goals_target_check CHECK ((target >= (0)::numeric));
alter table public.invoices add constraint invoices_amount_check CHECK ((amount > (0)::numeric));
alter table public.leads add constraint leads_estimated_value_check CHECK ((estimated_value >= (0)::numeric));
alter table public.mockups add constraint mockups_file_size_bytes_check CHECK (((file_size_bytes > 0) AND (file_size_bytes <= 10485760)));
alter table public.order_items add constraint order_items_quantity_check CHECK ((quantity >= 1));
alter table public.order_items add constraint order_items_unit_price_check CHECK ((unit_price >= (0)::numeric));
alter table public.org_settings add constraint org_settings_id_check CHECK ((id = 1));
alter table public.payables add constraint payables_amount_check CHECK ((amount > (0)::numeric));
alter table public.payables add constraint payables_amount_paid_check CHECK ((amount_paid >= (0)::numeric));
alter table public.payables add constraint payables_status_check CHECK ((status = ANY (ARRAY['unpaid'::text, 'partial'::text, 'paid'::text])));
alter table public.payables add constraint payables_vendor_type_check CHECK ((vendor_type = ANY (ARRAY['supplier'::text, 'printing'::text, 'courier'::text, 'sample'::text, 'other'::text])));
alter table public.payments add constraint payments_amount_check CHECK ((amount > (0)::numeric));
alter table public.products add constraint products_catalogue_access_check CHECK ((catalogue_access = ANY (ARRAY['all'::text, 'selected'::text, 'none'::text])));
alter table public.products add constraint products_moq_check CHECK ((moq >= 1));
alter table public.products add constraint products_price_check CHECK ((price >= (0)::numeric));
alter table public.products add constraint products_supplier_cost_check CHECK (((supplier_cost IS NULL) OR (supplier_cost >= (0)::numeric)));
alter table public.quotation_items add constraint quotation_items_quantity_check CHECK ((quantity >= 1));
alter table public.quotation_items add constraint quotation_items_unit_price_check CHECK ((unit_price >= (0)::numeric));
alter table public.quotations add constraint quotations_discount_percent_check CHECK (((discount_percent >= (0)::numeric) AND (discount_percent <= (100)::numeric)));
alter table public.quotations add constraint quotations_tax_percent_check CHECK ((tax_percent >= (0)::numeric));
alter table public.requirement_products add constraint requirement_products_quantity_check CHECK ((quantity >= 1));
alter table public.requirements add constraint requirements_budget_check CHECK (((budget IS NULL) OR (budget >= (0)::numeric)));
alter table public.requirements add constraint requirements_quantity_check CHECK ((quantity >= 1));
alter table public.reviews add constraint reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)));
alter table public.sample_movements add constraint sample_movements_from_holder_check CHECK ((from_holder = ANY (ARRAY['supplier'::text, 'office'::text, 'client'::text])));
alter table public.sample_movements add constraint sample_movements_quantity_check CHECK ((quantity > 0));
alter table public.sample_movements add constraint sample_movements_to_holder_check CHECK ((to_holder = ANY (ARRAY['supplier'::text, 'office'::text, 'client'::text])));
alter table public.sample_stock add constraint sample_stock_in_office_check CHECK ((in_office >= 0));
alter table public.sample_stock add constraint sample_stock_pending_supplier_check CHECK ((pending_supplier >= 0));
alter table public.sample_stock add constraint sample_stock_with_client_check CHECK ((with_client >= 0));
alter table public.suppliers add constraint suppliers_credit_period_days_check CHECK ((credit_period_days >= 0));
alter table public.tasks add constraint tasks_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'done'::text, 'cancelled'::text])));

-- ---------------------------------------------------------------------------
-- Foreign keys
-- ---------------------------------------------------------------------------
alter table public.activities add constraint activities_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES profiles(id);
alter table public.activities add constraint activities_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.announcements add constraint announcements_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.audit_logs add constraint audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
alter table public.branches add constraint branches_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.campaign_events add constraint campaign_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id);
alter table public.campaign_events add constraint campaign_events_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
alter table public.campaign_products add constraint campaign_products_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
alter table public.campaign_products add constraint campaign_products_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.campaign_products add constraint campaign_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id);
alter table public.campaign_products add constraint campaign_products_published_by_fkey FOREIGN KEY (published_by) REFERENCES profiles(id);
alter table public.campaigns add constraint campaigns_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.campaigns add constraint campaigns_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id);
alter table public.campaigns add constraint campaigns_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE SET NULL;
alter table public.client_comments add constraint client_comments_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
alter table public.client_comments add constraint client_comments_campaign_product_id_fkey FOREIGN KEY (campaign_product_id) REFERENCES campaign_products(id) ON DELETE CASCADE;
alter table public.client_comments add constraint client_comments_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.client_comments add constraint client_comments_quotation_id_fkey FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE;
alter table public.client_comments add constraint client_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
alter table public.client_product_selections add constraint client_product_selections_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE;
alter table public.client_product_selections add constraint client_product_selections_campaign_product_id_fkey FOREIGN KEY (campaign_product_id) REFERENCES campaign_products(id) ON DELETE CASCADE;
alter table public.client_product_selections add constraint client_product_selections_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.client_product_selections add constraint client_product_selections_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
alter table public.companies add constraint companies_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id);
alter table public.company_product_access add constraint company_product_access_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.company_product_access add constraint company_product_access_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
alter table public.contacts add constraint contacts_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL;
alter table public.contacts add constraint contacts_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.department_members add constraint department_members_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE;
alter table public.department_members add constraint department_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.departments add constraint departments_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.goals add constraint goals_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.goals add constraint goals_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.invoices add constraint invoices_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.invoices add constraint invoices_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id);
alter table public.lead_stage_history add constraint lead_stage_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES profiles(id);
alter table public.lead_stage_history add constraint lead_stage_history_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE;
alter table public.leads add constraint leads_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.leads add constraint leads_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id);
alter table public.leads add constraint leads_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id);
alter table public.mockups add constraint mockups_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL;
alter table public.mockups add constraint mockups_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;
alter table public.mockups add constraint mockups_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE CASCADE;
alter table public.mockups add constraint mockups_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES profiles(id);
alter table public.notifications add constraint notifications_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.order_assignments add constraint order_assignments_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.order_assignments add constraint order_assignments_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.order_assignments add constraint order_assignments_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL;
alter table public.order_assignments add constraint order_assignments_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
alter table public.order_items add constraint order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
alter table public.order_items add constraint order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id);
alter table public.order_status_history add constraint order_status_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES profiles(id);
alter table public.order_status_history add constraint order_status_history_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
alter table public.orders add constraint orders_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.orders add constraint orders_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES campaigns(id);
alter table public.orders add constraint orders_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.orders add constraint orders_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id);
alter table public.orders add constraint orders_courier_partner_id_fkey FOREIGN KEY (courier_partner_id) REFERENCES courier_partners(id);
alter table public.orders add constraint orders_current_department_id_fkey FOREIGN KEY (current_department_id) REFERENCES departments(id) ON DELETE SET NULL;
alter table public.orders add constraint orders_operations_user_id_fkey FOREIGN KEY (operations_user_id) REFERENCES profiles(id);
alter table public.orders add constraint orders_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id);
alter table public.orders add constraint orders_printing_vendor_id_fkey FOREIGN KEY (printing_vendor_id) REFERENCES printing_vendors(id);
alter table public.orders add constraint orders_quotation_id_fkey FOREIGN KEY (quotation_id) REFERENCES quotations(id);
alter table public.orders add constraint orders_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE SET NULL;
alter table public.orders add constraint orders_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id);
alter table public.payables add constraint payables_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.payables add constraint payables_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL;
alter table public.payments add constraint payments_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.payments add constraint payments_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE;
alter table public.product_images add constraint product_images_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
alter table public.product_images add constraint product_images_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE;
alter table public.product_variants add constraint product_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
alter table public.products add constraint products_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES brands(id);
alter table public.products add constraint products_category_id_fkey FOREIGN KEY (category_id) REFERENCES categories(id);
alter table public.products add constraint products_subcategory_id_fkey FOREIGN KEY (subcategory_id) REFERENCES subcategories(id);
alter table public.products add constraint products_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id);
alter table public.profiles add constraint profiles_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;
alter table public.profiles add constraint profiles_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.quotation_history add constraint quotation_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES profiles(id);
alter table public.quotation_history add constraint quotation_history_quotation_id_fkey FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE;
alter table public.quotation_items add constraint quotation_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id);
alter table public.quotation_items add constraint quotation_items_quotation_id_fkey FOREIGN KEY (quotation_id) REFERENCES quotations(id) ON DELETE CASCADE;
alter table public.quotations add constraint quotations_campaign_fk FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE SET NULL;
alter table public.quotations add constraint quotations_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.quotations add constraint quotations_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id);
alter table public.quotations add constraint quotations_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id);
alter table public.quotations add constraint quotations_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES requirements(id);
alter table public.quotations add constraint quotations_responded_by_fkey FOREIGN KEY (responded_by) REFERENCES profiles(id);
alter table public.requirement_products add constraint requirement_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id);
alter table public.requirement_products add constraint requirement_products_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE CASCADE;
alter table public.requirements add constraint requirements_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL;
alter table public.requirements add constraint requirements_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.requirements add constraint requirements_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id);
alter table public.requirements add constraint requirements_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES leads(id);
alter table public.requirements add constraint requirements_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id);
alter table public.reviews add constraint reviews_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.reviews add constraint reviews_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES contacts(id);
alter table public.reviews add constraint reviews_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id);
alter table public.sample_movements add constraint sample_movements_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id);
alter table public.sample_movements add constraint sample_movements_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
alter table public.sample_movements add constraint sample_movements_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id);
alter table public.sample_movements add constraint sample_movements_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES requirements(id);
alter table public.sample_stock add constraint sample_stock_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
alter table public.subcategories add constraint subcategories_category_id_fkey FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE;
alter table public.tasks add constraint tasks_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.tasks add constraint tasks_company_id_fkey FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE SET NULL;
alter table public.tasks add constraint tasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.tasks add constraint tasks_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL;
alter table public.tasks add constraint tasks_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
alter table public.tasks add constraint tasks_requirement_id_fkey FOREIGN KEY (requirement_id) REFERENCES requirements(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS activities_due_idx ON public.activities USING btree (due_at);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON public.audit_logs USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_entity_idx ON public.audit_logs USING btree (entity, entity_id);
CREATE INDEX IF NOT EXISTS audit_logs_user_id_idx ON public.audit_logs USING btree (user_id);
CREATE INDEX IF NOT EXISTS branches_company_idx ON public.branches USING btree (company_id);
CREATE INDEX IF NOT EXISTS campaign_events_campaign_idx ON public.campaign_events USING btree (campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS campaign_products_campaign_idx ON public.campaign_products USING btree (campaign_id);
CREATE INDEX IF NOT EXISTS campaigns_company_idx ON public.campaigns USING btree (company_id);
CREATE INDEX IF NOT EXISTS campaigns_status_idx ON public.campaigns USING btree (status);
CREATE INDEX IF NOT EXISTS client_comments_campaign_idx ON public.client_comments USING btree (campaign_id);
CREATE INDEX IF NOT EXISTS companies_name_idx ON public.companies USING btree (name);
CREATE INDEX IF NOT EXISTS companies_owner_idx ON public.companies USING btree (owner_id);
CREATE INDEX IF NOT EXISTS company_product_access_product_idx ON public.company_product_access USING btree (product_id);
CREATE INDEX IF NOT EXISTS contacts_company_idx ON public.contacts USING btree (company_id);
CREATE INDEX IF NOT EXISTS idx_cpa_company ON public.company_product_access USING btree (company_id);
CREATE INDEX IF NOT EXISTS idx_cpa_product ON public.company_product_access USING btree (product_id);
CREATE INDEX IF NOT EXISTS idx_order_assignments_order ON public.order_assignments USING btree (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_assigned_to ON public.orders USING btree (assigned_to);
CREATE INDEX IF NOT EXISTS idx_orders_dept ON public.orders USING btree (current_department_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned ON public.tasks USING btree (assigned_to, status);
CREATE INDEX IF NOT EXISTS leads_owner_idx ON public.leads USING btree (owner_id);
CREATE INDEX IF NOT EXISTS leads_stage_idx ON public.leads USING btree (stage);
CREATE INDEX IF NOT EXISTS mockups_requirement_idx ON public.mockups USING btree (requirement_id);
CREATE INDEX IF NOT EXISTS notifications_audience_idx ON public.notifications USING btree (audience, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_company_idx ON public.notifications USING btree (company_id);
CREATE INDEX IF NOT EXISTS notifications_created_idx ON public.notifications USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS order_assignments_assigned_to_idx ON public.order_assignments USING btree (assigned_to);
CREATE INDEX IF NOT EXISTS orders_assigned_to_idx ON public.orders USING btree (assigned_to);
CREATE INDEX IF NOT EXISTS orders_campaign_idx ON public.orders USING btree (campaign_id);
CREATE INDEX IF NOT EXISTS orders_company_idx ON public.orders USING btree (company_id);
CREATE INDEX IF NOT EXISTS orders_delivery_idx ON public.orders USING btree (expected_delivery_date);
CREATE INDEX IF NOT EXISTS orders_department_idx ON public.orders USING btree (current_department_id);
CREATE INDEX IF NOT EXISTS orders_owner_idx ON public.orders USING btree (owner_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON public.orders USING btree (status);
CREATE INDEX IF NOT EXISTS product_images_product_id_idx ON public.product_images USING btree (product_id);
CREATE INDEX IF NOT EXISTS product_images_variant_id_idx ON public.product_images USING btree (variant_id);
CREATE INDEX IF NOT EXISTS products_catalogue_browse_idx ON public.products USING btree (status, catalogue_access);
CREATE INDEX IF NOT EXISTS products_category_idx ON public.products USING btree (category_id);
CREATE INDEX IF NOT EXISTS products_name_lower_idx ON public.products USING btree (lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS products_sku_unique ON public.products USING btree (sku);
CREATE INDEX IF NOT EXISTS products_status_idx ON public.products USING btree (status);
CREATE INDEX IF NOT EXISTS profiles_company_idx ON public.profiles USING btree (company_id);
CREATE INDEX IF NOT EXISTS quotations_owner_idx ON public.quotations USING btree (owner_id);
CREATE INDEX IF NOT EXISTS quotations_status_idx ON public.quotations USING btree (status);
CREATE INDEX IF NOT EXISTS requirements_owner_idx ON public.requirements USING btree (owner_id);
CREATE INDEX IF NOT EXISTS requirements_status_idx ON public.requirements USING btree (status);
CREATE INDEX IF NOT EXISTS selections_campaign_idx ON public.client_product_selections USING btree (campaign_id);
CREATE INDEX IF NOT EXISTS tasks_assigned_due_idx ON public.tasks USING btree (assigned_to, due_at);

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.has_any_role(roles app_role[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select role = any(roles) from public.profiles where id = auth.uid()), false);
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$function$;

CREATE OR REPLACE FUNCTION public.is_client()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select role in ('client_admin','client_user')
     from public.profiles where id = auth.uid() and is_active),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_internal()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select role in ('admin','sales','operations','accounts','management')
     from public.profiles where id = auth.uid() and is_active),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public."current_role"()
 RETURNS app_role
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select role from public.profiles where id = auth.uid();
$function$;

CREATE OR REPLACE FUNCTION public.can_client_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select role = 'client_admin' from public.profiles where id = auth.uid() and is_active),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.can_crm()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_any_role(array['admin','sales']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION public.can_finance()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_any_role(array['admin','accounts']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION public.can_manage_team()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.is_admin();
$function$;

CREATE OR REPLACE FUNCTION public.can_management_read()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_any_role(array['admin','management']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION public.can_ops()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_any_role(array['admin','operations']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION public.can_orders_read()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_any_role(array['admin','sales','operations','accounts','management']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION public.can_orders_write()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_any_role(array['admin','operations']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION public.can_sales()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.has_any_role(array['admin','sales']::public.app_role[]);
$function$;

CREATE OR REPLACE FUNCTION public.client_company_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select company_id from public.profiles
  where id = auth.uid() and role in ('client_admin','client_user') and is_active;
$function$;

CREATE OR REPLACE FUNCTION public.lead_stage_rank(stage lead_stage)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case stage when 'cold' then 1 when 'warm' then 2 when 'hot' then 3 when 'client' then 4 when 'regular_client' then 5 end;
$function$;

CREATE OR REPLACE FUNCTION public.next_invoice_number()
 RETURNS text
 LANGUAGE sql
AS $function$ select 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_seq')::text, 4, '0'); $function$;

CREATE OR REPLACE FUNCTION public.next_order_number()
 RETURNS text
 LANGUAGE sql
AS $function$ select 'SO-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.order_seq')::text, 4, '0'); $function$;

CREATE OR REPLACE FUNCTION public.next_quotation_number()
 RETURNS text
 LANGUAGE sql
AS $function$ select 'Q-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.quotation_seq')::text, 4, '0'); $function$;

CREATE OR REPLACE FUNCTION public.notify_users(p_audience notification_audience, p_company_id uuid, p_title text, p_body text, p_link text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.notifications (audience, company_id, title, body, link)
  values (p_audience, p_company_id, p_title, p_body, p_link);
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_campaign_event(p_campaign_id uuid, p_event_type text, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.campaign_events (campaign_id, actor_id, event_type, payload)
  values (p_campaign_id, auth.uid(), p_event_type, coalesce(p_payload, '{}'::jsonb));
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id, full_name, email, role, company_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'sales'),
    nullif(new.raw_user_meta_data->>'company_id', '')::uuid
  )
  on conflict (id) do nothing;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.write_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_action text;
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs(user_id, action, entity, entity_id, new_value) values (auth.uid(), 'create', tg_table_name, new.id, to_jsonb(new));
    return new;
  elsif tg_op = 'UPDATE' then
    v_action := 'update';
    if to_jsonb(new) ? 'status' and (to_jsonb(new)->>'status') is distinct from (to_jsonb(old)->>'status') then v_action := 'status_change';
    elsif to_jsonb(new) ? 'owner_id' and (to_jsonb(new)->>'owner_id') is distinct from (to_jsonb(old)->>'owner_id') then v_action := 'assignment_change'; end if;
    insert into public.audit_logs(user_id, action, entity, entity_id, previous_value, new_value) values (auth.uid(), v_action, tg_table_name, new.id, to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into public.audit_logs(user_id, action, entity, entity_id, previous_value) values (auth.uid(), 'delete', tg_table_name, old.id, to_jsonb(old));
    return old;
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.write_catalogue_access_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_row public.company_product_access;
  v_sku text;
begin
  if tg_op = 'DELETE' then v_row := old; else v_row := new; end if;
  select sku into v_sku from public.products where id = v_row.product_id;
  insert into public.audit_logs (user_id, action, entity, entity_id, previous_value, new_value)
  values (auth.uid(),
    case when tg_op = 'INSERT' then 'catalogue_client_added' else 'catalogue_client_removed' end,
    'company_product_access', v_row.product_id,
    case when tg_op = 'DELETE' then jsonb_build_object('company_id', old.company_id, 'product_id', old.product_id, 'sku', v_sku) end,
    case when tg_op = 'INSERT' then jsonb_build_object('company_id', new.company_id, 'product_id', new.product_id, 'sku', v_sku) end);
  return v_row;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_lead_hot_downgrade()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  rank_old int;
  rank_new int;
BEGIN
  rank_old := CASE OLD.stage
    WHEN 'cold' THEN 0 WHEN 'warm' THEN 1 WHEN 'hot' THEN 2
    WHEN 'client' THEN 3 WHEN 'regular_client' THEN 4 ELSE 0 END;
  rank_new := CASE NEW.stage
    WHEN 'cold' THEN 0 WHEN 'warm' THEN 1 WHEN 'hot' THEN 2
    WHEN 'client' THEN 3 WHEN 'regular_client' THEN 4 ELSE 0 END;
  IF rank_old >= 2 AND rank_new < 2 THEN
    RAISE EXCEPTION 'Hot or converted leads cannot move back to cold/warm';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_lead_regression()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'UPDATE' and new.stage is distinct from old.stage then
    if public.lead_stage_rank(old.stage) >= 3
       and public.lead_stage_rank(new.stage) < public.lead_stage_rank(old.stage)
       and not public.has_any_role(array['admin','management']::public.app_role[]) then
      raise exception 'Hot or client leads cannot move backward without admin or management permission';
    end if;
    insert into public.lead_stage_history (lead_id, from_stage, to_stage, changed_by)
    values (new.id, old.stage, new.stage, auth.uid());
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_catalogue_access()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.catalogue_access IS DISTINCT FROM OLD.catalogue_access
    OR NEW.visibility IS DISTINCT FROM OLD.visibility
  ) THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only admin can change product catalogue visibility';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.track_order_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by) values (new.id, old.status, new.status, auth.uid());
    if new.status = 'delivered' and new.actual_delivery_date is null then new.actual_delivery_date := current_date; end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_invoice_status(p_invoice_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_amount numeric(14,2); v_paid numeric(14,2); v_due date; v_status public.invoice_status;
begin
  select amount, due_date into v_amount, v_due from public.invoices where id = p_invoice_id;
  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = p_invoice_id;
  if v_paid >= v_amount then v_status := 'paid';
  elsif v_paid > 0 then v_status := 'partially_paid';
  elsif v_due < current_date then v_status := 'overdue';
  else v_status := 'unpaid'; end if;
  update public.invoices set status = v_status where id = p_invoice_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.payments_refresh_invoice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin perform public.refresh_invoice_status(coalesce(new.invoice_id, old.invoice_id)); return coalesce(new, old); end;
$function$;

CREATE OR REPLACE FUNCTION public.recalc_order_cost(p_order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.orders SET
    total_cost = COALESCE(product_cost,0)+COALESCE(printing_cost,0)+COALESCE(courier_cost,0)+COALESCE(other_cost,0),
    gross_profit = COALESCE(order_value,0) - (COALESCE(product_cost,0)+COALESCE(printing_cost,0)+COALESCE(courier_cost,0)+COALESCE(other_cost,0))
  WHERE id = p_order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.recalc_quotation_totals(p_quotation_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_subtotal numeric(14,2); v_discount numeric(14,2); v_tax numeric(14,2); v_header public.quotations%rowtype;
begin
  select * into v_header from public.quotations where id = p_quotation_id;
  select coalesce(sum(quantity * unit_price), 0) into v_subtotal from public.quotation_items where quotation_id = p_quotation_id;
  v_discount := round(v_subtotal * v_header.discount_percent / 100, 2);
  v_tax := round((v_subtotal - v_discount) * v_header.tax_percent / 100, 2);
  update public.quotations set subtotal = v_subtotal, discount_amount = v_discount, tax_amount = v_tax, total = v_subtotal - v_discount + v_tax where id = p_quotation_id;
  update public.quotation_items set line_total = round(quantity * unit_price * (1 - discount_percent/100) * (1 + tax_percent/100), 2) where quotation_id = p_quotation_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.duplicate_quotation(p_quotation_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE q public.quotations%ROWTYPE; v_id uuid; v_num text;
BEGIN
  IF NOT public.has_any_role(array['admin','sales']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not permitted';
  END IF;
  SELECT * INTO q FROM public.quotations WHERE id = p_quotation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quotation not found'; END IF;
  v_num := public.next_quotation_number();
  INSERT INTO public.quotations (
    quotation_number, requirement_id, campaign_id, company_id, contact_id, owner_id,
    discount_percent, tax_percent, valid_until, status, notes
  ) VALUES (
    v_num, q.requirement_id, q.campaign_id, q.company_id, q.contact_id, COALESCE(auth.uid(), q.owner_id),
    q.discount_percent, q.tax_percent, q.valid_until, 'draft', COALESCE(q.notes,'') || ' (revision)'
  ) RETURNING id INTO v_id;
  INSERT INTO public.quotation_items (quotation_id, product_id, description, quantity, unit_price)
  SELECT v_id, product_id, description, quantity, unit_price FROM public.quotation_items WHERE quotation_id = p_quotation_id;
  PERFORM public.recalc_quotation_totals(v_id);
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.client_mark_quotation_viewed(p_quotation_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare q public.quotations%rowtype;
begin
  if not public.is_client() then return; end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then return; end if;
  if q.company_id is distinct from public.client_company_id() then return; end if;
  if q.status = 'sent' then
    update public.quotations set status = 'viewed' where id = p_quotation_id;
    insert into public.quotation_history (quotation_id, from_status, to_status, changed_by)
    values (p_quotation_id, 'sent', 'viewed', auth.uid());
    perform public.notify_users('internal', q.company_id, 'Client viewed quotation', '', '/quotations/' || p_quotation_id);
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.client_respond_quotation(p_quotation_id uuid, p_accept boolean, p_comment text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  q public.quotations%rowtype;
  v_status public.quotation_status;
begin
  if not public.is_client() then raise exception 'Not permitted'; end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.company_id is distinct from public.client_company_id() then raise exception 'Quotation not found'; end if;
  if q.status not in ('sent','viewed') then raise exception 'This quotation can no longer be answered'; end if;
  v_status := case when p_accept then 'accepted'::public.quotation_status else 'rejected'::public.quotation_status end;
  update public.quotations
    set status = v_status,
        client_comment = p_comment,
        responded_at = now(),
        responded_by = auth.uid()
    where id = p_quotation_id;
  insert into public.quotation_history (quotation_id, from_status, to_status, changed_by, note)
  values (p_quotation_id, q.status, v_status, auth.uid(), p_comment);
  if q.campaign_id is not null then
    update public.campaigns set status = case when p_accept then 'approved'::public.campaign_status else 'rejected'::public.campaign_status end
    where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, case when p_accept then 'quotation_accepted' else 'quotation_rejected' end, jsonb_build_object('quotation_id', p_quotation_id));
  end if;
  perform public.notify_users('internal', q.company_id, case when p_accept then 'Quotation accepted' else 'Quotation rejected' end, coalesce(p_comment, ''), '/quotations/' || p_quotation_id);
end;
$function$;

CREATE OR REPLACE FUNCTION public.client_set_campaign_status(p_campaign_id uuid, p_status campaign_status)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c public.campaigns%rowtype;
begin
  if not public.is_client() then raise exception 'Not permitted'; end if;
  select * into c from public.campaigns where id = p_campaign_id;
  if not found or c.company_id is distinct from public.client_company_id() then
    raise exception 'Campaign not found';
  end if;
  if c.published_to_client_at is null then raise exception 'Campaign not found'; end if;
  if p_status not in ('client_viewed','client_shortlisted','client_selected') then
    raise exception 'Invalid status';
  end if;
  update public.campaigns set status = p_status where id = p_campaign_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.convert_quotation_to_order(p_quotation_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  q public.quotations%rowtype;
  v_order_id uuid;
  v_ops uuid;
  v_cost numeric := 0;
  v_item_count integer := 0;
begin
  if not public.has_any_role(array['admin','sales','operations']::public.app_role[]) then
    raise exception 'Not permitted to convert quotations';
  end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status <> 'accepted' then raise exception 'Only accepted quotations can become orders'; end if;
  if exists (select 1 from public.orders where quotation_id = q.id) then
    select id into v_order_id from public.orders where quotation_id = q.id;
    return v_order_id;
  end if;

  select count(*) into v_item_count
  from public.quotation_items qi
  join public.products p on p.id = qi.product_id
  where qi.quotation_id = q.id
    and p.status = 'active'
    and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_item_count = 0 then
    raise exception 'Quotation has no active catalogue products to convert';
  end if;

  select id into v_ops from public.departments where slug = 'operations';
  select coalesce(sum(coalesce(p.supplier_cost, p.price * 0.62) * qi.quantity), 0) into v_cost
  from public.quotation_items qi
  join public.products p on p.id = qi.product_id
  where qi.quotation_id = q.id
    and p.status = 'active'
    and coalesce(p.catalogue_access, 'all') <> 'none';

  insert into public.orders (
    order_number, company_id, contact_id, quotation_id, requirement_id, owner_id,
    order_value, expected_delivery_date, status, current_department_id, next_action,
    product_cost, total_cost, gross_profit, campaign_id
  ) values (
    public.next_order_number(), q.company_id, q.contact_id, q.id, q.requirement_id, q.owner_id,
    q.total, current_date + 21, 'created', v_ops, 'Confirm PO and assign operations',
    v_cost, v_cost, q.total - v_cost, q.campaign_id
  ) returning id into v_order_id;

  insert into public.order_items (order_id, product_id, description, quantity, unit_price, line_total)
  select v_order_id, qi.product_id, coalesce(qi.description, p.name), qi.quantity, qi.unit_price, round(qi.quantity * qi.unit_price, 2)
  from public.quotation_items qi
  join public.products p on p.id = qi.product_id
  where qi.quotation_id = q.id
    and p.status = 'active'
    and coalesce(p.catalogue_access, 'all') <> 'none';

  insert into public.order_assignments (order_id, department_id, assigned_by, note)
  values (v_order_id, v_ops, auth.uid(), 'Order received from accepted quotation');
  insert into public.tasks (title, order_id, department_id, created_by, due_at, description)
  values ('Confirm order and assign operations', v_order_id, v_ops, auth.uid(), current_date + 1, 'New order from quotation');

  if q.requirement_id is not null then
    update public.requirements set status = 'won' where id = q.requirement_id;
  end if;
  if q.campaign_id is not null then
    update public.campaigns set status = 'order_ready' where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, 'order_created', jsonb_build_object('order_id', v_order_id));
  end if;
  perform public.notify_users('internal', q.company_id, 'New order from accepted quotation', '', '/orders/' || v_order_id::text);
  perform public.notify_users('client', q.company_id, 'Your order is confirmed', 'We have started fulfilment.', '/portal/orders');
  return v_order_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.assign_order(p_order_id uuid, p_assigned_to uuid, p_department_id uuid, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_role public.app_role; v_company uuid; v_ord text;
BEGIN
  v_role := public.current_role();
  IF v_role NOT IN ('admin','operations','management') THEN
    RAISE EXCEPTION 'Not allowed to assign orders';
  END IF;
  SELECT company_id, order_number INTO v_company, v_ord FROM public.orders WHERE id = p_order_id;
  UPDATE public.orders SET assigned_to = p_assigned_to, current_department_id = p_department_id, operations_user_id = COALESCE(p_assigned_to, operations_user_id), updated_at = now() WHERE id = p_order_id;
  INSERT INTO public.order_assignments (order_id, department_id, assigned_to, assigned_by, note)
  VALUES (p_order_id, p_department_id, p_assigned_to, auth.uid(), p_note);
  PERFORM public.notify_users('internal', v_company, 'Order ' || coalesce(v_ord,'') || ' was reassigned', coalesce(p_note,''), '/orders/' || p_order_id::text);
END;
$function$;

CREATE OR REPLACE FUNCTION public.advance_order_stage(p_order_id uuid, p_status order_status DEFAULT NULL::order_status, p_assigned_to uuid DEFAULT NULL::uuid, p_department_id uuid DEFAULT NULL::uuid, p_comment text DEFAULT NULL::text, p_stage_due date DEFAULT NULL::date, p_next_action text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_role public.app_role;
  v_old public.order_status;
  v_company uuid;
  v_ord text;
  v_client_label text;
  v_new public.order_status;
  v_dept uuid;
BEGIN
  v_role := public.current_role();
  IF v_role IS NULL OR v_role IN ('client_admin','client_user','sales','management') THEN
    RAISE EXCEPTION 'Not permitted to change order stages';
  END IF;
  IF v_role = 'accounts' AND coalesce(p_status, 'delivered') NOT IN ('delivered') THEN
    RAISE EXCEPTION 'Accounts cannot change this operational stage';
  END IF;
  IF v_role NOT IN ('admin','operations','accounts') THEN
    RAISE EXCEPTION 'Not permitted to change order stages';
  END IF;

  SELECT status, company_id, order_number, current_department_id
    INTO v_old, v_company, v_ord, v_dept
  FROM public.orders WHERE id = p_order_id;
  IF v_old IS NULL THEN RAISE EXCEPTION 'Order not found'; END IF;

  v_new := coalesce(p_status, v_old);
  v_dept := coalesce(p_department_id, v_dept);

  UPDATE public.orders SET
    status = v_new,
    assigned_to = COALESCE(p_assigned_to, assigned_to),
    current_department_id = COALESCE(p_department_id, current_department_id),
    operations_user_id = COALESCE(p_assigned_to, operations_user_id),
    stage_due_at = COALESCE(p_stage_due, stage_due_at),
    next_action = COALESCE(p_next_action, next_action),
    actual_delivery_date = CASE WHEN v_new = 'delivered' THEN COALESCE(actual_delivery_date, CURRENT_DATE) ELSE actual_delivery_date END,
    updated_at = now()
  WHERE id = p_order_id;

  INSERT INTO public.order_status_history (order_id, from_status, to_status, changed_by, note, changed_at)
  VALUES (p_order_id, v_old, v_new, auth.uid(), p_comment, now());

  IF p_department_id IS NOT NULL OR p_assigned_to IS NOT NULL THEN
    INSERT INTO public.order_assignments (order_id, department_id, assigned_to, assigned_by, note)
    VALUES (p_order_id, p_department_id, p_assigned_to, auth.uid(), COALESCE(p_comment, 'Stage changed to ' || v_new::text));
  END IF;

  IF v_new IS DISTINCT FROM v_old THEN
    IF v_new = 'procurement' THEN
      INSERT INTO public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      VALUES ('Confirm supplier availability', p_order_id, v_dept, p_assigned_to, auth.uid(), COALESCE(p_stage_due, CURRENT_DATE + 2), p_comment, 'open', 2);
    ELSIF v_new = 'printing' THEN
      INSERT INTO public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      VALUES ('Complete logo printing / customization', p_order_id, v_dept, p_assigned_to, auth.uid(), COALESCE(p_stage_due, CURRENT_DATE + 3), p_comment, 'open', 2);
    ELSIF v_new = 'quality_check' THEN
      INSERT INTO public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      VALUES ('Quality check finished goods', p_order_id, v_dept, p_assigned_to, auth.uid(), COALESCE(p_stage_due, CURRENT_DATE + 1), p_comment, 'open', 1);
    ELSIF v_new IN ('ready_to_dispatch','dispatched') THEN
      INSERT INTO public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      VALUES ('Book courier and upload tracking', p_order_id, v_dept, p_assigned_to, auth.uid(), COALESCE(p_stage_due, CURRENT_DATE + 1), p_comment, 'open', 2);
    ELSIF v_new = 'delivered' THEN
      INSERT INTO public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      VALUES ('Generate invoice', p_order_id, (SELECT id FROM departments WHERE slug='accounts' LIMIT 1), (SELECT manager_id FROM departments WHERE slug='accounts' LIMIT 1), auth.uid(), CURRENT_DATE + 1, p_comment, 'open', 1);
    END IF;
  END IF;

  PERFORM public.notify_users('internal', v_company, 'Order ' || v_ord || ' moved to ' || replace(v_new::text, '_', ' '), coalesce(p_comment,''), '/crm/orders/' || p_order_id::text);

  v_client_label := CASE v_new
      WHEN 'created' THEN 'received'
      WHEN 'confirmed' THEN 'confirmed'
      WHEN 'procurement' THEN 'in procurement'
      WHEN 'printing' THEN 'printing in progress'
      WHEN 'quality_check' THEN 'in quality check'
      WHEN 'ready_to_dispatch' THEN 'ready to dispatch'
      WHEN 'dispatched' THEN 'dispatched'
      WHEN 'delivered' THEN 'delivered'
      WHEN 'in_progress' THEN 'in production'
      ELSE replace(v_new::text, '_', ' ')
    END;
  PERFORM public.notify_users('client', v_company, 'Your order ' || v_ord || ' is now ' || v_client_label, '', '/portal/orders/' || p_order_id::text);
END;
$function$;

CREATE OR REPLACE FUNCTION public.move_sample(p_product_id uuid, p_quantity integer, p_from text, p_to text, p_company_id uuid DEFAULT NULL::uuid, p_requirement_id uuid DEFAULT NULL::uuid, p_cost numeric DEFAULT 0, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_row public.sample_stock%ROWTYPE;
BEGIN
  IF NOT public.has_any_role(array['admin','sales','operations']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not permitted';
  END IF;
  IF p_quantity IS NULL OR p_quantity < 1 THEN RAISE EXCEPTION 'Quantity must be positive'; END IF;
  INSERT INTO public.sample_stock (product_id) VALUES (p_product_id)
  ON CONFLICT (product_id) DO NOTHING;
  SELECT * INTO v_row FROM public.sample_stock WHERE product_id = p_product_id FOR UPDATE;
  IF p_from = 'office' AND v_row.in_office < p_quantity THEN RAISE EXCEPTION 'Not enough samples in office'; END IF;
  IF p_from = 'client' AND v_row.with_client < p_quantity THEN RAISE EXCEPTION 'Not enough samples with client'; END IF;
  IF p_from = 'supplier' AND v_row.pending_supplier < p_quantity THEN RAISE EXCEPTION 'Not enough samples pending supplier'; END IF;
  UPDATE public.sample_stock SET
    in_office = in_office + CASE WHEN p_to='office' THEN p_quantity ELSE 0 END - CASE WHEN p_from='office' THEN p_quantity ELSE 0 END,
    with_client = with_client + CASE WHEN p_to='client' THEN p_quantity ELSE 0 END - CASE WHEN p_from='client' THEN p_quantity ELSE 0 END,
    pending_supplier = pending_supplier + CASE WHEN p_to='supplier' THEN p_quantity ELSE 0 END - CASE WHEN p_from='supplier' THEN p_quantity ELSE 0 END
  WHERE product_id = p_product_id;
  INSERT INTO public.sample_movements (product_id, quantity, from_holder, to_holder, company_id, requirement_id, cost, note, created_by)
  VALUES (p_product_id, p_quantity, p_from, p_to, p_company_id, p_requirement_id, COALESCE(p_cost,0), p_note, auth.uid());
END;
$function$;

CREATE OR REPLACE FUNCTION public.provision_client_user(p_email text, p_full_name text, p_password text, p_company_id uuid, p_role app_role DEFAULT 'client_admin'::app_role)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
declare
  v_id uuid := gen_random_uuid();
begin
  if not public.has_any_role(array['admin','sales']::public.app_role[]) then
    raise exception 'Not permitted to create client users';
  end if;
  if p_role not in ('client_admin','client_user') then
    raise exception 'Role must be client_admin or client_user';
  end if;
  if not exists (select 1 from public.companies where id = p_company_id) then
    raise exception 'Company not found';
  end if;
  if exists (select 1 from auth.users where email = lower(p_email)) then
    raise exception 'A user with that email already exists';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_id,
    'authenticated',
    'authenticated',
    lower(p_email),
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_full_name, 'role', p_role::text, 'company_id', p_company_id::text),
    now(), now(),
    '', '', '', ''
  );

  insert into auth.identities (
    id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at, provider_id
  ) values (
    gen_random_uuid(),
    v_id,
    jsonb_build_object('sub', v_id::text, 'email', lower(p_email)),
    'email',
    now(), now(), now(),
    v_id::text
  );

  update public.profiles
    set company_id = p_company_id, role = p_role, full_name = p_full_name
    where id = v_id;

  return v_id;
end;
$function$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER activities_updated_at BEFORE UPDATE ON public.activities FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_campaign_products AFTER INSERT OR DELETE OR UPDATE ON public.campaign_products FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER campaign_products_updated_at BEFORE UPDATE ON public.campaign_products FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_campaigns AFTER INSERT OR DELETE OR UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER campaigns_updated_at BEFORE UPDATE ON public.campaigns FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER selections_updated_at BEFORE UPDATE ON public.client_product_selections FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_companies AFTER INSERT OR DELETE OR UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER companies_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_company_product_access AFTER INSERT OR DELETE ON public.company_product_access FOR EACH ROW EXECUTE FUNCTION write_catalogue_access_audit();
CREATE TRIGGER audit_contacts AFTER INSERT OR DELETE OR UPDATE ON public.contacts FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER contacts_updated_at BEFORE UPDATE ON public.contacts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER courier_partners_updated_at BEFORE UPDATE ON public.courier_partners FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_invoices AFTER INSERT OR DELETE OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER invoices_updated_at BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_leads AFTER INSERT OR DELETE OR UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER leads_stage_guard BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION prevent_lead_regression();
CREATE TRIGGER leads_updated_at BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_prevent_lead_hot_downgrade BEFORE UPDATE OF stage ON public.leads FOR EACH ROW EXECUTE FUNCTION prevent_lead_hot_downgrade();
CREATE TRIGGER audit_mockups AFTER INSERT OR DELETE OR UPDATE ON public.mockups FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER audit_orders AFTER INSERT OR DELETE OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER orders_status_history BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION track_order_status();
CREATE TRIGGER orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_payments AFTER INSERT OR DELETE OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER payments_after_change AFTER INSERT OR DELETE OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION payments_refresh_invoice();
CREATE TRIGGER printing_vendors_updated_at BEFORE UPDATE ON public.printing_vendors FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_products AFTER INSERT OR DELETE OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_protect_catalogue_access BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION protect_catalogue_access();
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_quotations AFTER INSERT OR DELETE OR UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER quotations_updated_at BEFORE UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER audit_requirements AFTER INSERT OR DELETE OR UPDATE ON public.requirements FOR EACH ROW EXECUTE FUNCTION write_audit();
CREATE TRIGGER requirements_updated_at BEFORE UPDATE ON public.requirements FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER suppliers_updated_at BEFORE UPDATE ON public.suppliers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Grants (matches Supabase defaults)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all functions in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS policies
-- ---------------------------------------------------------------------------
create policy activities_delete on public.activities as PERMISSIVE for DELETE to public using (is_admin());
create policy activities_insert on public.activities as PERMISSIVE for INSERT to public with check (is_internal());
create policy activities_select on public.activities as PERMISSIVE for SELECT to public using ((can_management_read() OR (assigned_to = auth.uid()) OR (created_by = auth.uid())));
create policy activities_update on public.activities as PERMISSIVE for UPDATE to public using ((can_management_read() OR (assigned_to = auth.uid()) OR (created_by = auth.uid()))) with check ((can_management_read() OR (assigned_to = auth.uid()) OR (created_by = auth.uid())));
create policy announcements_select on public.announcements as PERMISSIVE for SELECT to authenticated using (is_internal());
create policy announcements_write on public.announcements as PERMISSIVE for ALL to authenticated using (has_any_role(ARRAY['admin'::app_role, 'management'::app_role])) with check (has_any_role(ARRAY['admin'::app_role, 'management'::app_role]));
create policy audit_insert on public.audit_logs as PERMISSIVE for INSERT to authenticated with check (true);
create policy audit_select on public.audit_logs as PERMISSIVE for SELECT to public using ((can_management_read() OR (user_id = auth.uid())));
create policy branches_select on public.branches as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_orders_read() OR can_finance()));
create policy branches_write on public.branches as PERMISSIVE for ALL to authenticated using (can_crm()) with check (can_crm());
create policy brands_public_select on public.brands as PERMISSIVE for SELECT to anon, authenticated using (true);
create policy brands_select on public.brands as PERMISSIVE for SELECT to authenticated using (is_internal());
create policy brands_write on public.brands as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy campaign_events_insert on public.campaign_events as PERMISSIVE for INSERT to authenticated with check ((is_internal() OR is_client()));
create policy campaign_events_select on public.campaign_events as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_ops() OR (EXISTS ( SELECT 1
   FROM campaigns c
  WHERE ((c.id = campaign_events.campaign_id) AND is_client() AND (c.company_id = client_company_id()))))));
create policy campaign_products_select_client on public.campaign_products as PERMISSIVE for SELECT to authenticated using (((visibility = 'published'::offering_visibility) AND (EXISTS ( SELECT 1
   FROM campaigns c
  WHERE ((c.id = campaign_products.campaign_id) AND (c.company_id = client_company_id()) AND (c.published_to_client_at IS NOT NULL))))));
create policy campaign_products_select_internal on public.campaign_products as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_ops() OR can_finance()));
create policy campaign_products_write on public.campaign_products as PERMISSIVE for ALL to authenticated using (can_crm()) with check (can_crm());
create policy campaigns_select_client on public.campaigns as PERMISSIVE for SELECT to authenticated using ((is_client() AND (company_id = client_company_id()) AND (published_to_client_at IS NOT NULL)));
create policy campaigns_select_internal on public.campaigns as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_ops() OR can_finance()));
create policy campaigns_write on public.campaigns as PERMISSIVE for ALL to authenticated using (can_crm()) with check (can_crm());
create policy cat_select on public.categories as PERMISSIVE for SELECT to authenticated using (is_internal());
create policy cat_write on public.categories as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy categories_public_select on public.categories as PERMISSIVE for SELECT to anon, authenticated using (true);
create policy comments_insert on public.client_comments as PERMISSIVE for INSERT to authenticated with check ((is_client() AND (company_id = client_company_id()) AND (user_id = auth.uid())));
create policy comments_select on public.client_comments as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_ops() OR (is_client() AND (company_id = client_company_id()))));
create policy selections_delete on public.client_product_selections as PERMISSIVE for DELETE to authenticated using ((is_client() AND (user_id = auth.uid()) AND (company_id = client_company_id())));
create policy selections_insert on public.client_product_selections as PERMISSIVE for INSERT to authenticated with check ((is_client() AND (company_id = client_company_id()) AND (user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM campaigns c
  WHERE ((c.id = client_product_selections.campaign_id) AND (c.company_id = client_company_id()) AND (c.published_to_client_at IS NOT NULL))))));
create policy selections_select on public.client_product_selections as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_ops() OR (is_client() AND (company_id = client_company_id()))));
create policy selections_update on public.client_product_selections as PERMISSIVE for UPDATE to authenticated using ((is_client() AND (user_id = auth.uid()) AND (company_id = client_company_id()))) with check ((is_client() AND (user_id = auth.uid()) AND (company_id = client_company_id())));
create policy companies_delete on public.companies as PERMISSIVE for DELETE to authenticated using (is_admin());
create policy companies_select on public.companies as PERMISSIVE for SELECT to public using ((can_management_read() OR can_ops() OR can_finance() OR ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = 'sales'::app_role)))) AND (owner_id = auth.uid())) OR (is_client() AND (id = client_company_id()))));
create policy companies_update on public.companies as PERMISSIVE for UPDATE to public using ((is_admin() OR (can_crm() AND (owner_id = auth.uid())))) with check ((is_admin() OR (can_crm() AND (owner_id = auth.uid()))));
create policy companies_write on public.companies as PERMISSIVE for INSERT to authenticated with check (can_crm());
create policy cpa_select on public.company_product_access as PERMISSIVE for SELECT to public using ((is_internal() OR (company_id = client_company_id())));
create policy cpa_write on public.company_product_access as PERMISSIVE for ALL to public using (is_admin()) with check (is_admin());
create policy contacts_delete on public.contacts as PERMISSIVE for DELETE to public using (is_admin());
create policy contacts_insert on public.contacts as PERMISSIVE for INSERT to public with check ((can_crm() AND (is_admin() OR (company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))))));
create policy contacts_select on public.contacts as PERMISSIVE for SELECT to public using ((can_management_read() OR can_ops() OR can_finance() OR ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = 'sales'::app_role)))) AND (company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid())))) OR (is_client() AND (company_id = client_company_id()))));
create policy contacts_update on public.contacts as PERMISSIVE for UPDATE to public using ((can_crm() AND (is_admin() OR (company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid())))))) with check ((can_crm() AND (is_admin() OR (company_id IN ( SELECT companies.id
   FROM companies
  WHERE (companies.owner_id = auth.uid()))))));
create policy courier_select on public.courier_partners as PERMISSIVE for SELECT to authenticated using ((can_ops() OR is_admin() OR can_management_read()));
create policy courier_write on public.courier_partners as PERMISSIVE for ALL to authenticated using (can_ops()) with check (can_ops());
create policy internal_all_dept_members on public.department_members as PERMISSIVE for ALL to authenticated using ((NOT is_client())) with check ((NOT is_client()));
create policy internal_all_departments on public.departments as PERMISSIVE for ALL to authenticated using ((NOT is_client())) with check ((NOT is_client()));
create policy goals_select on public.goals as PERMISSIVE for SELECT to public using ((can_management_read() OR (owner_id = auth.uid()) OR (owner_id IS NULL)));
create policy goals_write on public.goals as PERMISSIVE for ALL to public using (can_management_read()) with check (can_management_read());
create policy invoices_select on public.invoices as PERMISSIVE for SELECT to authenticated using ((can_finance() OR can_management_read()));
create policy invoices_select_client on public.invoices as PERMISSIVE for SELECT to public using ((is_client() AND (company_id = client_company_id())));
create policy invoices_write on public.invoices as PERMISSIVE for ALL to authenticated using (can_finance()) with check (can_finance());
create policy lead_hist_select on public.lead_stage_history as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_management_read()));
create policy leads_delete on public.leads as PERMISSIVE for DELETE to public using (is_admin());
create policy leads_insert on public.leads as PERMISSIVE for INSERT to public with check ((can_crm() AND (is_admin() OR (owner_id = auth.uid()))));
create policy leads_select on public.leads as PERMISSIVE for SELECT to public using ((can_management_read() OR (can_crm() AND (is_admin() OR (owner_id = auth.uid())))));
create policy leads_update on public.leads as PERMISSIVE for UPDATE to public using ((can_crm() AND (is_admin() OR (owner_id = auth.uid())))) with check ((can_crm() AND (is_admin() OR (owner_id = auth.uid()))));
create policy mockups_select on public.mockups as PERMISSIVE for SELECT to authenticated using ((can_sales() OR can_ops() OR is_admin()));
create policy mockups_select_client on public.mockups as PERMISSIVE for SELECT to public using ((is_client() AND (status = 'shared'::mockup_status) AND ((requirement_id IN ( SELECT requirements.id
   FROM requirements
  WHERE (requirements.company_id = client_company_id()))) OR (order_id IN ( SELECT orders.id
   FROM orders
  WHERE (orders.company_id = client_company_id()))))));
create policy mockups_write on public.mockups as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy notifications_insert_internal on public.notifications as PERMISSIVE for INSERT to authenticated with check ((is_internal() OR is_client()));
create policy notifications_select on public.notifications as PERMISSIVE for SELECT to authenticated using ((((audience = 'internal'::notification_audience) AND is_internal()) OR ((audience = 'client'::notification_audience) AND is_client() AND (company_id = client_company_id()) AND ((user_id IS NULL) OR (user_id = auth.uid())))));
create policy notifications_update on public.notifications as PERMISSIVE for UPDATE to authenticated using ((((audience = 'internal'::notification_audience) AND is_internal()) OR ((audience = 'client'::notification_audience) AND is_client() AND (company_id = client_company_id())))) with check (true);
create policy internal_all_order_assignments on public.order_assignments as PERMISSIVE for ALL to authenticated using ((NOT is_client())) with check ((NOT is_client()));
create policy order_items_select on public.order_items as PERMISSIVE for SELECT to authenticated using ((can_orders_read() OR (EXISTS ( SELECT 1
   FROM orders o
  WHERE ((o.id = order_items.order_id) AND is_client() AND (o.company_id = client_company_id()))))));
create policy order_items_write on public.order_items as PERMISSIVE for ALL to authenticated using (can_orders_write()) with check (can_orders_write());
create policy order_hist_select on public.order_status_history as PERMISSIVE for SELECT to authenticated using (can_orders_read());
create policy orders_delete on public.orders as PERMISSIVE for DELETE to authenticated using (is_admin());
create policy orders_insert on public.orders as PERMISSIVE for INSERT to authenticated with check (has_any_role(ARRAY['admin'::app_role, 'sales'::app_role, 'operations'::app_role]));
create policy orders_select on public.orders as PERMISSIVE for SELECT to public using ((can_management_read() OR can_finance() OR ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = 'sales'::app_role)))) AND ((owner_id = auth.uid()) OR (assigned_to = auth.uid()))) OR ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = auth.uid()) AND (p.role = 'operations'::app_role)))) AND ((assigned_to = auth.uid()) OR (operations_user_id = auth.uid()) OR (current_department_id = ( SELECT profiles.department_id
   FROM profiles
  WHERE (profiles.id = auth.uid()))) OR (EXISTS ( SELECT 1
   FROM order_assignments oa
  WHERE ((oa.order_id = orders.id) AND (oa.assigned_to = auth.uid()))))))));
create policy orders_select_client on public.orders as PERMISSIVE for SELECT to public using ((is_client() AND (company_id = client_company_id())));
create policy orders_update on public.orders as PERMISSIVE for UPDATE to authenticated using (can_orders_write()) with check (can_orders_write());
create policy org_settings_read on public.org_settings as PERMISSIVE for SELECT to authenticated using (is_internal());
create policy org_settings_write on public.org_settings as PERMISSIVE for UPDATE to authenticated using (is_admin()) with check (is_admin());
create policy payables_select on public.payables as PERMISSIVE for SELECT to authenticated using ((can_finance() OR is_admin()));
create policy payables_write on public.payables as PERMISSIVE for ALL to authenticated using (has_any_role(ARRAY['admin'::app_role, 'accounts'::app_role])) with check (has_any_role(ARRAY['admin'::app_role, 'accounts'::app_role]));
create policy payments_select on public.payments as PERMISSIVE for SELECT to authenticated using ((can_finance() OR can_management_read()));
create policy payments_write on public.payments as PERMISSIVE for ALL to authenticated using (can_finance()) with check (can_finance());
create policy print_select on public.printing_vendors as PERMISSIVE for SELECT to authenticated using ((can_ops() OR is_admin() OR can_management_read()));
create policy print_write on public.printing_vendors as PERMISSIVE for ALL to authenticated using (can_ops()) with check (can_ops());
create policy product_images_select_internal on public.product_images as PERMISSIVE for SELECT to authenticated using (is_internal());
create policy product_images_public_select on public.product_images as PERMISSIVE for SELECT to anon, authenticated using ((EXISTS ( SELECT 1
   FROM products p
  WHERE ((p.id = product_images.product_id) AND (p.status = 'active'::product_status) AND (p.catalogue_access = 'all'::text)))));
create policy product_images_write on public.product_images as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy variants_select on public.product_variants as PERMISSIVE for SELECT to authenticated using (is_internal());
create policy variants_write on public.product_variants as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy products_public_catalogue_select on public.products as PERMISSIVE for SELECT to anon, authenticated using (((status = 'active'::product_status) AND (catalogue_access = 'all'::text)));
create policy products_select on public.products as PERMISSIVE for SELECT to public using (is_internal());
create policy products_write on public.products as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy profiles_admin_all on public.profiles as PERMISSIVE for ALL to authenticated using (is_admin()) with check (is_admin());
create policy profiles_select on public.profiles as PERMISSIVE for SELECT to authenticated using ((is_internal() OR (id = auth.uid()) OR (is_client() AND (company_id = client_company_id()) AND (role = ANY (ARRAY['client_admin'::app_role, 'client_user'::app_role])))));
create policy quot_hist_select on public.quotation_history as PERMISSIVE for SELECT to authenticated using ((can_sales() OR can_ops()));
create policy quot_items_select on public.quotation_items as PERMISSIVE for SELECT to authenticated using ((can_sales() OR can_ops() OR can_finance() OR (EXISTS ( SELECT 1
   FROM quotations q
  WHERE ((q.id = quotation_items.quotation_id) AND is_client() AND (q.company_id = client_company_id()) AND (q.status = ANY (ARRAY['sent'::quotation_status, 'viewed'::quotation_status, 'accepted'::quotation_status, 'rejected'::quotation_status, 'expired'::quotation_status])))))));
create policy quot_items_write on public.quotation_items as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy quot_delete on public.quotations as PERMISSIVE for DELETE to public using (is_admin());
create policy quot_insert on public.quotations as PERMISSIVE for INSERT to public with check ((can_sales() AND (is_admin() OR (owner_id = auth.uid()))));
create policy quot_select_client on public.quotations as PERMISSIVE for SELECT to public using ((is_client() AND (company_id = client_company_id()) AND (status = ANY (ARRAY['sent'::quotation_status, 'viewed'::quotation_status, 'accepted'::quotation_status, 'rejected'::quotation_status, 'expired'::quotation_status]))));
create policy quot_select_internal on public.quotations as PERMISSIVE for SELECT to public using ((can_management_read() OR (can_sales() AND (is_admin() OR (owner_id = auth.uid())))));
create policy quot_update on public.quotations as PERMISSIVE for UPDATE to public using ((can_sales() AND (is_admin() OR (owner_id = auth.uid())))) with check ((can_sales() AND (is_admin() OR (owner_id = auth.uid()))));
create policy req_prod_select on public.requirement_products as PERMISSIVE for SELECT to authenticated using ((can_crm() OR can_ops() OR can_management_read()));
create policy req_prod_write on public.requirement_products as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy req_delete on public.requirements as PERMISSIVE for DELETE to public using (is_admin());
create policy req_insert on public.requirements as PERMISSIVE for INSERT to public with check ((can_crm() AND (is_admin() OR (owner_id = auth.uid()))));
create policy req_select on public.requirements as PERMISSIVE for SELECT to public using ((can_management_read() OR (can_crm() AND (is_admin() OR (owner_id = auth.uid()))) OR (is_client() AND (company_id = client_company_id()))));
create policy req_update on public.requirements as PERMISSIVE for UPDATE to public using ((can_crm() AND (is_admin() OR (owner_id = auth.uid())))) with check ((can_crm() AND (is_admin() OR (owner_id = auth.uid()))));
create policy "Admins manage reviews" on public.reviews as PERMISSIVE for ALL to public using (is_admin());
create policy "Internal users view reviews" on public.reviews as PERMISSIVE for SELECT to public using (is_internal());
create policy sample_movements_all on public.sample_movements as PERMISSIVE for ALL to authenticated using (is_internal()) with check (has_any_role(ARRAY['admin'::app_role, 'sales'::app_role, 'operations'::app_role]));
create policy sample_stock_all on public.sample_stock as PERMISSIVE for ALL to authenticated using (is_internal()) with check (has_any_role(ARRAY['admin'::app_role, 'sales'::app_role, 'operations'::app_role]));
create policy subcat_select on public.subcategories as PERMISSIVE for SELECT to authenticated using (is_internal());
create policy subcat_write on public.subcategories as PERMISSIVE for ALL to authenticated using (can_sales()) with check (can_sales());
create policy suppliers_select on public.suppliers as PERMISSIVE for SELECT to authenticated using ((can_ops() OR can_sales() OR can_finance() OR can_management_read()));
create policy suppliers_write on public.suppliers as PERMISSIVE for ALL to authenticated using (can_ops()) with check (can_ops());
create policy tasks_select on public.tasks as PERMISSIVE for SELECT to authenticated using ((is_internal() AND (has_any_role(ARRAY['admin'::app_role, 'management'::app_role]) OR (assigned_to = auth.uid()) OR (created_by = auth.uid()) OR (department_id IN ( SELECT department_members.department_id
   FROM department_members
  WHERE (department_members.user_id = auth.uid()))) OR (department_id = ( SELECT profiles.department_id
   FROM profiles
  WHERE (profiles.id = auth.uid()))))));
create policy tasks_write on public.tasks as PERMISSIVE for ALL to authenticated using ((has_any_role(ARRAY['admin'::app_role, 'operations'::app_role]) OR (assigned_to = auth.uid()) OR (created_by = auth.uid()))) with check ((has_any_role(ARRAY['admin'::app_role, 'operations'::app_role]) OR (assigned_to = auth.uid()) OR (created_by = auth.uid())));

-- ---------------------------------------------------------------------------
-- Storage buckets
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('company-logos', 'company-logos', true, 2097152, array['image/png','image/jpeg','image/webp','image/svg+xml']),
  ('mockups', 'mockups', false, 10485760, array['image/png','image/jpeg','image/webp','application/pdf']),
  ('product-images', 'product-images', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Storage policies
-- ---------------------------------------------------------------------------
drop policy if exists company_logos_internal_delete on storage.objects;
drop policy if exists company_logos_internal_update on storage.objects;
drop policy if exists company_logos_internal_write on storage.objects;
drop policy if exists company_logos_public_read on storage.objects;
drop policy if exists mockups_storage_delete on storage.objects;
drop policy if exists mockups_storage_insert on storage.objects;
drop policy if exists mockups_storage_select on storage.objects;
drop policy if exists product_images_internal_delete on storage.objects;
drop policy if exists product_images_internal_update on storage.objects;
drop policy if exists product_images_internal_write on storage.objects;
drop policy if exists product_images_public_read on storage.objects;

create policy company_logos_internal_delete on storage.objects as PERMISSIVE for DELETE to public using (((bucket_id = 'company-logos'::text) AND is_internal()));
create policy company_logos_internal_update on storage.objects as PERMISSIVE for UPDATE to public using (((bucket_id = 'company-logos'::text) AND is_internal()));
create policy company_logos_internal_write on storage.objects as PERMISSIVE for INSERT to public with check (((bucket_id = 'company-logos'::text) AND is_internal()));
create policy company_logos_public_read on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'company-logos'::text));
create policy mockups_storage_delete on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'mockups'::text) AND (can_sales() OR is_admin())));
create policy mockups_storage_insert on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'mockups'::text) AND can_sales()));
create policy mockups_storage_select on storage.objects as PERMISSIVE for SELECT to authenticated using (((bucket_id = 'mockups'::text) AND (can_sales() OR can_ops() OR is_admin())));
create policy product_images_internal_delete on storage.objects as PERMISSIVE for DELETE to public using (((bucket_id = 'product-images'::text) AND is_internal()));
create policy product_images_internal_update on storage.objects as PERMISSIVE for UPDATE to public using (((bucket_id = 'product-images'::text) AND is_internal()));
create policy product_images_internal_write on storage.objects as PERMISSIVE for INSERT to public with check (((bucket_id = 'product-images'::text) AND is_internal()));
create policy product_images_public_read on storage.objects as PERMISSIVE for SELECT to public using ((bucket_id = 'product-images'::text));


-- ---------------------------------------------------------------------------
-- Portal views
--
-- These are security-definer views: they resolve the caller's company through
-- client_company_id() inside the view body, so a client can only ever read its
-- own rows through them. The client portal reads its catalogue, campaigns,
-- offerings, orders and invoices exclusively through these.
-- ---------------------------------------------------------------------------
create or replace view public.client_products as
 SELECT p.id,
    p.name,
    p.sku,
    p.description,
    p.image_url,
    p.price,
    p.moq,
    p.category_id,
    cat.name AS category_name,
    p.subcategory_id,
    sub.name AS subcategory_name,
    p.brand_id,
    b.name AS brand_name
   FROM products p
     LEFT JOIN categories cat ON cat.id = p.category_id
     LEFT JOIN subcategories sub ON sub.id = p.subcategory_id
     LEFT JOIN brands b ON b.id = p.brand_id
  WHERE p.status = 'active'::product_status AND p.catalogue_access <> 'none'::text AND (p.catalogue_access = 'all'::text OR (EXISTS ( SELECT 1
           FROM company_product_access cpa
          WHERE cpa.product_id = p.id AND cpa.company_id = client_company_id())));

create or replace view public.client_product_variants as
 SELECT v.id, v.product_id, v.colour, v.display_name, v.sort_order, v.extra_price, v.sku
   FROM product_variants v
     JOIN products p ON p.id = v.product_id
  WHERE v.status = 'active' AND p.status = 'active'::product_status AND p.catalogue_access <> 'none'::text AND (p.catalogue_access = 'all'::text OR (EXISTS ( SELECT 1
           FROM company_product_access cpa
          WHERE cpa.product_id = p.id AND cpa.company_id = client_company_id())));

create or replace view public.client_product_images as
 SELECT i.id, i.product_id, i.variant_id, i.image_url, i.sort_order, i.is_primary
   FROM product_images i
     JOIN products p ON p.id = i.product_id
  WHERE p.status = 'active'::product_status AND p.catalogue_access <> 'none'::text AND (p.catalogue_access = 'all'::text OR (EXISTS ( SELECT 1
           FROM company_product_access cpa
          WHERE cpa.product_id = p.id AND cpa.company_id = client_company_id())));

grant select on public.client_product_variants to anon, authenticated;
grant select on public.client_product_images to anon, authenticated;

create or replace view public.portal_campaigns as
 SELECT id,
    name,
    company_id,
    occasion,
    description,
    employee_quantity,
    budget_per_employee,
    total_budget,
    required_delivery_date,
    delivery_locations,
    preferred_categories,
    branding_requirements,
    packaging_requirements,
    custom_requirements,
    status,
    published_to_client_at
   FROM campaigns c
  WHERE published_to_client_at IS NOT NULL AND company_id = client_company_id();

create or replace view public.portal_catalogue with (security_invoker=false) as
 SELECT p.id,
    p.name,
    p.description,
    p.price,
    p.moq,
    p.image_url,
    p.status,
    p.category_id,
    p.brand_id,
    c.name AS category_name,
    b.name AS brand_name
   FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
  WHERE p.status = 'active'::product_status AND client_company_id() IS NOT NULL AND (p.catalogue_access = 'all'::text OR p.catalogue_access = 'selected'::text AND (EXISTS ( SELECT 1
           FROM company_product_access a
          WHERE a.product_id = p.id AND a.company_id = client_company_id())));

create or replace view public.portal_invoices with (security_invoker=false) as
 SELECT i.id,
    i.invoice_number,
    i.company_id,
    i.amount,
    i.status,
    i.due_date,
    i.invoice_date,
    o.order_number
   FROM invoices i
     LEFT JOIN orders o ON o.id = i.order_id
  WHERE i.company_id = client_company_id() OR is_internal();

create or replace view public.portal_offerings as
 SELECT cp.id,
    cp.campaign_id,
    cp.display_name,
    cp.client_description,
    cp.client_image_url,
    cp.selling_price,
    cp.discount_percent,
    cp.quantity_limit,
    cp.moq,
    cp.personalization_options,
    cp.variant_availability,
    cp.estimated_delivery,
    cp.client_specs,
    cp.display_order,
    cp.published_at,
    c.company_id,
    c.name AS campaign_name,
    c.employee_quantity,
    c.budget_per_employee,
    c.total_budget
   FROM campaign_products cp
     JOIN campaigns c ON c.id = cp.campaign_id
  WHERE cp.visibility = 'published'::offering_visibility AND c.published_to_client_at IS NOT NULL AND c.company_id = client_company_id();

create or replace view public.portal_orders with (security_invoker=false) as
 SELECT id,
    order_number,
    company_id,
    status,
    order_value,
    expected_delivery_date,
    actual_delivery_date,
    created_at,
    tracking_number,
    dispatch_date
   FROM orders
  WHERE company_id = client_company_id() OR is_internal();

-- Client responses to catalogues (migration 20261041). Written only by the application's server code (service role).
create table if not exists public.catalogue_responses (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null,
  status text not null default 'submitted' check (status in ('submitted', 'processed')),
  comment text check (comment is null or char_length(comment) <= 2000),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  revision integer not null default 1 check (revision >= 1),
  submitted_at timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references public.profiles(id) on delete set null,
  requirement_id uuid references public.requirements(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists catalogue_responses_one_open on public.catalogue_responses (campaign_id, company_id) where status = 'submitted';
create index if not exists catalogue_responses_company_idx on public.catalogue_responses (company_id, status);
create index if not exists catalogue_responses_campaign_idx on public.catalogue_responses (campaign_id, status);
create unique index if not exists catalogue_responses_one_per_requirement on public.catalogue_responses (requirement_id) where requirement_id is not null;
alter table public.catalogue_responses enable row level security;
drop policy if exists catalogue_responses_select_internal on public.catalogue_responses;
create policy catalogue_responses_select_internal on public.catalogue_responses for select using (can_crm() or can_ops() or can_finance() or can_management_read());
drop policy if exists catalogue_responses_select_client on public.catalogue_responses;
create policy catalogue_responses_select_client on public.catalogue_responses for select using (is_client() and company_id = client_company_id());
drop trigger if exists set_updated_at_catalogue_responses on public.catalogue_responses;
create trigger set_updated_at_catalogue_responses before update on public.catalogue_responses for each row execute function public.set_updated_at();

grant all on all tables in schema public to anon, authenticated, service_role;
revoke all on table public.catalogue_responses from anon;
revoke insert, update, delete, truncate on table public.catalogue_responses from authenticated;

-- ---------------------------------------------------------------------------
-- Organisation settings row
-- ---------------------------------------------------------------------------
insert into public.org_settings (id, organisation_name, default_tax_percent, currency)
values (1, 'Robust Gifting', 18, 'INR')
on conflict (id) do nothing;

-- ======================================================================
-- FOLDED MIGRATIONS (regenerated 2026-11-03): every migration not in the baseline above,
-- in apply order. All are idempotent. Verified to load on a clean DB (PGlite).
-- 20261103_* files are NOT APPLIED to the live database.
-- ======================================================================

-- >>> migrations/20260903_client_catalogue_access.sql
-- Personalised client catalogue.
--
-- Model (reusing what already exists, no parallel system):
--   * public.products                -- single product master, one row per product, SKU unique
--   * products.catalogue_access      -- 'all' | 'selected' | 'none'  (client discovery)
--   * public.company_product_access  -- which companies see a 'selected' product
--   * public.campaign_products       -- unchanged: campaign-specific curated offerings
--
-- Products are never cloned per client. Visibility governs FUTURE discovery only;
-- quotations and orders keep their own product references so history is unaffected.

-- 1. Constrain catalogue_access to the three supported states.
alter table public.products
  drop constraint if exists products_catalogue_access_check;

alter table public.products
  add constraint products_catalogue_access_check
  check (catalogue_access in ('all', 'selected', 'none'));

-- 2. Keep SKUs case-consistent so uniqueness cannot be dodged by casing.
--    (products_sku_unique already exists; this only normalises stored values.)
update public.products
set sku = upper(btrim(sku))
where sku is distinct from upper(btrim(sku));

-- 3. Speed up catalogue browsing on a large product pool.
create index if not exists products_catalogue_browse_idx
  on public.products (status, catalogue_access);

create index if not exists products_name_lower_idx
  on public.products (lower(name));

-- 4. Client-facing catalogue view.
--
--    This view is the security boundary for client product discovery. It runs with
--    definer rights (so it is not blocked by the internal-only RLS policy on
--    products) and applies its own filter based on the caller's company, resolved
--    server-side from auth.uid() via client_company_id().
--
--    Only client-safe columns are exposed. supplier_id, supplier_cost,
--    internal_margin, internal_notes, catalogue_access, visibility and status are
--    deliberately omitted so they cannot leak through column selection.
--    Category/brand names are resolved inside the view because those tables are
--    internal-only under RLS; this avoids opening them up to client accounts.
drop view if exists public.client_products;

create view public.client_products as
select
  p.id,
  p.name,
  p.sku,
  p.description,
  p.image_url,
  p.price,
  p.moq,
  p.category_id,
  cat.name as category_name,
  p.subcategory_id,
  sub.name as subcategory_name,
  p.brand_id,
  b.name as brand_name
from public.products p
left join public.categories cat on cat.id = p.category_id
left join public.subcategories sub on sub.id = p.subcategory_id
left join public.brands b on b.id = p.brand_id
where p.status = 'active'
  and p.catalogue_access <> 'none'
  and (
    p.catalogue_access = 'all'
    or exists (
      select 1
      from public.company_product_access cpa
      where cpa.product_id = p.id
        and cpa.company_id = public.client_company_id()
    )
  );

comment on view public.client_products is
  'Client-safe catalogue. Filters by the caller''s company via client_company_id(); exposes no internal cost, supplier or visibility columns.';

revoke all on public.client_products from anon;
grant select on public.client_products to authenticated;

-- 5. Audit catalogue visibility changes (reuses the existing write_audit trigger,
--    which records previous_value/new_value, user and timestamp into audit_logs).
drop trigger if exists audit_products on public.products;
create trigger audit_products
  after insert or update or delete on public.products
  for each row execute function public.write_audit();

--    company_product_access has a composite primary key and no `id` column, so it
--    needs its own trigger function rather than the generic write_audit().
create or replace function public.write_catalogue_access_audit()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_row public.company_product_access;
  v_sku text;
begin
  if tg_op = 'DELETE' then
    v_row := old;
  else
    v_row := new;
  end if;

  select sku into v_sku from public.products where id = v_row.product_id;

  insert into public.audit_logs (user_id, action, entity, entity_id, previous_value, new_value)
  values (
    auth.uid(),
    case when tg_op = 'INSERT' then 'catalogue_client_added' else 'catalogue_client_removed' end,
    'company_product_access',
    v_row.product_id,
    case when tg_op = 'DELETE'
      then jsonb_build_object('company_id', old.company_id, 'product_id', old.product_id, 'sku', v_sku)
    end,
    case when tg_op = 'INSERT'
      then jsonb_build_object('company_id', new.company_id, 'product_id', new.product_id, 'sku', v_sku)
    end
  );
  return v_row;
end;
$$;

drop trigger if exists audit_company_product_access on public.company_product_access;
create trigger audit_company_product_access
  after insert or delete on public.company_product_access
  for each row execute function public.write_catalogue_access_audit();

-- >>> migrations/20260903_operational_crm_control_center.sql
-- Applied remotely via Supabase MCP on 2026-09-03
-- Applied to the Robust Gifting Supabase project
-- Adds quality department, orders.campaign_id, client order/invoice RLS,
-- stage history on advance_order_stage, and operational indexes.
-- Data was not reset.

-- >>> migrations/20260903_prevent_lead_hot_downgrade.sql
-- Prevent Hot/Client leads from moving back to Cold/Warm.
-- Applied remotely 2026-09-03.

CREATE OR REPLACE FUNCTION public.prevent_lead_hot_downgrade()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE rank_old int; rank_new int;
BEGIN
  rank_old := CASE OLD.stage
    WHEN 'cold' THEN 0 WHEN 'warm' THEN 1 WHEN 'hot' THEN 2
    WHEN 'client' THEN 3 WHEN 'regular_client' THEN 4 ELSE 0 END;
  rank_new := CASE NEW.stage
    WHEN 'cold' THEN 0 WHEN 'warm' THEN 1 WHEN 'hot' THEN 2
    WHEN 'client' THEN 3 WHEN 'regular_client' THEN 4 ELSE 0 END;
  IF rank_old >= 2 AND rank_new < 2 THEN
    RAISE EXCEPTION 'Hot or converted leads cannot move back to cold/warm';
  END IF;
  RETURN NEW;
END;
$$;

-- >>> migrations/20260903_product_images_bucket.sql
-- Product images live in a public storage bucket so the same URL can be
-- shown in the internal CRM and the client catalogue. Write access stays
-- internal-only; clients never upload.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS product_images_public_read ON storage.objects;
CREATE POLICY product_images_public_read
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS product_images_internal_write ON storage.objects;
CREATE POLICY product_images_internal_write
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'product-images' AND public.is_internal());

DROP POLICY IF EXISTS product_images_internal_update ON storage.objects;
CREATE POLICY product_images_internal_update
  ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'product-images' AND public.is_internal());

DROP POLICY IF EXISTS product_images_internal_delete ON storage.objects;
CREATE POLICY product_images_internal_delete
  ON storage.objects
  FOR DELETE
  USING (bucket_id = 'product-images' AND public.is_internal());

-- >>> migrations/20260903_sample_team_and_client_mockups.sql
-- Applied remotely. Do not re-run against production if already present.
-- 1) sample_stock.with_team for "With Team" sample location.
-- 2) Clients may SELECT mockups with status = shared for their company.

ALTER TABLE public.sample_stock
  ADD COLUMN IF NOT EXISTS with_team integer NOT NULL DEFAULT 0;

DROP POLICY IF EXISTS mockups_select_client ON public.mockups;
CREATE POLICY mockups_select_client ON public.mockups
FOR SELECT
USING (
  is_client()
  AND status = 'shared'
  AND (
    (requirement_id IN (SELECT id FROM public.requirements WHERE company_id = client_company_id()))
    OR (order_id IN (SELECT id FROM public.orders WHERE company_id = client_company_id()))
  )
);

-- >>> migrations/20260907_product_category_taxonomy.sql
-- Reuse existing categories: rename matching rows, add missing names, recategorize only clearly wrong products.
-- Watches is preserved because Premium analog watch already has a valid category.

UPDATE public.categories SET name = 'Bags & Travel' WHERE name = 'Bags';
UPDATE public.categories SET name = 'Tech & Electronics' WHERE name = 'Tech accessories';
UPDATE public.categories SET name = 'Desk & Stationery' WHERE name = 'Stationery';
UPDATE public.categories SET name = 'Welcome Kits' WHERE name = 'Welcome kits';

INSERT INTO public.categories (name)
SELECT v.name
FROM (VALUES
  ('Hampers & Gift Sets'),
  ('Eco-Friendly Gifts'),
  ('Home & Lifestyle'),
  ('Awards & Recognition'),
  ('Other')
) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.name = v.name);

UPDATE public.products
SET category_id = (SELECT id FROM public.categories WHERE name = 'Hampers & Gift Sets' LIMIT 1)
WHERE name IN ('Corporate gift hamper', 'Festival hamper crate')
  AND category_id = (SELECT id FROM public.categories WHERE name = 'Welcome Kits' LIMIT 1);

UPDATE public.products
SET category_id = (SELECT id FROM public.categories WHERE name = 'Eco-Friendly Gifts' LIMIT 1)
WHERE name = 'Recycled tote'
  AND category_id = (SELECT id FROM public.categories WHERE name = 'Welcome Kits' LIMIT 1);

UPDATE public.products
SET category_id = (SELECT id FROM public.categories WHERE name = 'Awards & Recognition' LIMIT 1)
WHERE name = 'Silver coin keepsake'
  AND category_id = (SELECT id FROM public.categories WHERE name = 'Welcome Kits' LIMIT 1);

-- >>> migrations/20260909_convert_order_active_catalogue_only.sql
-- Only copy active catalogue products when converting an accepted quotation to an order.
create or replace function public.convert_quotation_to_order(p_quotation_id uuid)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  q public.quotations%rowtype;
  v_order_id uuid;
  v_ops uuid;
  v_cost numeric := 0;
  v_item_count integer := 0;
begin
  if not public.has_any_role(array['admin','sales','operations']::public.app_role[]) then
    raise exception 'Not permitted to convert quotations';
  end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status <> 'accepted' then raise exception 'Only accepted quotations can become orders'; end if;
  if exists (select 1 from public.orders where quotation_id = q.id) then
    select id into v_order_id from public.orders where quotation_id = q.id;
    return v_order_id;
  end if;

  select count(*) into v_item_count
  from public.quotation_items qi
  join public.products p on p.id = qi.product_id
  where qi.quotation_id = q.id
    and p.status = 'active'
    and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_item_count = 0 then
    raise exception 'Quotation has no active catalogue products to convert';
  end if;

  select id into v_ops from public.departments where slug = 'operations';
  select coalesce(sum(coalesce(p.supplier_cost, p.price * 0.62) * qi.quantity), 0) into v_cost
  from public.quotation_items qi
  join public.products p on p.id = qi.product_id
  where qi.quotation_id = q.id
    and p.status = 'active'
    and coalesce(p.catalogue_access, 'all') <> 'none';

  insert into public.orders (
    order_number, company_id, contact_id, quotation_id, requirement_id, owner_id,
    order_value, expected_delivery_date, status, current_department_id, next_action,
    product_cost, total_cost, gross_profit, campaign_id
  ) values (
    public.next_order_number(), q.company_id, q.contact_id, q.id, q.requirement_id, q.owner_id,
    q.total, current_date + 21, 'created', v_ops, 'Confirm PO and assign operations',
    v_cost, v_cost, q.total - v_cost, q.campaign_id
  ) returning id into v_order_id;

  insert into public.order_items (order_id, product_id, description, quantity, unit_price, line_total)
  select v_order_id, qi.product_id, coalesce(qi.description, p.name), qi.quantity, qi.unit_price, round(qi.quantity * qi.unit_price, 2)
  from public.quotation_items qi
  join public.products p on p.id = qi.product_id
  where qi.quotation_id = q.id
    and p.status = 'active'
    and coalesce(p.catalogue_access, 'all') <> 'none';

  insert into public.order_assignments (order_id, department_id, assigned_by, note)
  values (v_order_id, v_ops, auth.uid(), 'Order received from accepted quotation');
  insert into public.tasks (title, order_id, department_id, created_by, due_at, description)
  values ('Confirm order and assign operations', v_order_id, v_ops, auth.uid(), current_date + 1, 'New order from quotation');

  if q.requirement_id is not null then
    update public.requirements set status = 'won' where id = q.requirement_id;
  end if;
  if q.campaign_id is not null then
    update public.campaigns set status = 'order_ready' where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, 'order_created', jsonb_build_object('order_id', v_order_id));
  end if;
  perform public.notify_users('internal', q.company_id, 'New order from accepted quotation', '', '/orders/' || v_order_id::text);
  perform public.notify_users('client', q.company_id, 'Your order is confirmed', 'We have started fulfilment.', '/portal/orders');
  return v_order_id;
end;
$function$;

-- >>> migrations/20260919_product_images_and_variants.sql
-- Product multi-image + colour variant support.
-- Purely additive: no existing column, table or row is changed or removed.
-- Safe to run against the live project as-is.

-- ---------------------------------------------------------------------------
-- product_variants: metadata needed to manage variants after creation.
-- ---------------------------------------------------------------------------
alter table public.product_variants add column if not exists display_name text;
alter table public.product_variants add column if not exists status text not null default 'active';
alter table public.product_variants add column if not exists sort_order integer not null default 0;

-- ---------------------------------------------------------------------------
-- product_images: multiple photos per product, optionally scoped to one colour
-- variant. variant_id = null means "shown regardless of colour" (also used by
-- products that have no variants at all).
-- ---------------------------------------------------------------------------
create table if not exists public.product_images (
  id uuid default gen_random_uuid() not null primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  image_url text not null,
  storage_path text,
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  alt_text text,
  created_at timestamp with time zone default now() not null
);

create index if not exists product_images_product_id_idx on public.product_images (product_id);
create index if not exists product_images_variant_id_idx on public.product_images (variant_id);

alter table public.product_images enable row level security;

drop policy if exists product_images_select_internal on public.product_images;
drop policy if exists product_images_public_select on public.product_images;
drop policy if exists product_images_write on public.product_images;

-- Mirrors variants_select on product_variants.
create policy product_images_select_internal on public.product_images
  as permissive for select to authenticated using (is_internal());

-- Mirrors products_public_catalogue_select on products.
create policy product_images_public_select on public.product_images
  as permissive for select to anon, authenticated using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
        and p.status = 'active'::product_status
        and p.catalogue_access = 'all'::text
    )
  );

-- Mirrors variants_write on product_variants.
create policy product_images_write on public.product_images
  as permissive for all to authenticated using (can_sales()) with check (can_sales());

-- ---------------------------------------------------------------------------
-- Portal (logged-in client) visibility. client_products already resolves the
-- caller's own catalogue access (including "selected companies") by running
-- as a definer view rather than through direct RLS on `products`; these two
-- views extend that exact same pattern to variants and images so the client
-- portal can show colour/gallery data for the products it can already see.
-- ---------------------------------------------------------------------------
create or replace view public.client_product_variants as
select v.id, v.product_id, v.colour, v.display_name, v.sort_order, v.extra_price, v.sku
from public.product_variants v
join public.products p on p.id = v.product_id
where v.status = 'active'
  and p.status = 'active'::product_status
  and p.catalogue_access <> 'none'::text
  and (
    p.catalogue_access = 'all'::text
    or exists (
      select 1 from public.company_product_access cpa
      where cpa.product_id = p.id and cpa.company_id = client_company_id()
    )
  );

create or replace view public.client_product_images as
select i.id, i.product_id, i.variant_id, i.image_url, i.sort_order, i.is_primary
from public.product_images i
join public.products p on p.id = i.product_id
where p.status = 'active'::product_status
  and p.catalogue_access <> 'none'::text
  and (
    p.catalogue_access = 'all'::text
    or exists (
      select 1 from public.company_product_access cpa
      where cpa.product_id = p.id and cpa.company_id = client_company_id()
    )
  );

grant select on public.client_product_variants to anon, authenticated;
grant select on public.client_product_images to anon, authenticated;

-- >>> migrations/20260922_client_products_completeness_gate.sql
-- Close a gap found in production: an incomplete product (missing price,
-- photo, category or name) reached the logged-in client portal because
-- client_products only checked status/catalogue_access, not completeness.
-- This mirrors the same gate added to the public storefront queries in
-- src/lib/catalogue/products.ts (isCatalogueReady()) so both surfaces agree
-- on what counts as sellable, regardless of how a bad row got into products.

drop view if exists public.client_products;

create view public.client_products as
select
  p.id,
  p.name,
  p.sku,
  p.description,
  p.image_url,
  p.price,
  p.moq,
  p.category_id,
  cat.name as category_name,
  p.subcategory_id,
  sub.name as subcategory_name,
  p.brand_id,
  b.name as brand_name
from public.products p
left join public.categories cat on cat.id = p.category_id
left join public.subcategories sub on sub.id = p.subcategory_id
left join public.brands b on b.id = p.brand_id
where p.status = 'active'
  and p.catalogue_access <> 'none'
  and p.price is not null
  and p.price > 0
  and p.image_url is not null
  and btrim(p.image_url) <> ''
  and p.name is not null
  and btrim(p.name) <> ''
  and cat.name is not null
  and (
    p.catalogue_access = 'all'
    or exists (
      select 1
      from public.company_product_access cpa
      where cpa.product_id = p.id
        and cpa.company_id = public.client_company_id()
    )
  );

comment on view public.client_products is
  'Client-safe catalogue. Filters by the caller''s company via client_company_id(); exposes no internal cost, supplier or visibility columns. Also requires price>0, image_url, name and category to be present — an incomplete row is never shown to a client.';

revoke all on public.client_products from anon;
grant select on public.client_products to authenticated;

-- >>> migrations/20260923_b2b_interest_and_sample_requests.sql
-- B2B persistent Interest List + customer-facing Sample Request ticket.
--
-- Purely additive: no existing table, column or row is changed or removed.
--
-- Why new tables instead of reusing client_product_selections / sample_movements:
--   * client_product_selections is scoped to a campaign_id + campaign_product_id
--     (a sales-curated, per-company offering list that must be published first).
--     The portal's general "browse my whole assigned catalogue" page has no
--     campaign at all, so that table structurally cannot represent "I'm
--     interested in this catalogue product" the way the client wants.
--   * sample_movements is a completed-fact inventory ledger (from_holder/
--     to_holder), written only by staff, with no draft/pending/status concept
--     and RLS that blocks any client access outright. A customer-initiated,
--     reviewable request needs its own status field, which that table has no
--     room for without changing its meaning for existing internal reporting.
--
-- Both new tables mirror the exact RLS pattern already used everywhere else
-- for client-facing rows: is_client() AND company_id = client_company_id().
-- A fulfilled sample_requests row links to the sample_movements row staff
-- actually created (fulfilled_via_movement_id), so the existing Samples page
-- stays the single source of truth for real stock movement.

-- ---------------------------------------------------------------------------
-- company_product_interests: persistent, DB-backed B2B "Interest List".
-- Replaces the browser-localStorage-only catalogue-shortlist for portal use.
-- ---------------------------------------------------------------------------
create table if not exists public.company_product_interests (
  id uuid default gen_random_uuid() not null primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  quantity integer,
  notes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create index if not exists company_product_interests_company_idx
  on public.company_product_interests (company_id);
create index if not exists company_product_interests_product_idx
  on public.company_product_interests (product_id);

alter table public.company_product_interests enable row level security;

drop policy if exists interests_select on public.company_product_interests;
drop policy if exists interests_insert on public.company_product_interests;
drop policy if exists interests_update on public.company_product_interests;
drop policy if exists interests_delete on public.company_product_interests;
drop policy if exists interests_admin_write on public.company_product_interests;

create policy interests_select on public.company_product_interests
  as permissive for select to authenticated
  using (is_internal() or (is_client() and company_id = client_company_id()));

create policy interests_insert on public.company_product_interests
  as permissive for insert to authenticated
  with check (is_client() and company_id = client_company_id() and user_id = auth.uid());

create policy interests_update on public.company_product_interests
  as permissive for update to authenticated
  using (is_client() and company_id = client_company_id() and user_id = auth.uid())
  with check (is_client() and company_id = client_company_id() and user_id = auth.uid());

create policy interests_delete on public.company_product_interests
  as permissive for delete to authenticated
  using (is_client() and company_id = client_company_id() and user_id = auth.uid());

create policy interests_admin_write on public.company_product_interests
  as permissive for all to authenticated
  using (is_admin()) with check (is_admin());

drop trigger if exists set_updated_at_company_product_interests on public.company_product_interests;
create trigger set_updated_at_company_product_interests
  before update on public.company_product_interests
  for each row execute function public.set_updated_at();

drop trigger if exists audit_company_product_interests on public.company_product_interests;
create trigger audit_company_product_interests
  after insert or update or delete on public.company_product_interests
  for each row execute function public.write_audit();

-- ---------------------------------------------------------------------------
-- sample_requests: customer-facing request ticket with a status, reviewed by
-- staff on the existing internal Samples page. Fulfilling a request re-uses
-- the existing sendSampleToClient/moveSample action, which writes the real
-- sample_movements row this table then links back to.
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.sample_request_status as enum ('pending', 'approved', 'shipped', 'rejected');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.sample_requests (
  id uuid default gen_random_uuid() not null primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  requested_by uuid references public.profiles(id) on delete set null,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  quantity integer default 1 not null,
  notes text,
  status public.sample_request_status default 'pending' not null,
  requested_date date,
  assigned_to uuid references public.profiles(id) on delete set null,
  fulfilled_via_movement_id uuid references public.sample_movements(id) on delete set null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create index if not exists sample_requests_company_idx on public.sample_requests (company_id);
create index if not exists sample_requests_status_idx on public.sample_requests (status);

alter table public.sample_requests enable row level security;

drop policy if exists sample_requests_select on public.sample_requests;
drop policy if exists sample_requests_insert on public.sample_requests;
drop policy if exists sample_requests_update on public.sample_requests;
drop policy if exists sample_requests_delete on public.sample_requests;

create policy sample_requests_select on public.sample_requests
  as permissive for select to authenticated
  using (is_internal() or (is_client() and company_id = client_company_id()));

create policy sample_requests_insert on public.sample_requests
  as permissive for insert to authenticated
  with check (is_client() and company_id = client_company_id() and requested_by = auth.uid());

create policy sample_requests_update on public.sample_requests
  as permissive for update to authenticated
  using (has_any_role(array['admin'::app_role, 'sales'::app_role, 'operations'::app_role]))
  with check (has_any_role(array['admin'::app_role, 'sales'::app_role, 'operations'::app_role]));

create policy sample_requests_delete on public.sample_requests
  as permissive for delete to authenticated
  using (is_admin());

drop trigger if exists set_updated_at_sample_requests on public.sample_requests;
create trigger set_updated_at_sample_requests
  before update on public.sample_requests
  for each row execute function public.set_updated_at();

drop trigger if exists audit_sample_requests on public.sample_requests;
create trigger audit_sample_requests
  after insert or update or delete on public.sample_requests
  for each row execute function public.write_audit();

-- >>> migrations/20260924_companies_internal_staff_read.sql
-- Fix: sample_requests_select already grants ALL internal staff (is_internal())
-- read access regardless of company ownership, and /crm/samples lists every
-- pending/approved request with no owner filter — but companies_select only
-- let a 'sales' role read companies they personally own, so the joined
-- company:companies(name) came back null for any request from a company the
-- viewing rep didn't own, showing "—" instead of the company name in the CRM.
-- Bring companies_select in line with the already-broad sample_requests policy.
drop policy if exists companies_select on public.companies;

create policy companies_select on public.companies
for select
using (
  is_internal()
  or (is_client() and id = client_company_id())
);

-- >>> migrations/20260924_order_customizations_bucket.sql
-- Storage bucket for customer-uploaded customization artwork (logo uploads
-- at checkout). Unlike product-images, this is NOT a public bucket — it's
-- customer-uploaded content tied to an order, readable by internal staff
-- only. Uploads happen server-side via the service-role admin client (the
-- same pattern src/app/cart/actions.ts already uses for anonymous guest
-- checkout — there is no Supabase Auth session to authorize an INSERT
-- policy against), so no public write policy is needed; the INSERT policy
-- below is a defense-in-depth mirror of the read policy in case anything
-- ever uploads via a session client instead.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'order-customizations',
  'order-customizations',
  false,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS order_customizations_internal_read ON storage.objects;
CREATE POLICY order_customizations_internal_read
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'order-customizations' AND public.is_internal());

DROP POLICY IF EXISTS order_customizations_internal_write ON storage.objects;
CREATE POLICY order_customizations_internal_write
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'order-customizations' AND public.is_internal());

-- >>> migrations/20260924_storefront_checkout_and_payments.sql
-- B2C storefront checkout + payment pipeline (PayU-ready, demo-first).
--
-- Purely additive: no existing table, column, row, or RLS policy is changed
-- or removed.
--
-- Why new tables instead of the existing orders/order_items/payments:
--   * orders/order_items model an internal B2B fulfilment pipeline (cost,
--     supplier, printing vendor, courier, department routing) and its RLS
--     requires an authenticated admin/sales/operations session to INSERT —
--     an anonymous guest checkout has no such session at all.
--   * payments is scoped to invoice_id (accounts-receivable reconciliation
--     against a CRM invoice) with payment_method limited to manual methods
--     (bank_transfer/cheque/upi/card/cash) and zero client-facing RLS access
--     — there is no room in it for a gateway transaction id, hash, or
--     verification metadata without changing what it means for existing
--     internal reporting.
--
-- Instead: a checkout/payment is captured here, written exclusively via the
-- service-role admin client (the same pattern src/app/cart/actions.ts and
-- src/app/request-quote/actions.ts already use for anonymous public forms —
-- there is no auth.uid() to satisfy the internal tables' RLS at all). Once a
-- payment is verified server-side, a REAL row is created in the existing
-- orders/order_items tables so fulfilment staff keep using the exact same
-- CRM pipeline they already do for every other order.

-- ---------------------------------------------------------------------------
-- Product customization (per-product, a fixed toggleable set of fields —
-- not a generic form-builder). Additive columns, default off for every
-- existing product.
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists customization_enabled boolean not null default false;

alter table public.products
  add column if not exists customization_fields text[];

-- ---------------------------------------------------------------------------
-- Variant + customization on order_items — the existing table has neither,
-- so today's orders cannot record which colour or personalisation a B2C
-- customer chose. Both nullable/additive; every existing order_items row is
-- unaffected.
-- ---------------------------------------------------------------------------
alter table public.order_items
  add column if not exists variant_id uuid references public.product_variants(id) on delete set null;

alter table public.order_items
  add column if not exists customization jsonb;

do $$ begin
  create type public.storefront_payment_status as enum ('pending', 'processing', 'paid', 'failed', 'cancelled', 'refunded');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.storefront_checkout_status as enum ('draft', 'awaiting_payment', 'paid', 'failed', 'cancelled');
exception
  when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- storefront_checkouts: one row per checkout attempt from /cart onward.
-- ---------------------------------------------------------------------------
create table if not exists public.storefront_checkouts (
  id uuid default gen_random_uuid() not null primary key,
  status public.storefront_checkout_status default 'draft' not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  delivery_address_line text not null,
  delivery_city text not null,
  delivery_state text,
  delivery_postal_code text,
  delivery_country text default 'India' not null,
  subtotal numeric not null default 0,
  tax_amount numeric not null default 0,
  delivery_charge numeric not null default 0,
  total_amount numeric not null default 0,
  company_id uuid references public.companies(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table if not exists public.storefront_checkout_items (
  id uuid default gen_random_uuid() not null primary key,
  checkout_id uuid not null references public.storefront_checkouts(id) on delete cascade,
  product_id uuid not null references public.products(id),
  variant_id uuid references public.product_variants(id),
  quantity integer not null,
  unit_price numeric not null,
  line_total numeric not null,
  customization jsonb,
  customization_file_path text,
  created_at timestamp with time zone default now() not null
);

create index if not exists storefront_checkout_items_checkout_idx on public.storefront_checkout_items (checkout_id);

-- ---------------------------------------------------------------------------
-- storefront_payments: one row per payment ATTEMPT (a checkout can have more
-- than one if an earlier attempt failed/was cancelled and the customer tried
-- again). provider_txn_id is the idempotency anchor — the PayU callback and
-- the Verify Payment API reconciliation both key off it, and it is unique so
-- a duplicate callback can never double-process the same attempt.
-- ---------------------------------------------------------------------------
create table if not exists public.storefront_payments (
  id uuid default gen_random_uuid() not null primary key,
  checkout_id uuid not null references public.storefront_checkouts(id) on delete cascade,
  provider text not null,
  provider_txn_id text not null,
  provider_reference text,
  status public.storefront_payment_status default 'pending' not null,
  amount numeric not null,
  currency text default 'INR' not null,
  failure_reason text,
  raw_response jsonb,
  verified_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  constraint storefront_payments_provider_txn_id_key unique (provider_txn_id)
);

create index if not exists storefront_payments_checkout_idx on public.storefront_payments (checkout_id);

-- RLS: enabled with no permissive policies at all. Every read/write goes
-- through server actions and the PayU callback route using the service-role
-- admin client (there is no Supabase Auth session for an anonymous shopper
-- to authorize against), exactly like the existing public cart/quote forms.
alter table public.storefront_checkouts enable row level security;
alter table public.storefront_checkout_items enable row level security;
alter table public.storefront_payments enable row level security;

drop trigger if exists set_updated_at_storefront_checkouts on public.storefront_checkouts;
create trigger set_updated_at_storefront_checkouts
  before update on public.storefront_checkouts
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at_storefront_payments on public.storefront_payments;
create trigger set_updated_at_storefront_payments
  before update on public.storefront_payments
  for each row execute function public.set_updated_at();

-- >>> migrations/20260925_product_image_content_hash.sql
-- Lets the CSV importer detect "this exact image content is already in
-- Storage" before uploading, instead of writing a fresh copy every time the
-- same photo is referenced by multiple rows/variants/imports.
alter table public.product_images
  add column if not exists content_hash text;

create index if not exists product_images_content_hash_idx
  on public.product_images (content_hash)
  where content_hash is not null;

-- >>> migrations/20260925_supplier_architecture_and_permissions.sql
-- Phase 2: multi-supplier architecture + granular internal permissions.
-- Additive only - no existing column/table is dropped or renamed.
-- Run this once in the Supabase SQL editor (project zrfetfibatcuvwogyvjn) before
-- the new /crm/suppliers, product-supplier mapping, or order procurement UI
-- will function - they read/write these tables directly.

-- ---------------------------------------------------------------------------
-- 1. Extend the existing suppliers master with the fields Phase 2 needs.
--    is_active is kept in sync with the new `status` column via trigger so
--    every existing query that still reads is_active keeps working.
-- ---------------------------------------------------------------------------
alter table public.suppliers
  add column if not exists supplier_code text,
  add column if not exists legal_name text,
  add column if not exists address text,
  add column if not exists state text,
  add column if not exists country text default 'India',
  add column if not exists gst_number text,
  add column if not exists payment_terms text,
  add column if not exists lead_time_days integer,
  add column if not exists moq integer,
  add column if not exists status text default 'active' not null;

do $$ begin
  alter table public.suppliers add constraint suppliers_status_check check (status in ('active','inactive','blocked'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.suppliers add constraint suppliers_supplier_code_key unique (supplier_code);
exception when duplicate_object then null; end $$;

update public.suppliers set status = case when is_active then 'active' else 'inactive' end;

create or replace function public.sync_supplier_is_active()
returns trigger
language plpgsql
as $$
begin
  new.is_active := (new.status = 'active');
  return new;
end;
$$;

drop trigger if exists suppliers_sync_is_active on public.suppliers;
create trigger suppliers_sync_is_active
  before insert or update of status on public.suppliers
  for each row execute function public.sync_supplier_is_active();

-- ---------------------------------------------------------------------------
-- 2. product_suppliers: the actual many-to-many. A product may have several
--    suppliers; a mapping may optionally be scoped to one variant instead of
--    the whole product.
-- ---------------------------------------------------------------------------
create table if not exists public.product_suppliers (
  id uuid default gen_random_uuid() primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  supplier_sku text,
  supplier_product_name text,
  supplier_cost numeric(12,2),
  moq integer,
  lead_time_days integer,
  is_preferred boolean default false not null,
  status text default 'active' not null,
  notes text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

do $$ begin
  alter table public.product_suppliers add constraint product_suppliers_cost_check check (supplier_cost is null or supplier_cost >= 0);
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.product_suppliers add constraint product_suppliers_status_check check (status in ('active','inactive'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table public.product_suppliers add constraint product_suppliers_unique unique (product_id, variant_id, supplier_id);
exception when duplicate_object then null; end $$;

create index if not exists product_suppliers_product_id_idx on public.product_suppliers(product_id);
create index if not exists product_suppliers_supplier_id_idx on public.product_suppliers(supplier_id);
create index if not exists product_suppliers_variant_id_idx on public.product_suppliers(variant_id);

drop trigger if exists product_suppliers_set_updated_at on public.product_suppliers;
create trigger product_suppliers_set_updated_at
  before update on public.product_suppliers
  for each row execute function public.set_updated_at();

-- Migrate the EXISTING single products.supplier_id link into the new table
-- as each product's initial preferred supplier. No cost/name is invented -
-- only real, already-present data is copied.
insert into public.product_suppliers (product_id, supplier_id, supplier_cost, is_preferred, status)
select p.id, p.supplier_id, p.supplier_cost, true, 'active'
from public.products p
where p.supplier_id is not null
on conflict (product_id, variant_id, supplier_id) do nothing;

-- ---------------------------------------------------------------------------
-- 3. supplier_cost_history: append-only log, so a cost change never rewrites
--    away what a past order actually paid.
-- ---------------------------------------------------------------------------
create table if not exists public.supplier_cost_history (
  id uuid default gen_random_uuid() primary key,
  product_supplier_id uuid not null references public.product_suppliers(id) on delete cascade,
  old_cost numeric(12,2),
  new_cost numeric(12,2),
  changed_by uuid references public.profiles(id),
  changed_at timestamptz default now() not null
);
create index if not exists supplier_cost_history_product_supplier_id_idx on public.supplier_cost_history(product_supplier_id);

-- ---------------------------------------------------------------------------
-- 4. order_items: per-line supplier allocation + a cost/SKU/lead-time SNAPSHOT
--    taken at assignment time, so a later supplier cost change never rewrites
--    what a historical order actually cost.
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.procurement_status as enum (
    'not_assigned','supplier_selected','po_pending','po_raised','confirmed',
    'in_production','ready','dispatched','received','cancelled'
  );
exception when duplicate_object then null; end $$;

alter table public.order_items
  add column if not exists supplier_id uuid references public.suppliers(id),
  add column if not exists supplier_sku_snapshot text,
  add column if not exists supplier_cost_snapshot numeric(12,2),
  add column if not exists supplier_lead_time_snapshot integer,
  add column if not exists procurement_status public.procurement_status default 'not_assigned' not null,
  add column if not exists procurement_notes text,
  add column if not exists supplier_assigned_at timestamptz,
  add column if not exists supplier_assigned_by uuid references public.profiles(id);

create index if not exists order_items_supplier_id_idx on public.order_items(supplier_id);

-- ---------------------------------------------------------------------------
-- 5. Granular permissions: module.action keys, mapped per existing app_role.
--    Layered ON TOP of the existing role system (profiles.role / app_role) -
--    does not introduce multi-role users or replace has_any_role()/is_admin()
--    etc, which every Phase 1 RLS policy already depends on.
-- ---------------------------------------------------------------------------
create table if not exists public.permissions (
  key text primary key,
  module text not null,
  description text
);

create table if not exists public.role_permissions (
  role public.app_role not null,
  permission_key text not null references public.permissions(key) on delete cascade,
  primary key (role, permission_key)
);

insert into public.permissions (key, module, description) values
  ('suppliers.view', 'suppliers', 'View supplier master data'),
  ('suppliers.create', 'suppliers', 'Create suppliers'),
  ('suppliers.edit', 'suppliers', 'Edit suppliers'),
  ('suppliers.delete', 'suppliers', 'Deactivate/delete suppliers'),
  ('suppliers.cost_view', 'suppliers', 'View supplier cost/pricing figures'),
  ('products.supplier_manage', 'products', 'Add, edit or remove a product''s supplier mappings'),
  ('orders.assign_supplier', 'orders', 'Assign or change the supplier on an order line'),
  ('orders.procurement', 'orders', 'Update procurement status and notes on an order line'),
  ('permissions.manage', 'users', 'Manage role-to-permission mappings')
on conflict (key) do nothing;

insert into public.role_permissions (role, permission_key)
select r::public.app_role, p from (values
  ('admin','suppliers.view'), ('admin','suppliers.create'), ('admin','suppliers.edit'), ('admin','suppliers.delete'),
  ('admin','suppliers.cost_view'), ('admin','products.supplier_manage'), ('admin','orders.assign_supplier'),
  ('admin','orders.procurement'), ('admin','permissions.manage'),
  ('operations','suppliers.view'), ('operations','suppliers.create'), ('operations','suppliers.edit'),
  ('operations','suppliers.cost_view'), ('operations','products.supplier_manage'),
  ('operations','orders.assign_supplier'), ('operations','orders.procurement'),
  ('management','suppliers.view'), ('management','suppliers.cost_view'),
  ('accounts','suppliers.view'), ('accounts','suppliers.cost_view'),
  ('sales','suppliers.view')
) as t(r, p)
on conflict (role, permission_key) do nothing;

create or replace function public.has_permission(perm_key text)
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select coalesce(
    (select true from public.role_permissions rp
     join public.profiles pr on pr.role = rp.role
     where pr.id = auth.uid() and rp.permission_key = perm_key and pr.is_active
     limit 1),
    false
  );
$function$;

-- ---------------------------------------------------------------------------
-- 6. RLS - internal-staff-only on every new table. Nothing here is ever
--    joined into client_products/client_product_variants/client_product_images
--    or any portal query, so this is a second, independent layer of
--    protection on top of that existing column-allowlist boundary.
-- ---------------------------------------------------------------------------
alter table public.product_suppliers enable row level security;
drop policy if exists product_suppliers_select on public.product_suppliers;
create policy product_suppliers_select on public.product_suppliers for select to authenticated using (is_internal());
drop policy if exists product_suppliers_write on public.product_suppliers;
create policy product_suppliers_write on public.product_suppliers for all to authenticated
  using (has_permission('products.supplier_manage')) with check (has_permission('products.supplier_manage'));

alter table public.supplier_cost_history enable row level security;
drop policy if exists supplier_cost_history_select on public.supplier_cost_history;
create policy supplier_cost_history_select on public.supplier_cost_history for select to authenticated
  using (is_internal() and has_permission('suppliers.cost_view'));
drop policy if exists supplier_cost_history_insert on public.supplier_cost_history;
create policy supplier_cost_history_insert on public.supplier_cost_history for insert to authenticated
  with check (has_permission('products.supplier_manage'));

alter table public.permissions enable row level security;
drop policy if exists permissions_select on public.permissions;
create policy permissions_select on public.permissions for select to authenticated using (is_internal());
drop policy if exists permissions_write on public.permissions;
create policy permissions_write on public.permissions for all to authenticated
  using (has_permission('permissions.manage')) with check (has_permission('permissions.manage'));

alter table public.role_permissions enable row level security;
drop policy if exists role_permissions_select on public.role_permissions;
create policy role_permissions_select on public.role_permissions for select to authenticated using (is_internal());
drop policy if exists role_permissions_write on public.role_permissions;
create policy role_permissions_write on public.role_permissions for all to authenticated
  using (has_permission('permissions.manage')) with check (has_permission('permissions.manage'));

-- >>> migrations/20260925_fix_product_suppliers_null_variant_uniqueness.sql
-- Fix: the product_suppliers unique(product_id, variant_id, supplier_id) constraint
-- from the previous migration does NOT actually stop duplicate whole-product
-- mappings (variant_id IS NULL), because standard SQL treats NULL as distinct
-- from NULL in a unique constraint. Found via a live data-layer test that
-- tried to insert a second identical whole-product mapping and it succeeded
-- instead of raising a conflict. Replaced with two partial unique indexes
-- that correctly cover both the whole-product (NULL variant) and
-- variant-scoped cases.
alter table public.product_suppliers drop constraint if exists product_suppliers_unique;

create unique index if not exists product_suppliers_unique_no_variant
  on public.product_suppliers (product_id, supplier_id)
  where variant_id is null;

create unique index if not exists product_suppliers_unique_with_variant
  on public.product_suppliers (product_id, variant_id, supplier_id)
  where variant_id is not null;

-- >>> migrations/20260926_mrp_orders_notifications.sql
-- Final client pass: MRP pricing, B2B/B2C order typing + payment tracking,
-- configurable delivery charge, and a notification outbox for WhatsApp.
-- Additive only - no existing column, row, or policy is dropped or rewritten.

-- ---------------------------------------------------------------------------
-- 1. MRP. products.price stays the SELLING price (unchanged meaning).
--    mrp is new and intentionally NOT backfilled - existing prices are never
--    reinterpreted. A null mrp simply means "no strike-through shown".
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists mrp numeric(12,2),
  add column if not exists price_updated_at timestamptz;

do $$ begin
  alter table public.products add constraint products_mrp_check check (mrp is null or mrp >= 0);
exception when duplicate_object then null; end $$;

create table if not exists public.product_price_history (
  id uuid default gen_random_uuid() primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  old_price numeric(12,2),
  new_price numeric(12,2),
  old_mrp numeric(12,2),
  new_mrp numeric(12,2),
  source text not null default 'manual',
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz default now() not null
);
create index if not exists product_price_history_product_idx on public.product_price_history(product_id, changed_at desc);

alter table public.product_price_history enable row level security;
drop policy if exists product_price_history_select on public.product_price_history;
create policy product_price_history_select on public.product_price_history for select to authenticated using (is_internal());
drop policy if exists product_price_history_insert on public.product_price_history;
create policy product_price_history_insert on public.product_price_history for insert to authenticated with check (is_internal());

-- ---------------------------------------------------------------------------
-- 2. Orders: B2B vs B2C, payment status/reference, shipping, MRP snapshot.
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists order_type text default 'b2b' not null,
  add column if not exists payment_status text default 'not_applicable' not null,
  add column if not exists payment_reference text,
  add column if not exists storefront_checkout_id uuid references public.storefront_checkouts(id) on delete set null,
  add column if not exists shipping_address jsonb;

do $$ begin
  alter table public.orders add constraint orders_order_type_check check (order_type in ('b2b','b2c'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.orders add constraint orders_payment_status_check check (payment_status in ('not_applicable','pending','paid','failed','refunded'));
exception when duplicate_object then null; end $$;

create unique index if not exists orders_storefront_checkout_id_key on public.orders(storefront_checkout_id) where storefront_checkout_id is not null;

-- Backfill: orders already created from a paid storefront checkout are B2C + paid.
update public.orders o
set order_type = 'b2c',
    payment_status = 'paid',
    storefront_checkout_id = sc.id
from public.storefront_checkouts sc
where sc.order_id = o.id and o.storefront_checkout_id is null;

alter table public.order_items add column if not exists mrp_snapshot numeric(12,2);
alter table public.storefront_checkout_items add column if not exists mrp_snapshot numeric(12,2);

-- ---------------------------------------------------------------------------
-- 3. Configurable B2C delivery charge.
-- ---------------------------------------------------------------------------
alter table public.org_settings
  add column if not exists delivery_charge numeric(10,2) default 0 not null,
  add column if not exists free_delivery_above numeric(12,2);

-- ---------------------------------------------------------------------------
-- 4. Staff phone (for internal WhatsApp alerts) + B2B customization on samples.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists phone text;
alter table public.sample_requests add column if not exists customization_notes text;

-- client_products: append customization_enabled (customer-safe - it only says
-- whether a product CAN be personalised) so the B2B portal can offer a
-- customization field on sample requests. Same columns/filter as the
-- 20260922 completeness-gate definition, with the one new column appended
-- last, which is what CREATE OR REPLACE VIEW allows without a drop.
create or replace view public.client_products as
select
  p.id,
  p.name,
  p.sku,
  p.description,
  p.image_url,
  p.price,
  p.moq,
  p.category_id,
  cat.name as category_name,
  p.subcategory_id,
  sub.name as subcategory_name,
  p.brand_id,
  b.name as brand_name,
  p.customization_enabled
from public.products p
left join public.categories cat on cat.id = p.category_id
left join public.subcategories sub on sub.id = p.subcategory_id
left join public.brands b on b.id = p.brand_id
where p.status = 'active'
  and p.catalogue_access <> 'none'
  and p.price is not null
  and p.price > 0
  and p.image_url is not null
  and btrim(p.image_url) <> ''
  and p.name is not null
  and btrim(p.name) <> ''
  and cat.name is not null
  and (
    p.catalogue_access = 'all'
    or exists (
      select 1
      from public.company_product_access cpa
      where cpa.product_id = p.id
        and cpa.company_id = public.client_company_id()
    )
  );

revoke all on public.client_products from anon;
grant select on public.client_products to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Notification outbox. Business events enqueue rows here; a dispatcher
--    sends them through the configured provider. A row is only ever marked
--    'sent' when the provider actually accepted it - with no provider
--    configured it is marked 'skipped', never falsely 'sent'.
-- ---------------------------------------------------------------------------
create table if not exists public.notification_outbox (
  id uuid default gen_random_uuid() primary key,
  event_type text not null,
  channel text not null default 'whatsapp',
  recipient_type text not null,
  recipient_phone text,
  recipient_name text,
  recipient_profile_id uuid references public.profiles(id) on delete set null,
  template_key text not null,
  payload jsonb not null default '{}'::jsonb,
  rendered_message text,
  status text not null default 'pending',
  attempts integer not null default 0,
  last_error text,
  provider text,
  provider_message_id text,
  entity text,
  entity_id uuid,
  dedupe_key text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  sent_at timestamptz
);

do $$ begin
  alter table public.notification_outbox add constraint notification_outbox_status_check check (status in ('pending','sent','failed','skipped'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.notification_outbox add constraint notification_outbox_recipient_type_check check (recipient_type in ('customer','staff'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.notification_outbox add constraint notification_outbox_dedupe_key_key unique (dedupe_key);
exception when duplicate_object then null; end $$;

create index if not exists notification_outbox_status_idx on public.notification_outbox(status, created_at);
create index if not exists notification_outbox_entity_idx on public.notification_outbox(entity, entity_id);

drop trigger if exists notification_outbox_set_updated_at on public.notification_outbox;
create trigger notification_outbox_set_updated_at
  before update on public.notification_outbox
  for each row execute function public.set_updated_at();

-- Reads are internal-only; all writes go through the service-role dispatcher.
alter table public.notification_outbox enable row level security;
drop policy if exists notification_outbox_select on public.notification_outbox;
create policy notification_outbox_select on public.notification_outbox for select to authenticated
  using (is_internal() and has_permission('notifications.view'));

-- ---------------------------------------------------------------------------
-- 6. New permission keys.
-- ---------------------------------------------------------------------------
insert into public.permissions (key, module, description) values
  ('notifications.view', 'notifications', 'View the notification log'),
  ('notifications.manage', 'notifications', 'Retry failed notifications'),
  ('pricing.manage', 'products', 'Edit MRP/selling price and run bulk price updates')
on conflict (key) do nothing;

insert into public.role_permissions (role, permission_key)
select r::public.app_role, p from (values
  ('admin','notifications.view'), ('admin','notifications.manage'), ('admin','pricing.manage'),
  ('operations','notifications.view'), ('operations','notifications.manage'),
  ('management','notifications.view'),
  ('sales','pricing.manage')
) as t(r, p)
on conflict (role, permission_key) do nothing;

-- >>> migrations/20261005_drop_temp_bulk_catalogue_upload_policy.sql
-- Leftover from an earlier bulk catalogue upload, created ad hoc in the
-- dashboard: it let any role (including anon) INSERT into product-images.
-- Staff uploads are covered by product_images_internal_write.
drop policy if exists temp_bulk_catalogue_upload on storage.objects;

-- >>> migrations/20261026_module_permissions_and_catalogues.sql
-- Phase 3: module-level permissions (C7) + Catalogues on top of campaigns (D).
-- Additive and idempotent: safe to run more than once. Run in the Supabase SQL
-- editor for project zrfetfibatcuvwogyvjn. No existing rows are changed or deleted
-- (campaigns / campaign_products / client_product_selections have 0 rows today).

-- ---------------------------------------------------------------------------
-- 1. Module access (Settings > Role Permissions). Defaults = what each role sees today.
-- ---------------------------------------------------------------------------
insert into public.permissions (key, module, description) values
  ('module.dashboard', 'Module access', 'Open Dashboard (Workspace)'),
  ('module.my_work', 'Module access', 'Open My Work (Workspace)'),
  ('module.tasks', 'Module access', 'Open Tasks (Workspace)'),
  ('module.companies', 'Module access', 'Open Companies (Customers)'),
  ('module.contacts', 'Module access', 'Open Contacts (Customers)'),
  ('module.leads', 'Module access', 'Open Leads (Sales)'),
  ('module.goals', 'Module access', 'Open Goal Tracker (Sales)'),
  ('module.requirements', 'Module access', 'Open Requirements (Sales)'),
  ('module.products', 'Module access', 'Open Products (Sales)'),
  ('module.catalogues', 'Module access', 'Open Catalogues (Sales)'),
  ('module.pricing', 'Module access', 'Open Pricing & MRP (Sales)'),
  ('module.mockups', 'Module access', 'Open Mockup Storage (Sales)'),
  ('module.quotations', 'Module access', 'Open Quotations (Sales)'),
  ('module.orders', 'Module access', 'Open Orders (Sales)'),
  ('module.samples', 'Module access', 'Open Samples (Sales)'),
  ('module.activities', 'Module access', 'Open Activities (Sales)'),
  ('module.order_management', 'Module access', 'Open Order Management (Operations)'),
  ('module.department', 'Module access', 'Open Department (Operations)'),
  ('module.suppliers', 'Module access', 'Open Suppliers (Operations)'),
  ('module.notifications', 'Module access', 'Open Notifications (Operations)'),
  ('module.printing', 'Module access', 'Open Printing vendors (Operations)'),
  ('module.delivery', 'Module access', 'Open Delivery / dispatch (Operations)'),
  ('module.invoices', 'Module access', 'Open Invoices (Finance)'),
  ('module.payments', 'Module access', 'Open Payments (Finance)'),
  ('module.receivables', 'Module access', 'Open Receivables (Finance)'),
  ('module.payables', 'Module access', 'Open Payables (Finance)'),
  ('module.gst_reports', 'Module access', 'Open GST Reports (Finance)'),
  ('module.reports', 'Module access', 'Open Reports (Management)'),
  ('module.tracking', 'Module access', 'Open Tracking (Management)'),
  ('module.reviews', 'Module access', 'Open Reviews (Management)'),
  ('module.audit_log', 'Module access', 'Open Audit Log (Management)'),
  ('module.announcements', 'Module access', 'Open Announcements (System)'),
  ('module.knowledge', 'Module access', 'Open Knowledge Center (System)'),
  ('module.team', 'Module access', 'Open My Team (Admin)'),
  ('module.permissions', 'Module access', 'Open Role Permissions (Admin)'),
  ('module.settings', 'Module access', 'Open Settings (Admin)')
on conflict (key) do nothing;

insert into public.role_permissions (role, permission_key) values
  ('admin'::public.app_role, 'module.dashboard'),
  ('sales'::public.app_role, 'module.dashboard'),
  ('operations'::public.app_role, 'module.dashboard'),
  ('accounts'::public.app_role, 'module.dashboard'),
  ('management'::public.app_role, 'module.dashboard'),
  ('admin'::public.app_role, 'module.my_work'),
  ('sales'::public.app_role, 'module.my_work'),
  ('operations'::public.app_role, 'module.my_work'),
  ('accounts'::public.app_role, 'module.my_work'),
  ('management'::public.app_role, 'module.my_work'),
  ('admin'::public.app_role, 'module.tasks'),
  ('sales'::public.app_role, 'module.tasks'),
  ('operations'::public.app_role, 'module.tasks'),
  ('accounts'::public.app_role, 'module.tasks'),
  ('management'::public.app_role, 'module.tasks'),
  ('admin'::public.app_role, 'module.companies'),
  ('sales'::public.app_role, 'module.companies'),
  ('management'::public.app_role, 'module.companies'),
  ('admin'::public.app_role, 'module.contacts'),
  ('sales'::public.app_role, 'module.contacts'),
  ('management'::public.app_role, 'module.contacts'),
  ('admin'::public.app_role, 'module.leads'),
  ('sales'::public.app_role, 'module.leads'),
  ('management'::public.app_role, 'module.leads'),
  ('admin'::public.app_role, 'module.goals'),
  ('sales'::public.app_role, 'module.goals'),
  ('management'::public.app_role, 'module.goals'),
  ('admin'::public.app_role, 'module.requirements'),
  ('sales'::public.app_role, 'module.requirements'),
  ('management'::public.app_role, 'module.requirements'),
  ('admin'::public.app_role, 'module.products'),
  ('sales'::public.app_role, 'module.products'),
  ('management'::public.app_role, 'module.products'),
  ('operations'::public.app_role, 'module.products'),
  ('admin'::public.app_role, 'module.catalogues'),
  ('sales'::public.app_role, 'module.catalogues'),
  ('management'::public.app_role, 'module.catalogues'),
  ('admin'::public.app_role, 'module.pricing'),
  ('sales'::public.app_role, 'module.pricing'),
  ('management'::public.app_role, 'module.pricing'),
  ('admin'::public.app_role, 'module.mockups'),
  ('sales'::public.app_role, 'module.mockups'),
  ('management'::public.app_role, 'module.mockups'),
  ('admin'::public.app_role, 'module.quotations'),
  ('sales'::public.app_role, 'module.quotations'),
  ('management'::public.app_role, 'module.quotations'),
  ('admin'::public.app_role, 'module.orders'),
  ('sales'::public.app_role, 'module.orders'),
  ('management'::public.app_role, 'module.orders'),
  ('operations'::public.app_role, 'module.orders'),
  ('admin'::public.app_role, 'module.samples'),
  ('sales'::public.app_role, 'module.samples'),
  ('management'::public.app_role, 'module.samples'),
  ('operations'::public.app_role, 'module.samples'),
  ('admin'::public.app_role, 'module.activities'),
  ('sales'::public.app_role, 'module.activities'),
  ('management'::public.app_role, 'module.activities'),
  ('admin'::public.app_role, 'module.order_management'),
  ('operations'::public.app_role, 'module.order_management'),
  ('management'::public.app_role, 'module.order_management'),
  ('admin'::public.app_role, 'module.department'),
  ('operations'::public.app_role, 'module.department'),
  ('management'::public.app_role, 'module.department'),
  ('admin'::public.app_role, 'module.suppliers'),
  ('operations'::public.app_role, 'module.suppliers'),
  ('management'::public.app_role, 'module.suppliers'),
  ('admin'::public.app_role, 'module.notifications'),
  ('operations'::public.app_role, 'module.notifications'),
  ('management'::public.app_role, 'module.notifications'),
  ('admin'::public.app_role, 'module.printing'),
  ('operations'::public.app_role, 'module.printing'),
  ('management'::public.app_role, 'module.printing'),
  ('admin'::public.app_role, 'module.delivery'),
  ('operations'::public.app_role, 'module.delivery'),
  ('management'::public.app_role, 'module.delivery'),
  ('admin'::public.app_role, 'module.invoices'),
  ('accounts'::public.app_role, 'module.invoices'),
  ('management'::public.app_role, 'module.invoices'),
  ('admin'::public.app_role, 'module.payments'),
  ('accounts'::public.app_role, 'module.payments'),
  ('management'::public.app_role, 'module.payments'),
  ('admin'::public.app_role, 'module.receivables'),
  ('accounts'::public.app_role, 'module.receivables'),
  ('management'::public.app_role, 'module.receivables'),
  ('admin'::public.app_role, 'module.payables'),
  ('accounts'::public.app_role, 'module.payables'),
  ('management'::public.app_role, 'module.payables'),
  ('admin'::public.app_role, 'module.gst_reports'),
  ('accounts'::public.app_role, 'module.gst_reports'),
  ('management'::public.app_role, 'module.gst_reports'),
  ('admin'::public.app_role, 'module.reports'),
  ('management'::public.app_role, 'module.reports'),
  ('admin'::public.app_role, 'module.tracking'),
  ('management'::public.app_role, 'module.tracking'),
  ('admin'::public.app_role, 'module.reviews'),
  ('management'::public.app_role, 'module.reviews'),
  ('admin'::public.app_role, 'module.audit_log'),
  ('management'::public.app_role, 'module.audit_log'),
  ('admin'::public.app_role, 'module.announcements'),
  ('sales'::public.app_role, 'module.announcements'),
  ('operations'::public.app_role, 'module.announcements'),
  ('accounts'::public.app_role, 'module.announcements'),
  ('management'::public.app_role, 'module.announcements'),
  ('admin'::public.app_role, 'module.knowledge'),
  ('sales'::public.app_role, 'module.knowledge'),
  ('operations'::public.app_role, 'module.knowledge'),
  ('accounts'::public.app_role, 'module.knowledge'),
  ('management'::public.app_role, 'module.knowledge'),
  ('admin'::public.app_role, 'module.team'),
  ('admin'::public.app_role, 'module.permissions'),
  ('admin'::public.app_role, 'module.settings')
on conflict (role, permission_key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Catalogues = campaigns that can be assigned to several companies.
-- ---------------------------------------------------------------------------
-- A catalogue can be a draft with no company yet.
alter table public.campaigns alter column company_id drop not null;

create table if not exists public.campaign_companies (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references public.profiles(id) on delete set null,
  primary key (campaign_id, company_id)
);
create index if not exists campaign_companies_company_idx on public.campaign_companies (company_id);

-- Existing single-company campaigns keep their company as an assignment.
insert into public.campaign_companies (campaign_id, company_id)
select id, company_id from public.campaigns where company_id is not null
on conflict do nothing;

alter table public.campaign_companies enable row level security;

drop policy if exists campaign_companies_select on public.campaign_companies;
create policy campaign_companies_select on public.campaign_companies for select
  using (can_crm() or can_ops() or can_finance() or can_management_read() or (is_client() and company_id = client_company_id()));

drop policy if exists campaign_companies_write on public.campaign_companies;
create policy campaign_companies_write on public.campaign_companies for all
  using (can_crm() and (is_admin() or has_permission('module.catalogues')))
  with check (can_crm() and (is_admin() or has_permission('module.catalogues')));

-- Management could not read campaigns before; it can open Catalogues by default now.
drop policy if exists campaigns_select_internal on public.campaigns;
create policy campaigns_select_internal on public.campaigns for select
  using (can_crm() or can_ops() or can_finance() or can_management_read());

drop policy if exists campaign_products_select_internal on public.campaign_products;
create policy campaign_products_select_internal on public.campaign_products for select
  using (can_crm() or can_ops() or can_finance() or can_management_read());

-- Clients: only published catalogues assigned to their company.
drop policy if exists campaigns_select_client on public.campaigns;
create policy campaigns_select_client on public.campaigns for select
  using (
    is_client()
    and published_to_client_at is not null
    and (
      company_id = client_company_id()
      or exists (select 1 from public.campaign_companies cc where cc.campaign_id = campaigns.id and cc.company_id = client_company_id())
    )
  );

-- Clients: only published offerings, in a catalogue they can see, for products
-- their company is allowed to see (client_products applies the product
-- visibility rules: all / selected companies / internal only).
drop policy if exists campaign_products_select_client on public.campaign_products;
create policy campaign_products_select_client on public.campaign_products for select
  using (
    visibility = 'published'::offering_visibility
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_products.campaign_id
        and c.published_to_client_at is not null
        and (
          c.company_id = client_company_id()
          or exists (select 1 from public.campaign_companies cc where cc.campaign_id = c.id and cc.company_id = client_company_id())
        )
    )
    and campaign_products.product_id in (select cp.id from public.client_products cp)
  );

drop policy if exists campaign_events_select on public.campaign_events;
create policy campaign_events_select on public.campaign_events for select
  using (
    can_crm() or can_ops()
    or (
      is_client() and exists (
        select 1 from public.campaigns c
        where c.id = campaign_events.campaign_id
          and (
            c.company_id = client_company_id()
            or exists (select 1 from public.campaign_companies cc where cc.campaign_id = c.id and cc.company_id = client_company_id())
          )
      )
    )
  );

-- Staff writes need the Catalogues module (D6/D7). Reads stay as before so
-- order/quotation screens can still show catalogue names.
drop policy if exists campaigns_write on public.campaigns;
create policy campaigns_write on public.campaigns for all
  using (can_crm() and (is_admin() or has_permission('module.catalogues')))
  with check (can_crm() and (is_admin() or has_permission('module.catalogues')));

drop policy if exists campaign_products_write on public.campaign_products;
create policy campaign_products_write on public.campaign_products for all
  using (can_crm() and (is_admin() or has_permission('module.catalogues')))
  with check (can_crm() and (is_admin() or has_permission('module.catalogues')));

-- ---------------------------------------------------------------------------
-- 3. Shortlist rows remember which catalogue they came from (staff context).
-- ---------------------------------------------------------------------------
alter table public.company_product_interests
  add column if not exists source_campaign_product_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'company_product_interests_source_offering_fkey') then
    alter table public.company_product_interests
      add constraint company_product_interests_source_offering_fkey
      foreign key (source_campaign_product_id) references public.campaign_products(id) on delete set null;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Verify (service role), expected: 36 module permissions; campaign_companies
-- exists with RLS on; campaigns.company_id nullable; anon sees 0 rows.
-- select count(*) from public.permissions where key like 'module.%';
-- select relrowsecurity from pg_class where oid = 'public.campaign_companies'::regclass;
-- select is_nullable from information_schema.columns where table_name='campaigns' and column_name='company_id';

-- >>> migrations/20261027_requirement_workflow.sql
-- Requirement approval workflow (client requirement -> admin review -> client
-- confirmation -> product selection -> admin approval -> quotation).
-- Additive and idempotent: safe to run more than once. Run in the Supabase SQL
-- editor for project zrfetfibatcuvwogyvjn AFTER 20261026_module_permissions_and_catalogues.sql.
-- No existing rows are changed (requirements / quotations are empty today).
--
-- Design:
--  * requirements.workflow_stage is NULL for requirements created by staff in the
--    CRM (they stay outside the client approval flow) and set to 'submitted' when
--    a client submits one from the portal.
--  * Every stage change goes through requirement_transition(), a SECURITY DEFINER
--    function that checks who is calling, which stage they may move it from and
--    to, and writes the history + notification. Clients have no UPDATE right on
--    requirements, so there is no other route.
--  * Quotation progress (draft / sent / accepted / rejected) moves the stage
--    automatically through a trigger on quotations, so the existing quotation
--    workflow is reused and quotation status stays its own thing.

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
alter table public.requirements
  add column if not exists workflow_stage text,
  add column if not exists submission_key text,
  add column if not exists submitted_at timestamptz,
  add column if not exists admin_decided_at timestamptz,
  add column if not exists admin_decided_by uuid references public.profiles(id) on delete set null,
  add column if not exists client_confirmed_at timestamptz,
  add column if not exists client_confirmed_by uuid references public.profiles(id) on delete set null,
  add column if not exists selection_submitted_at timestamptz,
  add column if not exists selection_decided_at timestamptz,
  add column if not exists selection_decided_by uuid references public.profiles(id) on delete set null,
  add column if not exists decision_note text;

do $fn$
begin
  if not exists (select 1 from pg_constraint where conname = 'requirements_workflow_stage_check') then
    alter table public.requirements add constraint requirements_workflow_stage_check check (
      workflow_stage is null or workflow_stage in (
        'submitted', 'changes_requested', 'admin_rejected', 'admin_approved', 'client_confirmed',
        'selection_submitted', 'selection_changes_requested', 'selection_approved',
        'quotation_drafted', 'quotation_sent', 'quotation_accepted', 'quotation_rejected'
      )
    );
  end if;
end
$fn$;

-- One submission per (company, submission key): a double-click or retry cannot create a second requirement.
create unique index if not exists requirements_company_submission_key
  on public.requirements (company_id, submission_key) where submission_key is not null;
create index if not exists requirements_workflow_stage_idx on public.requirements (workflow_stage) where workflow_stage is not null;

-- At most one draft quotation per requirement, so repeated approvals cannot stack drafts.
create unique index if not exists quotations_one_draft_per_requirement
  on public.quotations (requirement_id) where status = 'draft' and requirement_id is not null;

alter table public.requirement_products
  add column if not exists unit_price_snapshot numeric;

-- ---------------------------------------------------------------------------
-- 2. History / comments. visible_to_client = false means internal note.
-- ---------------------------------------------------------------------------
create table if not exists public.requirement_events (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references public.requirements(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_kind text not null check (actor_kind in ('client', 'staff', 'system')),
  from_stage text,
  to_stage text,
  note text,
  visible_to_client boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists requirement_events_requirement_idx on public.requirement_events (requirement_id, created_at);

alter table public.requirement_events enable row level security;

-- Staff see events for requirements they can already see (RLS on requirements applies inside the subquery).
drop policy if exists requirement_events_select_staff on public.requirement_events;
create policy requirement_events_select_staff on public.requirement_events for select
  using (is_internal() and exists (select 1 from public.requirements r where r.id = requirement_events.requirement_id));

-- Clients see only the events marked visible, on their own company's requirements.
drop policy if exists requirement_events_select_client on public.requirement_events;
create policy requirement_events_select_client on public.requirement_events for select
  using (
    is_client() and visible_to_client
    and exists (select 1 from public.requirements r where r.id = requirement_events.requirement_id and r.company_id = client_company_id())
  );
-- No insert/update/delete policies: rows are written only by the functions below.

-- Clients can read (not change) the product selection on their own company's requirements.
drop policy if exists req_prod_select_client on public.requirement_products;
create policy req_prod_select_client on public.requirement_products for select
  using (
    is_client()
    and exists (select 1 from public.requirements r where r.id = requirement_products.requirement_id and r.company_id = client_company_id())
  );

-- ---------------------------------------------------------------------------
-- 3. The guarded transition function
-- ---------------------------------------------------------------------------
create or replace function public.requirement_transition(
  p_requirement_id uuid,
  p_to_stage text,
  p_note text default null,
  p_note_visible boolean default true
) returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_role public.app_role;
  v_is_client boolean;
  r public.requirements%rowtype;
  v_from text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_allowed boolean := false;
  v_items integer;
  v_title text;
  v_body text;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select role into v_role from public.profiles where id = v_uid and is_active;
  if v_role is null then raise exception 'Not permitted'; end if;
  v_is_client := v_role in ('client_admin', 'client_user');

  select * into r from public.requirements where id = p_requirement_id for update;
  if not found then raise exception 'Requirement not found'; end if;

  if v_is_client then
    if r.company_id is distinct from public.client_company_id() then raise exception 'Requirement not found'; end if;
  else
    if v_role not in ('admin', 'sales') then raise exception 'Your role cannot review requirements'; end if;
    if v_role = 'sales' and r.owner_id is distinct from v_uid then raise exception 'Requirement not found'; end if;
  end if;

  v_from := r.workflow_stage;
  if v_from is null then raise exception 'This requirement is not part of the client approval workflow'; end if;
  if v_from = p_to_stage then return v_from; end if; -- repeat / double-click: nothing to do

  if v_is_client then
    v_allowed := (v_from = 'changes_requested' and p_to_stage = 'submitted')
      or (v_from = 'admin_approved' and p_to_stage in ('client_confirmed', 'submitted'))
      or (v_from = 'client_confirmed' and p_to_stage = 'selection_submitted')
      or (v_from = 'selection_changes_requested' and p_to_stage = 'selection_submitted');
  else
    v_allowed := (v_from = 'submitted' and p_to_stage in ('admin_approved', 'admin_rejected', 'changes_requested'))
      or (v_from = 'selection_submitted' and p_to_stage in ('selection_approved', 'selection_changes_requested'));
  end if;
  if not v_allowed then
    raise exception 'This requirement cannot move from % to % for your role', v_from, p_to_stage;
  end if;

  if p_to_stage in ('admin_rejected', 'changes_requested', 'selection_changes_requested') and v_note is null then
    raise exception 'Please add a note explaining the reason';
  end if;
  if v_is_client and v_from = 'admin_approved' and p_to_stage = 'submitted' and v_note is null then
    raise exception 'Please tell us what needs to change';
  end if;

  if p_to_stage = 'selection_submitted' then
    select count(*) into v_items from public.requirement_products where requirement_id = r.id and quantity >= 1;
    if v_items = 0 then raise exception 'Add at least one product before submitting your selection'; end if;
  end if;

  update public.requirements set
    workflow_stage = p_to_stage,
    decision_note = case when p_to_stage in ('admin_rejected', 'changes_requested', 'selection_changes_requested', 'admin_approved', 'selection_approved') then v_note else decision_note end,
    submitted_at = case when p_to_stage = 'submitted' then now() else submitted_at end,
    admin_decided_at = case when p_to_stage in ('admin_approved', 'admin_rejected', 'changes_requested') then now() else admin_decided_at end,
    admin_decided_by = case when p_to_stage in ('admin_approved', 'admin_rejected', 'changes_requested') then v_uid else admin_decided_by end,
    client_confirmed_at = case when p_to_stage = 'client_confirmed' then now() else client_confirmed_at end,
    client_confirmed_by = case when p_to_stage = 'client_confirmed' then v_uid else client_confirmed_by end,
    selection_submitted_at = case when p_to_stage = 'selection_submitted' then now() else selection_submitted_at end,
    selection_decided_at = case when p_to_stage in ('selection_approved', 'selection_changes_requested') then now() else selection_decided_at end,
    selection_decided_by = case when p_to_stage in ('selection_approved', 'selection_changes_requested') then v_uid else selection_decided_by end,
    status = case when p_to_stage = 'admin_rejected' then 'closed'::public.requirement_status else status end,
    updated_at = now()
  where id = r.id;

  insert into public.requirement_events (requirement_id, actor_id, actor_kind, from_stage, to_stage, note, visible_to_client)
  values (r.id, v_uid, case when v_is_client then 'client' else 'staff' end, v_from, p_to_stage, v_note, case when v_is_client then true else p_note_visible end);

  -- In-app notifications (email / WhatsApp are queued by the application after this call).
  if v_is_client then
    v_title := case p_to_stage
      when 'submitted' then 'Requirement ' || (case when v_from = 'changes_requested' then 'resubmitted' else 'sent back for changes' end) || ': ' || r.name
      when 'client_confirmed' then 'Client confirmed requirement: ' || r.name
      else 'Client submitted product selection: ' || r.name end;
    perform public.notify_users('internal', r.company_id, v_title, v_note, '/crm/requirements/' || r.id);
  else
    v_title := case p_to_stage
      when 'admin_approved' then 'Your requirement was approved: ' || r.name
      when 'admin_rejected' then 'Your requirement was not accepted: ' || r.name
      when 'changes_requested' then 'Changes requested on your requirement: ' || r.name
      when 'selection_approved' then 'Your product selection was approved: ' || r.name
      else 'Changes requested on your product selection: ' || r.name end;
    v_body := case p_to_stage
      when 'admin_approved' then 'Please review and confirm it to continue.'
      when 'selection_approved' then 'We are preparing your quotation.'
      else v_note end;
    perform public.notify_users('client', r.company_id, v_title, v_body, '/portal/requirements/' || r.id);
  end if;

  return p_to_stage;
end;
$fn$;

revoke all on function public.requirement_transition(uuid, text, text, boolean) from public, anon;
grant execute on function public.requirement_transition(uuid, text, text, boolean) to authenticated;

-- Internal note: staff only, never shown to the client.
create or replace function public.requirement_add_internal_note(p_requirement_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_role public.app_role;
  r public.requirements%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select role into v_role from public.profiles where id = v_uid and is_active;
  if v_role is null or v_role not in ('admin', 'sales') then raise exception 'Not permitted'; end if;
  if v_note is null then raise exception 'Write a note first'; end if;
  select * into r from public.requirements where id = p_requirement_id;
  if not found then raise exception 'Requirement not found'; end if;
  if v_role = 'sales' and r.owner_id is distinct from v_uid then raise exception 'Requirement not found'; end if;
  insert into public.requirement_events (requirement_id, actor_id, actor_kind, note, visible_to_client)
  values (r.id, v_uid, 'staff', left(v_note, 2000), false);
end;
$fn$;

revoke all on function public.requirement_add_internal_note(uuid, text) from public, anon;
grant execute on function public.requirement_add_internal_note(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Quotations follow the requirement, and cannot be created early
-- ---------------------------------------------------------------------------
create or replace function public.quotation_requirement_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_stage text;
begin
  if new.requirement_id is null then return new; end if;
  select workflow_stage into v_stage from public.requirements where id = new.requirement_id;
  -- Staff-created requirements (no workflow stage) are unaffected.
  if v_stage is null then return new; end if;
  if v_stage not in ('selection_approved', 'quotation_drafted', 'quotation_sent', 'quotation_rejected') then
    raise exception 'A quotation can only be prepared after the product selection is approved (current stage: %)', v_stage;
  end if;
  return new;
end;
$fn$;

drop trigger if exists quotations_requirement_guard on public.quotations;
create trigger quotations_requirement_guard before insert on public.quotations
  for each row execute function public.quotation_requirement_guard();

create or replace function public.quotation_requirement_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  r public.requirements%rowtype;
  v_to text;
  v_ok boolean := false;
begin
  if new.requirement_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then return new; end if;

  select * into r from public.requirements where id = new.requirement_id for update;
  if not found or r.workflow_stage is null then return new; end if;

  v_to := case new.status
    when 'draft' then 'quotation_drafted'
    when 'sent' then 'quotation_sent'
    when 'accepted' then 'quotation_accepted'
    when 'rejected' then 'quotation_rejected'
    else null end;
  if v_to is null or v_to = r.workflow_stage then return new; end if;

  v_ok := (v_to = 'quotation_drafted' and r.workflow_stage in ('selection_approved', 'quotation_rejected'))
       or (v_to = 'quotation_sent' and r.workflow_stage in ('selection_approved', 'quotation_drafted', 'quotation_rejected'))
       or (v_to in ('quotation_accepted', 'quotation_rejected') and r.workflow_stage = 'quotation_sent');
  if not v_ok then return new; end if;

  update public.requirements set
    workflow_stage = v_to,
    status = case v_to when 'quotation_sent' then 'quoted'::public.requirement_status
                       when 'quotation_accepted' then 'won'::public.requirement_status
                       when 'quotation_rejected' then 'lost'::public.requirement_status
                       else status end,
    updated_at = now()
  where id = r.id;

  insert into public.requirement_events (requirement_id, actor_id, actor_kind, from_stage, to_stage, note, visible_to_client)
  values (r.id, auth.uid(), 'system', r.workflow_stage, v_to, 'Quotation ' || new.quotation_number || ' ' || new.status::text, v_to <> 'quotation_drafted');
  return new;
end;
$fn$;

drop trigger if exists quotations_requirement_sync on public.quotations;
create trigger quotations_requirement_sync after insert or update of status on public.quotations
  for each row execute function public.quotation_requirement_sync();

-- ---------------------------------------------------------------------------
-- Verify (service role), expected: 12 stages in the check constraint; both
-- functions present; requirement_events has RLS on; anon sees 0 rows.
-- select pg_get_constraintdef(oid) from pg_constraint where conname = 'requirements_workflow_stage_check';
-- select proname from pg_proc where proname in ('requirement_transition','requirement_add_internal_note','quotation_requirement_sync');
-- select relrowsecurity from pg_class where oid = 'public.requirement_events'::regclass;

-- >>> migrations/20261028_company_allowed_email_domains.sql
-- Allowed e-mail domains per company (RG: company onboarding).
-- Additive and idempotent. An empty array means "no restriction", so every
-- existing company keeps working exactly as before.
-- Apply AFTER 20261027_requirement_workflow.sql, manually in the Supabase SQL Editor.

alter table public.companies
  add column if not exists allowed_email_domains text[] not null default '{}';

do $fn$
begin
  if not exists (select 1 from pg_constraint where conname = 'companies_allowed_email_domains_size') then
    alter table public.companies add constraint companies_allowed_email_domains_size
      check (coalesce(array_length(allowed_email_domains, 1), 0) <= 20);
  end if;
end
$fn$;

-- Verification:
-- select column_name, data_type, column_default from information_schema.columns
--  where table_schema = 'public' and table_name = 'companies' and column_name = 'allowed_email_domains';

-- >>> migrations/20261029_pricing_batches.sql
-- Pricing batches: group bulk price changes so a whole batch can be rolled back safely.
-- Additive and idempotent. Apply after 20261028_company_allowed_email_domains.sql, manually in the SQL Editor.
-- The application tolerates this migration being absent: bulk updates still work and are recorded
-- without a batch id, but the Roll back button is hidden until the columns exist.

alter table public.product_price_history
  add column if not exists batch_id uuid,
  add column if not exists rollback_of uuid;

create index if not exists product_price_history_batch_idx
  on public.product_price_history (batch_id) where batch_id is not null;
create index if not exists product_price_history_rollback_of_idx
  on public.product_price_history (rollback_of) where rollback_of is not null;

-- RLS is already enabled on this table (20260926_mrp_orders_notifications.sql): internal staff can
-- select and insert; nobody can update or delete history rows.

-- Verification:
-- select column_name from information_schema.columns
--  where table_schema = 'public' and table_name = 'product_price_history' and column_name in ('batch_id', 'rollback_of');

-- >>> migrations/20261030_staff_notification_email.sql
-- Configurable staff e-mail destination for internal alerts (new requirement, sample request, order, quotation outcome ...).
-- Additive and idempotent. Apply after 20261029_pricing_batches.sql, manually in the SQL Editor.
-- No address is seeded: until an admin enters one in Settings, no staff e-mail is sent
-- (WhatsApp outbox and in-app notifications are unaffected).

alter table public.org_settings
  add column if not exists staff_notification_email text;

do $fn$
begin
  if not exists (select 1 from pg_constraint where conname = 'org_settings_staff_notification_email_format') then
    alter table public.org_settings add constraint org_settings_staff_notification_email_format
      check (staff_notification_email is null or staff_notification_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$');
  end if;
end
$fn$;

-- RLS on org_settings is unchanged (admin-managed through the Settings page).

-- Verification:
-- select column_name from information_schema.columns
--  where table_schema = 'public' and table_name = 'org_settings' and column_name = 'staff_notification_email';

-- >>> migrations/20261031_product_sales_channel.sql
-- Product sales channel: show a product in the B2C store, the B2B catalogue, or both.
-- Additive and idempotent; the safe default 'both' leaves every existing product visible exactly as today.
-- Apply after 20261030_staff_notification_email.sql, manually in the SQL Editor.
-- The application tolerates this migration being absent (everything counts as 'both').

alter table public.products
  add column if not exists sales_channel text not null default 'both';

do $fn$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_sales_channel_check') then
    alter table public.products add constraint products_sales_channel_check
      check (sales_channel in ('b2b', 'b2c', 'both'));
  end if;
end
$fn$;

create index if not exists products_sales_channel_idx on public.products (sales_channel) where sales_channel <> 'both';

-- Client portal catalogue: B2C-only products are hidden. Same columns as the latest definition
-- (20260926_mrp_orders_notifications.sql, including customization_enabled); only the WHERE changes, so
-- CREATE OR REPLACE keeps existing grants and dependent objects.
create or replace view public.client_products as
select
  p.id,
  p.name,
  p.sku,
  p.description,
  p.image_url,
  p.price,
  p.moq,
  p.category_id,
  cat.name as category_name,
  p.subcategory_id,
  sub.name as subcategory_name,
  p.brand_id,
  b.name as brand_name,
  p.customization_enabled
from public.products p
left join public.categories cat on cat.id = p.category_id
left join public.subcategories sub on sub.id = p.subcategory_id
left join public.brands b on b.id = p.brand_id
where p.status = 'active'
  and p.catalogue_access <> 'none'
  and p.sales_channel in ('b2b', 'both')
  and p.price is not null
  and p.price > 0
  and p.image_url is not null
  and btrim(p.image_url) <> ''
  and p.name is not null
  and btrim(p.name) <> ''
  and cat.name is not null
  and (
    p.catalogue_access = 'all'
    or exists (
      select 1
      from public.company_product_access cpa
      where cpa.product_id = p.id
        and cpa.company_id = public.client_company_id()
    )
  );

-- Verification:
-- select sales_channel, count(*) from public.products group by 1;   -- expect 'both' for every existing row
-- select count(*) from public.client_products;                       -- unchanged until a product is set to b2c

-- >>> migrations/20261032_site_banners.sql
-- Festival / occasion banners managed from the CRM and shown on the public home pages and the client portal.
-- Additive and idempotent. Apply after 20261031_product_sales_channel.sql, manually in the SQL Editor.
-- No banners are seeded. The application tolerates this table being absent (no banners are shown).

create table if not exists public.site_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  subtitle text check (subtitle is null or char_length(subtitle) <= 240),
  cta_label text check (cta_label is null or char_length(cta_label) <= 40),
  link_url text check (link_url is null or (char_length(link_url) <= 500 and link_url ~ '^(/|https://)')),
  image_url text check (image_url is null or (char_length(image_url) <= 500 and image_url ~ '^https://')),
  occasion text check (occasion is null or char_length(occasion) <= 60),
  audience text not null default 'both' check (audience in ('public', 'portal', 'both')),
  starts_on date,
  ends_on date,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_banners_dates_ordered check (starts_on is null or ends_on is null or ends_on >= starts_on)
);

create index if not exists site_banners_active_idx on public.site_banners (is_active, sort_order);

drop trigger if exists site_banners_updated_at on public.site_banners;
create trigger site_banners_updated_at before update on public.site_banners
  for each row execute function public.set_updated_at();

alter table public.site_banners enable row level security;

-- Banner copy is public marketing content: anyone may read banners that are active and inside their window.
drop policy if exists site_banners_select_live on public.site_banners;
create policy site_banners_select_live on public.site_banners for select to anon, authenticated
  using (
    is_active
    and (starts_on is null or starts_on <= (now() at time zone 'Asia/Kolkata')::date)
    and (ends_on is null or ends_on >= (now() at time zone 'Asia/Kolkata')::date)
  );

-- Internal staff can see every banner (drafts, scheduled, expired) to manage them.
drop policy if exists site_banners_select_internal on public.site_banners;
create policy site_banners_select_internal on public.site_banners for select to authenticated
  using (is_internal());

-- Writes need the Catalogues module permission (the banners screen lives under it).
drop policy if exists site_banners_write on public.site_banners;
create policy site_banners_write on public.site_banners for all to authenticated
  using (is_internal() and has_permission('module.catalogues'))
  with check (is_internal() and has_permission('module.catalogues'));

-- Verification:
-- select tablename, rowsecurity from pg_tables where tablename = 'site_banners';          -- rowsecurity = true
-- select policyname from pg_policies where tablename = 'site_banners';                    -- 3 policies

-- >>> migrations/20261033_quotation_item_decisions.sql
-- Item-by-item quotation acceptance (SOW 3.5 / 5.1): a client accepts or rejects each quotation line,
-- and only the accepted lines become an order.
-- Additive and idempotent. Apply after 20261032_site_banners.sql, manually in the SQL Editor.
-- Existing quotations keep working: a quotation with no recorded item decisions is treated as
-- "all items accepted" when it was accepted, exactly as before.

alter table public.quotation_items
  add column if not exists client_decision text not null default 'pending',
  add column if not exists client_decided_at timestamptz;

do $fn$
begin
  if not exists (select 1 from pg_constraint where conname = 'quotation_items_client_decision_check') then
    alter table public.quotation_items add constraint quotation_items_client_decision_check
      check (client_decision in ('pending', 'accepted', 'rejected'));
  end if;
end
$fn$;

-- ---------------------------------------------------------------------------
-- Lines that count as accepted for a quotation. A quotation with no item-level decisions at all
-- (accepted before this migration) counts every line, which preserves the old behaviour.
-- ---------------------------------------------------------------------------
create or replace function public.quotation_accepted_items(p_quotation_id uuid)
returns setof public.quotation_items
language sql
stable
security definer
set search_path = public
as $fn$
  select qi.*
  from public.quotation_items qi
  where qi.quotation_id = p_quotation_id
    and (
      qi.client_decision = 'accepted'
      or not exists (
        select 1 from public.quotation_items d
        where d.quotation_id = p_quotation_id and d.client_decision <> 'pending'
      )
    );
$fn$;

-- Total of the accepted lines using the same formula as recalc_quotation_totals (header discount % and tax %).
create or replace function public.quotation_accepted_total(p_quotation_id uuid)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_sub numeric(14,2);
  v_disc numeric(14,2);
  v_tax numeric(14,2);
begin
  select * into q from public.quotations where id = p_quotation_id;
  if not found then return 0; end if;
  select coalesce(sum(quantity * unit_price), 0) into v_sub from public.quotation_accepted_items(p_quotation_id);
  v_disc := round(v_sub * q.discount_percent / 100, 2);
  v_tax := round((v_sub - v_disc) * q.tax_percent / 100, 2);
  return v_sub - v_disc + v_tax;
end;
$fn$;

revoke all on function public.quotation_accepted_items(uuid) from public, anon;
revoke all on function public.quotation_accepted_total(uuid) from public, anon;
grant execute on function public.quotation_accepted_items(uuid) to authenticated;
grant execute on function public.quotation_accepted_total(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Client response, item by item. p_decisions = [{"item_id": "<uuid>", "accept": true|false}, ...]
-- and must cover every line of the quotation exactly once.
-- ---------------------------------------------------------------------------
create or replace function public.client_respond_quotation_items(p_quotation_id uuid, p_decisions jsonb, p_comment text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_status public.quotation_status;
  v_total_items integer;
  v_decided integer;
  v_matched integer;
  v_accepted integer;
begin
  if not public.is_client() then raise exception 'Not permitted'; end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.company_id is distinct from public.client_company_id() then raise exception 'Quotation not found'; end if;
  if q.status not in ('sent', 'viewed') then raise exception 'This quotation can no longer be answered'; end if;
  if q.valid_until is not null and q.valid_until < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'This quotation has expired. Please ask us for a refreshed quotation';
  end if;
  if p_decisions is null or jsonb_typeof(p_decisions) <> 'array' then raise exception 'Please accept or reject each item'; end if;

  select count(*) into v_total_items from public.quotation_items where quotation_id = p_quotation_id;
  if v_total_items = 0 then raise exception 'This quotation has no items'; end if;
  select count(*), count(distinct (d->>'item_id')) into v_decided, v_matched from jsonb_array_elements(p_decisions) d;
  if v_decided <> v_total_items or v_matched <> v_total_items then raise exception 'Please accept or reject every item exactly once'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_decisions) d
    where not exists (select 1 from public.quotation_items qi where qi.quotation_id = p_quotation_id and qi.id::text = d->>'item_id')
       or jsonb_typeof(d->'accept') <> 'boolean'
  ) then raise exception 'One of the items does not belong to this quotation'; end if;

  update public.quotation_items qi
    set client_decision = case when (d->>'accept')::boolean then 'accepted' else 'rejected' end,
        client_decided_at = now()
    from jsonb_array_elements(p_decisions) d
    where qi.quotation_id = p_quotation_id and qi.id::text = d->>'item_id';

  select count(*) into v_accepted from public.quotation_items where quotation_id = p_quotation_id and client_decision = 'accepted';
  v_status := case when v_accepted > 0 then 'accepted'::public.quotation_status else 'rejected'::public.quotation_status end;

  update public.quotations
    set status = v_status, client_comment = left(p_comment, 1000), responded_at = now(), responded_by = auth.uid()
    where id = p_quotation_id;
  insert into public.quotation_history (quotation_id, from_status, to_status, changed_by, note)
  values (p_quotation_id, q.status, v_status, auth.uid(),
          concat(v_accepted, ' of ', v_total_items, ' items accepted', case when coalesce(btrim(p_comment), '') <> '' then ': ' || left(p_comment, 1000) else '' end));
  if q.campaign_id is not null then
    update public.campaigns set status = case when v_accepted > 0 then 'approved'::public.campaign_status else 'rejected'::public.campaign_status end
    where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, case when v_accepted > 0 then 'quotation_accepted' else 'quotation_rejected' end,
      jsonb_build_object('quotation_id', p_quotation_id, 'accepted_items', v_accepted, 'total_items', v_total_items));
  end if;
  perform public.notify_users('internal', q.company_id,
    case when v_accepted = v_total_items then 'Quotation accepted'
         when v_accepted > 0 then 'Quotation partly accepted (' || v_accepted || ' of ' || v_total_items || ' items)'
         else 'Quotation rejected' end,
    coalesce(p_comment, ''), '/crm/quotations/' || p_quotation_id);
end;
$fn$;

revoke all on function public.client_respond_quotation_items(uuid, jsonb, text) from public, anon;
grant execute on function public.client_respond_quotation_items(uuid, jsonb, text) to authenticated;

-- The original whole-quotation function now also records the per-item decisions, so both paths agree.
create or replace function public.client_respond_quotation(p_quotation_id uuid, p_accept boolean, p_comment text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_status public.quotation_status;
begin
  if not public.is_client() then raise exception 'Not permitted'; end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.company_id is distinct from public.client_company_id() then raise exception 'Quotation not found'; end if;
  if q.status not in ('sent', 'viewed') then raise exception 'This quotation can no longer be answered'; end if;
  if q.valid_until is not null and q.valid_until < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'This quotation has expired. Please ask us for a refreshed quotation';
  end if;
  v_status := case when p_accept then 'accepted'::public.quotation_status else 'rejected'::public.quotation_status end;
  update public.quotation_items
    set client_decision = case when p_accept then 'accepted' else 'rejected' end, client_decided_at = now()
    where quotation_id = p_quotation_id;
  update public.quotations
    set status = v_status, client_comment = p_comment, responded_at = now(), responded_by = auth.uid()
    where id = p_quotation_id;
  insert into public.quotation_history (quotation_id, from_status, to_status, changed_by, note)
  values (p_quotation_id, q.status, v_status, auth.uid(), p_comment);
  if q.campaign_id is not null then
    update public.campaigns set status = case when p_accept then 'approved'::public.campaign_status else 'rejected'::public.campaign_status end
    where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, case when p_accept then 'quotation_accepted' else 'quotation_rejected' end, jsonb_build_object('quotation_id', p_quotation_id));
  end if;
  perform public.notify_users('internal', q.company_id, case when p_accept then 'Quotation accepted' else 'Quotation rejected' end, coalesce(p_comment, ''), '/crm/quotations/' || p_quotation_id);
end;
$fn$;

-- ---------------------------------------------------------------------------
-- Order creation: only accepted lines, and the order value / cost come from those lines only.
-- Same guards, idempotency and side effects as 20260909_convert_order_active_catalogue_only.sql, EXCEPT that the old
-- "unknown supplier cost = 62% of price" assumption is removed (approved decision D1, option B): an order with any
-- accepted line lacking a verified supplier cost is created with costs 0 ("costs not entered"), never an invented margin.
-- ---------------------------------------------------------------------------
create or replace function public.convert_quotation_to_order(p_quotation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_order_id uuid;
  v_ops uuid;
  v_cost numeric := 0;
  v_item_count integer := 0;
  v_unknown_cost_lines integer := 0;
  v_value numeric := 0;
begin
  if not public.has_any_role(array['admin','sales','operations']::public.app_role[]) then
    raise exception 'Not permitted to convert quotations';
  end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status <> 'accepted' then raise exception 'Only accepted quotations can become orders'; end if;
  if exists (select 1 from public.orders where quotation_id = q.id) then
    select id into v_order_id from public.orders where quotation_id = q.id;
    return v_order_id;
  end if;

  select count(*) into v_item_count
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_item_count = 0 then
    raise exception 'Quotation has no accepted active catalogue products to convert';
  end if;

  select id into v_ops from public.departments where slug = 'operations';
  -- Cost is only ever calculated from verified supplier costs (products.supplier_cost > 0). If ANY accepted line has
  -- none, the order cost is left at the existing "costs not entered" value (0) instead of inventing a margin; staff
  -- enter the real costs on the order's Financials tab, and the page shows "costs not entered" until they do.
  select count(*) filter (where p.supplier_cost is null or p.supplier_cost <= 0),
         coalesce(sum(p.supplier_cost * qi.quantity) filter (where p.supplier_cost > 0), 0)
    into v_unknown_cost_lines, v_cost
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_unknown_cost_lines > 0 then v_cost := 0; end if;
  -- gross_profit is stored as 0 here whatever v_cost is: the conversion fills only the product cost, so printing,
  -- courier and other cost are not entered yet and no profit is verified. recalc_order_cost (migration 39) stores
  -- profit once staff have entered every cost component.

  v_value := public.quotation_accepted_total(q.id);

  insert into public.orders (
    order_number, company_id, contact_id, quotation_id, requirement_id, owner_id,
    order_value, expected_delivery_date, status, current_department_id, next_action,
    product_cost, total_cost, gross_profit, campaign_id
  ) values (
    public.next_order_number(), q.company_id, q.contact_id, q.id, q.requirement_id, q.owner_id,
    v_value, current_date + 21, 'created', v_ops, 'Confirm PO and assign operations',
    v_cost, v_cost, 0, q.campaign_id
  ) returning id into v_order_id;

  insert into public.order_items (order_id, product_id, description, quantity, unit_price, line_total)
  select v_order_id, qi.product_id, coalesce(qi.description, p.name), qi.quantity, qi.unit_price, round(qi.quantity * qi.unit_price, 2)
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';

  insert into public.order_assignments (order_id, department_id, assigned_by, note)
  values (v_order_id, v_ops, auth.uid(), 'Order received from accepted quotation');
  insert into public.tasks (title, order_id, department_id, created_by, due_at, description)
  values ('Confirm order and assign operations', v_order_id, v_ops, auth.uid(), current_date + 1, 'New order from quotation');

  if q.requirement_id is not null then
    update public.requirements set status = 'won' where id = q.requirement_id;
  end if;
  if q.campaign_id is not null then
    update public.campaigns set status = 'order_ready' where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, 'order_created', jsonb_build_object('order_id', v_order_id));
  end if;
  perform public.notify_users('internal', q.company_id, 'New order from accepted quotation', '', '/crm/orders/' || v_order_id::text);
  perform public.notify_users('client', q.company_id, 'Your order is confirmed', 'We have started fulfilment.', '/portal/orders');
  return v_order_id;
end;
$fn$;

-- Verification:
-- select column_name from information_schema.columns where table_name = 'quotation_items' and column_name = 'client_decision';
-- select proname from pg_proc where proname in ('client_respond_quotation_items', 'quotation_accepted_items', 'quotation_accepted_total');

-- >>> migrations/20261034_order_history_handoff_and_sample_team.sql
-- (1) Order stage history keeps the assignee, department and due date of every hand-off (SOW 3.6), and a
--     stage change through advance_order_stage writes ONE history row instead of two.
-- (2) Sample movements to or from the team location are recorded (SOW 3.8). The old CHECK constraints only
--     allowed supplier/office/client, so a "team" move changed stock and then failed to log the movement.
-- (3) move_sample / receive_sample are atomic (row-locked, one transaction); the app now calls them instead of
--     reading and then writing the stock counts itself.
-- Additive and idempotent. Apply after 20261033_quotation_item_decisions.sql, manually in the SQL Editor.

-- ---------------------------------------------------------------------------
-- 1. Order stage history
-- ---------------------------------------------------------------------------
alter table public.order_status_history
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null,
  add column if not exists department_id uuid references public.departments(id) on delete set null,
  add column if not exists stage_due_at date;

-- The trigger records status changes made by direct UPDATEs. advance_order_stage records its own, richer row
-- and sets a transaction-local flag so the trigger does not add a duplicate.
create or replace function public.track_order_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if coalesce(current_setting('app.skip_order_status_trigger', true), '') <> '1' then
      insert into public.order_status_history (order_id, from_status, to_status, changed_by)
      values (new.id, old.status, new.status, auth.uid());
    end if;
    if new.status = 'delivered' and new.actual_delivery_date is null then new.actual_delivery_date := current_date; end if;
  end if;
  return new;
end;
$fn$;

create or replace function public.advance_order_stage(
  p_order_id uuid,
  p_status public.order_status default null,
  p_assigned_to uuid default null,
  p_department_id uuid default null,
  p_comment text default null,
  p_stage_due date default null,
  p_next_action text default null
) returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_role public.app_role;
  v_old public.order_status;
  v_company uuid;
  v_ord text;
  v_client_label text;
  v_new public.order_status;
  v_dept uuid;
begin
  v_role := public.current_role();
  if v_role is null or v_role in ('client_admin','client_user','sales','management') then
    raise exception 'Not permitted to change order stages';
  end if;
  if v_role = 'accounts' and coalesce(p_status, 'delivered') not in ('delivered') then
    raise exception 'Accounts cannot change this operational stage';
  end if;
  if v_role not in ('admin','operations','accounts') then
    raise exception 'Not permitted to change order stages';
  end if;

  select status, company_id, order_number, current_department_id
    into v_old, v_company, v_ord, v_dept
  from public.orders where id = p_order_id;
  if v_old is null then raise exception 'Order not found'; end if;

  v_new := coalesce(p_status, v_old);
  v_dept := coalesce(p_department_id, v_dept);

  -- This function writes the history row itself (with assignee, department and due date).
  perform set_config('app.skip_order_status_trigger', '1', true);

  update public.orders set
    status = v_new,
    assigned_to = coalesce(p_assigned_to, assigned_to),
    current_department_id = coalesce(p_department_id, current_department_id),
    operations_user_id = coalesce(p_assigned_to, operations_user_id),
    stage_due_at = coalesce(p_stage_due, stage_due_at),
    next_action = coalesce(p_next_action, next_action),
    actual_delivery_date = case when v_new = 'delivered' then coalesce(actual_delivery_date, current_date) else actual_delivery_date end,
    updated_at = now()
  where id = p_order_id;

  insert into public.order_status_history (order_id, from_status, to_status, changed_by, note, changed_at, assigned_to, department_id, stage_due_at)
  values (p_order_id, v_old, v_new, auth.uid(), p_comment, now(), p_assigned_to, v_dept, p_stage_due);

  if p_department_id is not null or p_assigned_to is not null then
    insert into public.order_assignments (order_id, department_id, assigned_to, assigned_by, note)
    values (p_order_id, p_department_id, p_assigned_to, auth.uid(), coalesce(p_comment, 'Stage changed to ' || v_new::text));
  end if;

  if v_new is distinct from v_old then
    if v_new = 'procurement' then
      insert into public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      values ('Confirm supplier availability', p_order_id, v_dept, p_assigned_to, auth.uid(), coalesce(p_stage_due, current_date + 2), p_comment, 'open', 2);
    elsif v_new = 'printing' then
      insert into public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      values ('Complete logo printing / customization', p_order_id, v_dept, p_assigned_to, auth.uid(), coalesce(p_stage_due, current_date + 3), p_comment, 'open', 2);
    elsif v_new = 'quality_check' then
      insert into public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      values ('Quality check finished goods', p_order_id, v_dept, p_assigned_to, auth.uid(), coalesce(p_stage_due, current_date + 1), p_comment, 'open', 1);
    elsif v_new in ('ready_to_dispatch','dispatched') then
      insert into public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      values ('Book courier and upload tracking', p_order_id, v_dept, p_assigned_to, auth.uid(), coalesce(p_stage_due, current_date + 1), p_comment, 'open', 2);
    elsif v_new = 'delivered' then
      insert into public.tasks (title, order_id, department_id, assigned_to, created_by, due_at, description, status, priority)
      values ('Generate invoice', p_order_id, (select id from departments where slug = 'accounts' limit 1), (select manager_id from departments where slug = 'accounts' limit 1), auth.uid(), current_date + 1, p_comment, 'open', 1);
    end if;
  end if;

  perform public.notify_users('internal', v_company, 'Order ' || v_ord || ' moved to ' || replace(v_new::text, '_', ' '), coalesce(p_comment, ''), '/crm/orders/' || p_order_id::text);

  -- Customer-facing wording follows the eight SOW stages.
  v_client_label := case v_new
      when 'created' then 'received'
      when 'confirmed' then 'in planning'
      when 'procurement' then 'in procurement'
      when 'printing' then 'in printing'
      when 'quality_check' then 'in quality check'
      when 'ready_to_dispatch' then 'being packed'
      when 'dispatched' then 'in transit'
      when 'delivered' then 'delivered'
      when 'in_progress' then 'in production'
      else replace(v_new::text, '_', ' ')
    end;
  perform public.notify_users('client', v_company, 'Your order ' || v_ord || ' is now ' || v_client_label, '', '/portal/orders/' || p_order_id::text);
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 2. Sample movements: allow the team location
-- ---------------------------------------------------------------------------
alter table public.sample_movements drop constraint if exists sample_movements_from_holder_check;
alter table public.sample_movements drop constraint if exists sample_movements_to_holder_check;
alter table public.sample_movements add constraint sample_movements_from_holder_check
  check (from_holder = any (array['supplier'::text, 'office'::text, 'client'::text, 'team'::text]));
alter table public.sample_movements add constraint sample_movements_to_holder_check
  check (to_holder = any (array['supplier'::text, 'office'::text, 'client'::text, 'team'::text]));

-- The return type changes (void -> uuid, the movement id the app links fulfilled requests to), which CREATE OR
-- REPLACE cannot do, so the old definition is dropped first. Same arguments, same permission check.
drop function if exists public.move_sample(uuid, integer, text, text, uuid, uuid, numeric, text);

create function public.move_sample(
  p_product_id uuid, p_quantity integer, p_from text, p_to text,
  p_company_id uuid default null, p_requirement_id uuid default null, p_cost numeric default 0, p_note text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_row public.sample_stock%rowtype;
  v_movement uuid;
begin
  if not public.has_any_role(array['admin','sales','operations']::public.app_role[]) then
    raise exception 'Not permitted';
  end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Quantity must be positive'; end if;
  if p_from not in ('supplier','office','client','team') or p_to not in ('supplier','office','client','team') or p_from = p_to then
    raise exception 'Invalid sample location';
  end if;
  insert into public.sample_stock (product_id) values (p_product_id) on conflict (product_id) do nothing;
  -- The row lock makes concurrent moves of the same product queue up, so counts can never go wrong.
  select * into v_row from public.sample_stock where product_id = p_product_id for update;
  if p_from = 'office' and v_row.in_office < p_quantity then raise exception 'Not enough samples in office'; end if;
  if p_from = 'client' and v_row.with_client < p_quantity then raise exception 'Not enough samples with client'; end if;
  if p_from = 'supplier' and v_row.pending_supplier < p_quantity then raise exception 'Not enough samples pending supplier'; end if;
  if p_from = 'team' and v_row.with_team < p_quantity then raise exception 'Not enough samples with the team'; end if;
  update public.sample_stock set
    in_office = in_office + case when p_to = 'office' then p_quantity else 0 end - case when p_from = 'office' then p_quantity else 0 end,
    with_client = with_client + case when p_to = 'client' then p_quantity else 0 end - case when p_from = 'client' then p_quantity else 0 end,
    pending_supplier = pending_supplier + case when p_to = 'supplier' then p_quantity else 0 end - case when p_from = 'supplier' then p_quantity else 0 end,
    with_team = with_team + case when p_to = 'team' then p_quantity else 0 end - case when p_from = 'team' then p_quantity else 0 end
  where product_id = p_product_id;
  -- Stock change and ledger row are one transaction: if the insert fails, the stock change is rolled back too.
  insert into public.sample_movements (product_id, quantity, from_holder, to_holder, company_id, requirement_id, cost, note, created_by)
  values (p_product_id, p_quantity, p_from, p_to, p_company_id, p_requirement_id, coalesce(p_cost, 0), p_note, auth.uid())
  returning id into v_movement;
  return v_movement;
end;
$fn$;

revoke all on function public.move_sample(uuid, integer, text, text, uuid, uuid, numeric, text) from public, anon;
grant execute on function public.move_sample(uuid, integer, text, text, uuid, uuid, numeric, text) to authenticated;

-- Receiving samples into the office (supplier -> office) as one transaction: stock row created or topped up,
-- unit cost kept when none is given, and the ledger row written together with it.
create or replace function public.receive_sample(p_product_id uuid, p_quantity integer, p_unit_cost numeric default 0, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_movement uuid;
begin
  if not public.has_any_role(array['admin','sales','operations']::public.app_role[]) then
    raise exception 'Not permitted';
  end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Quantity must be positive'; end if;
  if p_unit_cost is null or p_unit_cost < 0 then raise exception 'Unit cost cannot be negative'; end if;
  insert into public.sample_stock (product_id, in_office, unit_cost)
  values (p_product_id, p_quantity, coalesce(p_unit_cost, 0))
  on conflict (product_id) do update
    set in_office = public.sample_stock.in_office + excluded.in_office,
        unit_cost = coalesce(nullif(p_unit_cost, 0), public.sample_stock.unit_cost);
  insert into public.sample_movements (product_id, quantity, from_holder, to_holder, cost, note, created_by)
  values (p_product_id, p_quantity, 'supplier', 'office', coalesce(p_unit_cost, 0), coalesce(p_note, 'Received into office sample stock'), auth.uid())
  returning id into v_movement;
  return v_movement;
end;
$fn$;

revoke all on function public.receive_sample(uuid, integer, numeric, text) from public, anon;
grant execute on function public.receive_sample(uuid, integer, numeric, text) to authenticated;

-- Verification:
-- select proname, prorettype::regtype from pg_proc where proname in ('move_sample', 'receive_sample');   -- both uuid
-- select column_name from information_schema.columns where table_name = 'order_status_history' and column_name in ('assigned_to','department_id','stage_due_at');
-- select conname, pg_get_constraintdef(oid) from pg_constraint where conname like 'sample_movements_%_holder_check';

-- >>> migrations/20261035_order_cost_protection.sql
-- Order cost protection (SOW 3.4 / 6: costs and margins never reach customers or unauthorised roles).
--
-- Problem: row-level security cannot hide individual columns, so any signed-in user who could read an
-- order row (a client for their own company, a sales user for their own orders) could also read
-- orders.product_cost / printing_cost / courier_cost / other_cost / total_cost / gross_profit and
-- order_items.supplier_cost_snapshot by calling the data API directly, even though the pages hide them.
--
-- Fix: withdraw table-wide SELECT from the API roles and grant SELECT on every column EXCEPT the cost
-- columns. Authorised staff read costs through the two SECURITY DEFINER functions below, which check the
-- caller's role / permission. The application (src/lib/orders/costs.ts) already uses these functions and
-- falls back to direct reads only while this migration is not applied.
--
-- Defaults (secure; the business decision on who may see costs is still open and is NOT guessed here):
--   order costs and margin:      admin, accounts, management   (the same roles the app already allowed)
--   supplier cost on order line: anyone holding the suppliers.cost_view permission
-- Changing who may see them later means editing ONE line in the matching function, not the table grants.
--
-- Additive and idempotent. Apply after 20261034_order_history_handoff_and_sample_team.sql, manually.
-- IMPORTANT: after this runs, `select *` on public.orders or public.order_items fails for API users
-- (permission denied). The app has been changed to list columns explicitly. If a column is added to either
-- table later, re-run the DO block at the bottom so the new column is readable.

-- ---------------------------------------------------------------------------
-- 1. Permission-checked readers
-- ---------------------------------------------------------------------------
create or replace function public.order_cost_summary(p_order_ids uuid[])
returns table (
  order_id uuid,
  product_cost numeric,
  printing_cost numeric,
  courier_cost numeric,
  other_cost numeric,
  total_cost numeric,
  gross_profit numeric
)
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  -- Edit this role list to change who may see order costs and margin.
  if not public.has_any_role(array['admin', 'accounts', 'management']::public.app_role[]) then
    raise exception 'Not permitted to view order costs';
  end if;
  return query
    select o.id, o.product_cost, o.printing_cost, o.courier_cost, o.other_cost, o.total_cost, o.gross_profit
    from public.orders o
    where o.id = any (p_order_ids);
end;
$fn$;

create or replace function public.order_item_supplier_costs(p_order_id uuid)
returns table (item_id uuid, supplier_cost_snapshot numeric)
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not public.has_permission('suppliers.cost_view') then
    raise exception 'Not permitted to view supplier costs';
  end if;
  -- (This function runs with the owner's rights, so row-level security does not apply inside it: the
  -- permission check above is the gate. The page calling it has already loaded the order under the caller's scope.)
  return query
    select oi.id, oi.supplier_cost_snapshot
    from public.order_items oi
    where oi.order_id = p_order_id;
end;
$fn$;

revoke all on function public.order_cost_summary(uuid[]) from public, anon;
revoke all on function public.order_item_supplier_costs(uuid) from public, anon;
grant execute on function public.order_cost_summary(uuid[]) to authenticated;
grant execute on function public.order_item_supplier_costs(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Column-level SELECT: everything except the cost columns
-- ---------------------------------------------------------------------------
do $do$
declare
  v_cols text;
begin
  -- orders
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'orders'
    and column_name not in ('product_cost', 'printing_cost', 'courier_cost', 'other_cost', 'total_cost', 'gross_profit');
  if v_cols is not null then
    execute 'revoke select on public.orders from anon, authenticated';
    execute format('grant select (%s) on public.orders to authenticated', v_cols);
  end if;

  -- order_items
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'order_items'
    and column_name not in ('supplier_cost_snapshot');
  if v_cols is not null then
    execute 'revoke select on public.order_items from anon, authenticated';
    execute format('grant select (%s) on public.order_items to authenticated', v_cols);
  end if;
end
$do$;

-- INSERT / UPDATE / DELETE privileges are untouched, so saving costs (UPDATE) and the SECURITY DEFINER
-- functions that write them (recalc_order_cost, convert_quotation_to_order, advance_order_stage) work as before.
-- The service role keeps full access.

-- ---------------------------------------------------------------------------
-- Verification (run as the SQL Editor owner, then test through the app as each role):
-- select column_name, grantee, privilege_type from information_schema.column_privileges
--  where table_schema = 'public' and table_name = 'orders' and grantee = 'authenticated'
--    and column_name in ('order_value', 'product_cost', 'gross_profit');
--   -- expect order_value present; product_cost and gross_profit ABSENT
-- select column_name from information_schema.column_privileges
--  where table_schema = 'public' and table_name = 'order_items' and grantee = 'authenticated'
--    and column_name = 'supplier_cost_snapshot';                      -- expect no row
-- Through the data API as a client user, a sales user and an operations user:
--   GET /rest/v1/orders?select=product_cost        -> 403 permission denied
--   GET /rest/v1/orders?select=*                   -> 403 permission denied
--   GET /rest/v1/orders?select=id,order_value      -> works (RLS still limits the rows)
-- As admin / accounts / management: order detail Financials tab shows costs; as sales/operations it does not.

-- >>> migrations/20261036_rate_limits.sql
-- Rate limiting for anonymous public actions (enquiry form, personalisation uploads, order lookup).
-- Additive and idempotent. Apply after 20261035_order_cost_protection.sql, manually in the SQL Editor.
-- The application falls back to a per-instance in-memory window while this is not applied.
--
-- Callers pass a HASHED client key (never a raw IP address). The table has RLS enabled and NO policies, so the
-- API roles cannot read or write it; only the SECURITY DEFINER function below (called with the service role) can.

create table if not exists public.rate_limit_events (
  id bigint generated always as identity primary key,
  bucket text not null,
  key_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_events_lookup_idx on public.rate_limit_events (bucket, key_hash, created_at desc);

alter table public.rate_limit_events enable row level security;
revoke all on public.rate_limit_events from anon, authenticated;

-- Returns true when the call is allowed (and records it), false when the key is over the limit for the window.
create or replace function public.rate_limit_check(p_bucket text, p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_count integer;
begin
  if p_bucket is null or p_key is null or p_max < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate limit arguments';
  end if;
  -- Serialise concurrent checks for the same key so two simultaneous requests cannot both slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended(p_bucket || ':' || p_key, 0));
  -- Keep the table small: drop this key's expired events, and a little old data from everyone.
  delete from public.rate_limit_events
   where bucket = p_bucket and key_hash = p_key and created_at < now() - make_interval(secs => p_window_seconds);
  delete from public.rate_limit_events where created_at < now() - interval '2 days' and id in (
    select id from public.rate_limit_events where created_at < now() - interval '2 days' limit 200
  );
  select count(*) into v_count from public.rate_limit_events
   where bucket = p_bucket and key_hash = p_key and created_at >= now() - make_interval(secs => p_window_seconds);
  if v_count >= p_max then
    return false;
  end if;
  insert into public.rate_limit_events (bucket, key_hash) values (p_bucket, p_key);
  return true;
end;
$fn$;

revoke all on function public.rate_limit_check(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_check(text, text, integer, integer) to service_role;

-- Verification (as the SQL Editor owner):
-- select public.rate_limit_check('test', 'k', 2, 60);   -- true
-- select public.rate_limit_check('test', 'k', 2, 60);   -- true
-- select public.rate_limit_check('test', 'k', 2, 60);   -- false (third call in the window)
-- delete from public.rate_limit_events where bucket = 'test';
-- select rowsecurity from pg_tables where tablename = 'rate_limit_events';   -- true

-- >>> migrations/20261037_product_cost_protection.sql
-- Product cost protection (SOW 3.4 / 6: costs, margins and internal notes never reach customers or unauthorised roles).
--
-- Two real exposures, both visible through the data API regardless of what the pages hide:
--
--  1. public.products carries supplier_cost, internal_margin and internal_notes, and the policy
--     products_public_catalogue_select lets ANON and every signed-in user (including client users) read every
--     column of every active public-catalogue product, so those three columns could be read with the public
--     anon key. Internal roles (sales, operations ...) could also read them for any product.
--  2. public.product_suppliers.supplier_cost is readable by every internal role (policy: is_internal()), not just
--     those holding the suppliers.cost_view permission.
--
-- Fix (same technique as 20261035 for orders): withdraw table-wide SELECT from the API roles and grant SELECT on
-- every column EXCEPT the cost columns. Authorised staff read the withheld columns through SECURITY DEFINER
-- functions that check the caller. The application (src/lib/products/costs.ts) already uses them and falls back
-- to direct reads only until this migration is applied.
--
-- Defaults (secure; the business decision on who may see costs is still open and is NOT guessed here):
--   products.supplier_cost / internal_margin / internal_notes: admin, accounts, management (what the app already allowed)
--   product_suppliers.supplier_cost:                           anyone holding suppliers.cost_view
-- To change who may see them later, edit ONE line in the matching function below.
--
-- Additive and idempotent. Apply after 20261036_rate_limits.sql, manually in the SQL Editor.
-- IMPORTANT: afterwards `select *` on public.products or public.product_suppliers fails for API users (permission
-- denied). The app now lists columns explicitly. If a column is added to either table later, re-run the DO block at
-- the bottom so the new column is readable.
-- Left as they were: sample_stock.unit_cost and sample_movements.cost (sample purchase cost; internal roles only,
-- who may see it is a business decision), and every other column of these tables.

-- ---------------------------------------------------------------------------
-- 1. Permission-checked readers
-- ---------------------------------------------------------------------------
create or replace function public.product_cost_summary(p_product_ids uuid[])
returns table (product_id uuid, supplier_cost numeric, internal_margin numeric, internal_notes text)
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  -- Edit this role list to change who may see product cost, margin and internal notes.
  if not public.has_any_role(array['admin', 'accounts', 'management']::public.app_role[]) then
    raise exception 'Not permitted to view product costs';
  end if;
  return query
    select p.id, p.supplier_cost, p.internal_margin, p.internal_notes
    from public.products p
    where p.id = any (p_product_ids);
end;
$fn$;

create or replace function public.product_supplier_costs(p_mapping_ids uuid[])
returns table (id uuid, supplier_cost numeric)
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not public.has_permission('suppliers.cost_view') then
    raise exception 'Not permitted to view supplier costs';
  end if;
  return query
    select ps.id, ps.supplier_cost
    from public.product_suppliers ps
    where ps.id = any (p_mapping_ids);
end;
$fn$;

revoke all on function public.product_cost_summary(uuid[]) from public, anon;
revoke all on function public.product_supplier_costs(uuid[]) from public, anon;
grant execute on function public.product_cost_summary(uuid[]) to authenticated;
grant execute on function public.product_supplier_costs(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Column-level SELECT: everything except the cost columns
-- ---------------------------------------------------------------------------
do $do$
declare
  v_cols text;
begin
  -- products: anon needs the public catalogue columns (when no service role is configured), signed-in users the same.
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'products'
    and column_name not in ('supplier_cost', 'internal_margin', 'internal_notes');
  if v_cols is not null then
    execute 'revoke select on public.products from anon, authenticated';
    execute format('grant select (%s) on public.products to anon, authenticated', v_cols);
  end if;

  -- product_suppliers: signed-in users only (anon never had access)
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'product_suppliers'
    and column_name not in ('supplier_cost');
  if v_cols is not null then
    execute 'revoke select on public.product_suppliers from anon, authenticated';
    execute format('grant select (%s) on public.product_suppliers to authenticated', v_cols);
  end if;
end
$do$;

-- INSERT / UPDATE / DELETE privileges are untouched, so saving a product's cost or a supplier mapping's cost
-- (UPDATE) and the SECURITY DEFINER functions that read them (convert_quotation_to_order, advance_order_stage ...)
-- work as before. The service role keeps full access.

-- ---------------------------------------------------------------------------
-- Verification (as the SQL Editor owner, then through the data API as each role):
-- select column_name from information_schema.column_privileges
--  where table_schema = 'public' and table_name = 'products' and grantee in ('anon', 'authenticated')
--    and column_name in ('supplier_cost', 'internal_margin', 'internal_notes');          -- expect NO rows
-- select count(*) from information_schema.column_privileges
--  where table_schema = 'public' and table_name = 'products' and grantee = 'anon' and column_name = 'price';  -- expect 1
-- select column_name from information_schema.column_privileges
--  where table_schema = 'public' and table_name = 'product_suppliers' and grantee = 'authenticated'
--    and column_name = 'supplier_cost';                                                  -- expect NO rows
-- With the anon key (no login):
--   GET /rest/v1/products?select=supplier_cost,internal_margin  -> 401/403 permission denied
--   GET /rest/v1/products?select=*                              -> permission denied
--   GET /rest/v1/products?select=id,name,price                  -> still works for active public-catalogue products
-- As a client, sales and operations user: the same three calls behave the same; product_suppliers?select=supplier_cost is denied.
-- As admin / accounts / management: the product page shows cost and margin; as sales / operations it does not.
-- As a user holding suppliers.cost_view: supplier mapping costs show on the product and supplier pages.

-- >>> migrations/20261038_security_hardening.sql
-- Security hardening found by the self-audit. Additive and idempotent. NOT YET APPLIED.
-- Run AFTER 20261037. No business rows are deleted or rewritten; the only data change is repairing the
-- link text of existing in-app notifications whose path pointed at a page that does not exist.
--
-- 1. handle_new_user: stop trusting role / company_id sent by the visitor.
-- 2. Staff can no longer change a requirement's workflow stage by writing the column directly.
-- 3. quotation_accepted_items / _total: respect the caller's access (they leaked other companies' quotation lines).
-- 4. payments: a payment can never push an invoice past its amount, even under concurrent inserts.
-- 5. notifications: clients cannot create notifications; users can only change the read flag.
-- 6. Broken notification links repaired.
-- 8. Audit log: cost and margin figures are no longer copied into audit_logs, and a user can no longer read
--    cost-bearing audit rows just because they made the change; only internal users may write audit rows.
-- 7. tasks.status accepts 'blocked' (the task screens already offer it; the old check rejected it).

-- ---------------------------------------------------------------------------
-- 1. New-user trigger.
-- A visitor can call Supabase Auth directly with any user_metadata, so role and company_id from user_metadata
-- must never decide a profile. Only raw_app_meta_data (settable by the service role / admin API only) may.
-- The default is the least-privileged role; every in-app flow (client login, team invite, portal invite)
-- sets the real role and company on the profile explicitly right after creating the user.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_role public.app_role := 'client_user';
  v_company uuid := null;
begin
  begin
    if new.raw_app_meta_data ? 'role' then
      v_role := (new.raw_app_meta_data->>'role')::public.app_role;
    end if;
    v_company := nullif(new.raw_app_meta_data->>'company_id', '')::uuid;
  exception when others then
    v_role := 'client_user';
    v_company := null;
  end;
  insert into public.profiles (id, full_name, email, role, company_id)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)),
    new.email,
    v_role,
    v_company
  )
  on conflict (id) do nothing;
  return new;
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 2. Workflow stage guard. The SECURITY DEFINER functions (requirement_transition, the quotation sync trigger)
-- run as the table owner; a direct API write runs as 'authenticated' (or 'anon') and is refused.
-- ---------------------------------------------------------------------------
create or replace function public.requirement_workflow_guard()
returns trigger
language plpgsql
set search_path = public
as $fn$
begin
  if current_user in ('authenticated', 'anon') then
    if new.workflow_stage is distinct from old.workflow_stage
       or new.submitted_at is distinct from old.submitted_at
       or new.admin_decided_at is distinct from old.admin_decided_at
       or new.admin_decided_by is distinct from old.admin_decided_by
       or new.client_confirmed_at is distinct from old.client_confirmed_at
       or new.client_confirmed_by is distinct from old.client_confirmed_by
       or new.selection_submitted_at is distinct from old.selection_submitted_at
       or new.selection_decided_at is distinct from old.selection_decided_at
       or new.selection_decided_by is distinct from old.selection_decided_by
       or new.decision_note is distinct from old.decision_note
       or new.company_id is distinct from old.company_id then
      raise exception 'Workflow fields change only through the requirement workflow';
    end if;
    -- A requirement inside the client workflow keeps its approved scope fixed once it has been approved.
    if old.workflow_stage is not null
       and old.workflow_stage not in ('submitted', 'changes_requested', 'admin_rejected')
       and (new.budget is distinct from old.budget or new.quantity is distinct from old.quantity) then
      raise exception 'The approved budget and quantity cannot be edited after approval';
    end if;
  end if;
  return new;
end;
$fn$;

drop trigger if exists requirements_workflow_guard on public.requirements;
create trigger requirements_workflow_guard before update on public.requirements
  for each row execute function public.requirement_workflow_guard();

-- ---------------------------------------------------------------------------
-- 3. Accepted-lines helpers run with the CALLER's rights, so row-level security on quotation_items and
-- quotations decides what is visible. The definer functions that call them run as the owner and are unaffected.
-- ---------------------------------------------------------------------------
create or replace function public.quotation_accepted_items(p_quotation_id uuid)
returns setof public.quotation_items
language sql
stable
security invoker
set search_path = public
as $fn$
  select qi.*
  from public.quotation_items qi
  where qi.quotation_id = p_quotation_id
    and (
      qi.client_decision = 'accepted'
      or not exists (
        select 1 from public.quotation_items d
        where d.quotation_id = p_quotation_id and d.client_decision <> 'pending'
      )
    );
$fn$;

create or replace function public.quotation_accepted_total(p_quotation_id uuid)
returns numeric
language plpgsql
stable
security invoker
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_sub numeric(14,2);
  v_disc numeric(14,2);
  v_tax numeric(14,2);
begin
  select * into q from public.quotations where id = p_quotation_id;
  if not found then return 0; end if;
  select coalesce(sum(quantity * unit_price), 0) into v_sub from public.quotation_accepted_items(p_quotation_id);
  v_disc := round(v_sub * q.discount_percent / 100, 2);
  v_tax := round((v_sub - v_disc) * q.tax_percent / 100, 2);
  return v_sub - v_disc + v_tax;
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. No overpayment. The invoice row is locked so two concurrent payments cannot both fit.
-- ---------------------------------------------------------------------------
create or replace function public.payments_no_overpay()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_amount numeric(14,2);
  v_other numeric(14,2);
begin
  if new.amount is null or new.amount <= 0 then raise exception 'A payment must be greater than zero'; end if;
  select amount into v_amount from public.invoices where id = new.invoice_id for update;
  if not found then raise exception 'Invoice not found'; end if;
  select coalesce(sum(amount), 0) into v_other from public.payments
    where invoice_id = new.invoice_id and (tg_op = 'INSERT' or id <> new.id);
  if v_other + new.amount > v_amount then
    raise exception 'Payments (%) would exceed the invoice amount (%)', v_other + new.amount, v_amount;
  end if;
  return new;
end;
$fn$;

drop trigger if exists payments_no_overpay on public.payments;
create trigger payments_no_overpay before insert or update of amount, invoice_id on public.payments
  for each row execute function public.payments_no_overpay();

-- ---------------------------------------------------------------------------
-- 5. Notifications: written by definer functions and the service role only; a user may only mark their own as read.
-- ---------------------------------------------------------------------------
drop policy if exists notifications_insert_internal on public.notifications;
create policy notifications_insert_internal on public.notifications as permissive for insert to authenticated
  with check (is_internal());

drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications as permissive for update to authenticated
  using (
    (audience = 'internal' and is_internal())
    or (audience = 'client' and is_client() and company_id = client_company_id() and (user_id is null or user_id = auth.uid()))
  )
  with check (
    (audience = 'internal' and is_internal())
    or (audience = 'client' and is_client() and company_id = client_company_id() and (user_id is null or user_id = auth.uid()))
  );

revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Repair links that pointed at pages that do not exist (/orders/<id>, /quotations/<id> -> under /crm).
-- ---------------------------------------------------------------------------
update public.notifications
set link = '/crm' || link
where audience = 'internal' and (link like '/orders/%' or link like '/quotations/%');

-- ---------------------------------------------------------------------------
-- 7. Tasks: the screens offer 'Blocked' but the check constraint refused it.
-- ---------------------------------------------------------------------------
alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check
  check (status = any (array['open'::text, 'in_progress'::text, 'blocked'::text, 'done'::text, 'cancelled'::text]));

-- ---------------------------------------------------------------------------
-- 8. Audit log and costs.
-- write_audit() stored to_jsonb(row) for orders and products, so product_cost, supplier_cost, internal_margin and
-- friends were copied into audit_logs, which an internal user can read for any change they made (audit_select:
-- user_id = auth.uid()). The trigger now removes those keys (names only are recorded), the own-rows read no longer
-- covers cost-bearing entities, and audit rows can only be written by internal users as themselves.
-- Existing audit rows are NOT rewritten: they stay readable by admin and management only (the roles allowed to see
-- costs by default). To scrub them as well, see the optional statement at the very bottom.
-- The key list below must match src/lib/audit-redact.ts (a test compares the two).
-- ---------------------------------------------------------------------------
create or replace function public.audit_redact(p_entity text, p_row jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $fn$
declare
  v_keys text[] := array['product_cost', 'printing_cost', 'courier_cost', 'other_cost', 'total_cost', 'gross_profit',
                         'supplier_cost', 'supplier_cost_snapshot', 'internal_margin'];
  v_present text[];
begin
  if p_row is null then return null; end if;
  if p_entity in ('products', 'product') then v_keys := v_keys || array['internal_notes']; end if;
  select coalesce(array_agg(k), array[]::text[]) into v_present from unnest(v_keys) k where p_row ? k;
  if cardinality(v_present) = 0 then return p_row; end if;
  return (p_row - v_keys) || jsonb_build_object('restricted_fields_changed', to_jsonb(v_present));
end;
$fn$;

create or replace function public.write_audit()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare v_action text;
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs(user_id, action, entity, entity_id, new_value)
    values (auth.uid(), 'create', tg_table_name, new.id, public.audit_redact(tg_table_name, to_jsonb(new)));
    return new;
  elsif tg_op = 'UPDATE' then
    v_action := 'update';
    if to_jsonb(new) ? 'status' and (to_jsonb(new)->>'status') is distinct from (to_jsonb(old)->>'status') then v_action := 'status_change';
    elsif to_jsonb(new) ? 'owner_id' and (to_jsonb(new)->>'owner_id') is distinct from (to_jsonb(old)->>'owner_id') then v_action := 'assignment_change'; end if;
    insert into public.audit_logs(user_id, action, entity, entity_id, previous_value, new_value)
    values (auth.uid(), v_action, tg_table_name, new.id, public.audit_redact(tg_table_name, to_jsonb(old)), public.audit_redact(tg_table_name, to_jsonb(new)));
    return new;
  else
    insert into public.audit_logs(user_id, action, entity, entity_id, previous_value)
    values (auth.uid(), 'delete', tg_table_name, old.id, public.audit_redact(tg_table_name, to_jsonb(old)));
    return old;
  end if;
end;
$fn$;

drop policy if exists audit_select on public.audit_logs;
create policy audit_select on public.audit_logs as permissive for select to public
  using (
    public.can_management_read()
    or (user_id = auth.uid() and entity not in ('orders', 'order_items', 'products', 'product', 'product_suppliers', 'product_supplier'))
  );

drop policy if exists audit_insert on public.audit_logs;
create policy audit_insert on public.audit_logs as permissive for insert to authenticated
  with check (is_internal() and (user_id is null or user_id = auth.uid()));

-- OPTIONAL, run by hand only after taking a backup and deciding that historic cost values should disappear from the
-- audit log (this rewrites existing audit rows, so it is NOT part of the migration):
--   update public.audit_logs
--   set previous_value = public.audit_redact(entity, previous_value), new_value = public.audit_redact(entity, new_value)
--   where entity in ('orders', 'order_items', 'products', 'product', 'product_suppliers', 'product_supplier');

-- Verification (run manually after applying):
-- select tgname from pg_trigger where tgname in ('requirements_workflow_guard', 'payments_no_overpay');
-- select proname, prosecdef from pg_proc where proname in ('quotation_accepted_items', 'quotation_accepted_total'); -- both false
-- select public.audit_redact('products', '{"name":"x","supplier_cost":5}'::jsonb); -- no supplier_cost, restricted_fields_changed present
-- select polname from pg_policy where polrelid = 'public.audit_logs'::regclass; -- audit_select, audit_insert
-- select column_name from information_schema.column_privileges where table_name = 'notifications' and grantee = 'authenticated' and privilege_type = 'UPDATE'; -- read_at only

-- >>> migrations/20261039_function_execute_hardening.sql
-- Function execution hardening, found by the read-only database inspection of the live project.
-- Additive and idempotent. NOT YET APPLIED. Run AFTER 20261038_security_hardening.sql, manually in the SQL Editor.
-- No business rows are changed. Nothing here widens any grant.
--
-- Findings this fixes (all verified against the live function source / ACLs, not assumed):
--  1. Supabase grants EXECUTE on every new public function to anon, so the public API key could call
--     SECURITY DEFINER functions that perform no caller check at all:
--       notify_users            -> anyone could insert in-app notifications (any company, any link text)
--       record_campaign_event   -> anyone could write catalogue activity rows
--       recalc_order_cost / recalc_quotation_totals / refresh_invoice_status -> unauthenticated writes
--     and functions whose own check is bypassed for a caller without a profile (see 2).
--  2. assign_order tested "v_role NOT IN (...)". current_role() is NULL for a caller without a profile, so the
--     test evaluated to NULL (not true) and the exception never fired: an anonymous caller could reassign orders.
--  3. has_any_role / is_admin / current_role ignored profiles.is_active (is_internal / is_client honour it), so a
--     deactivated staff account kept every can_*() privilege at database level.
--  4. client_mark_quotation_viewed and assign_order still wrote notification links to pages that do not exist.
--  5. recalc_order_cost stored "order value minus whatever costs exist" as gross profit, so an order with no (or only
--     partial) costs reported almost its whole value as profit. It now stores profit only when every cost component has
--     been entered (same rule as the application) and is restricted to the roles that may edit order costs.
--
-- The RLS predicate helpers (is_internal, is_client, is_admin, can_*, has_permission, client_company_id,
-- has_any_role, current_role) are deliberately LEFT executable by anon: policies call them while evaluating anon
-- requests, so revoking them would turn "0 rows" into "permission denied" for the public catalogue.

-- ---------------------------------------------------------------------------
-- 1. Deactivated users lose their role-based powers at database level too.
-- ---------------------------------------------------------------------------
create or replace function public.current_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $fn$
  select role from public.profiles where id = auth.uid() and is_active;
$fn$;

create or replace function public.has_any_role(roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select role = any(roles) from public.profiles where id = auth.uid() and is_active), false);
$fn$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid() and is_active), false);
$fn$;

-- ---------------------------------------------------------------------------
-- 2. assign_order: a caller without an active profile is refused (it used to pass), and the link points at /crm.
-- ---------------------------------------------------------------------------
create or replace function public.assign_order(p_order_id uuid, p_assigned_to uuid, p_department_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_role public.app_role;
  v_company uuid;
  v_ord text;
begin
  v_role := public.current_role();
  if v_role is null or v_role not in ('admin', 'operations', 'management') then
    raise exception 'Not allowed to assign orders';
  end if;
  select company_id, order_number into v_company, v_ord from public.orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;
  update public.orders
     set assigned_to = p_assigned_to, current_department_id = p_department_id,
         operations_user_id = coalesce(p_assigned_to, operations_user_id), updated_at = now()
   where id = p_order_id;
  insert into public.order_assignments (order_id, department_id, assigned_to, assigned_by, note)
  values (p_order_id, p_department_id, p_assigned_to, auth.uid(), p_note);
  perform public.notify_users('internal', v_company, 'Order ' || coalesce(v_ord, '') || ' was reassigned', coalesce(p_note, ''), '/crm/orders/' || p_order_id::text);
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 3. Client "viewed" marker: same behaviour, correct staff link.
-- ---------------------------------------------------------------------------
create or replace function public.client_mark_quotation_viewed(p_quotation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
begin
  if not public.is_client() then return; end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then return; end if;
  if q.company_id is distinct from public.client_company_id() then return; end if;
  if q.status = 'sent' then
    update public.quotations set status = 'viewed' where id = p_quotation_id;
    insert into public.quotation_history (quotation_id, from_status, to_status, changed_by)
    values (p_quotation_id, 'sent', 'viewed', auth.uid());
    perform public.notify_users('internal', q.company_id, 'Client viewed quotation', '', '/crm/quotations/' || p_quotation_id);
  end if;
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 4. record_campaign_event: only a signed-in internal user, or a client whose company the catalogue is assigned to.
-- (It is also called from the definer functions that accept a quotation; there auth.uid() is the real caller.)
-- ---------------------------------------------------------------------------
create or replace function public.record_campaign_event(p_campaign_id uuid, p_event_type text, p_payload jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if p_event_type is null or char_length(btrim(p_event_type)) not between 1 and 60 then
    raise exception 'Invalid event type';
  end if;
  if not public.is_internal() then
    if not (
      public.is_client()
      and exists (
        select 1 from public.campaigns c
        where c.id = p_campaign_id
          and (
            c.company_id = public.client_company_id()
            or exists (select 1 from public.campaign_companies cc where cc.campaign_id = c.id and cc.company_id = public.client_company_id())
          )
      )
    ) then
      raise exception 'Not permitted';
    end if;
  end if;
  insert into public.campaign_events (campaign_id, actor_id, event_type, payload)
  values (p_campaign_id, auth.uid(), p_event_type, coalesce(p_payload, '{}'::jsonb));
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 5. Who may execute what.
-- anon and PUBLIC lose EXECUTE on every function that is not an RLS predicate. Signed-in users keep the functions
-- the application calls with their own session; notify_users is only called by the service role (the application's
-- server code) and by the definer functions above, which run as the owner.
-- ---------------------------------------------------------------------------
revoke all on function public.notify_users(public.notification_audience, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.notify_users(public.notification_audience, uuid, text, text, text) to service_role;

revoke all on function public.record_campaign_event(uuid, text, jsonb) from public, anon;
revoke all on function public.recalc_order_cost(uuid) from public, anon;
revoke all on function public.recalc_quotation_totals(uuid) from public, anon;
revoke all on function public.refresh_invoice_status(uuid) from public, anon;
revoke all on function public.assign_order(uuid, uuid, uuid, text) from public, anon;
revoke all on function public.advance_order_stage(uuid, public.order_status, uuid, uuid, text, date, text) from public, anon;
revoke all on function public.convert_quotation_to_order(uuid) from public, anon;
revoke all on function public.duplicate_quotation(uuid) from public, anon;
revoke all on function public.client_respond_quotation(uuid, boolean, text) from public, anon;
revoke all on function public.client_mark_quotation_viewed(uuid) from public, anon;
revoke all on function public.client_set_campaign_status(uuid, public.campaign_status) from public, anon;
revoke all on function public.provision_client_user(text, text, text, uuid, public.app_role) from public, anon;

-- The service role keeps every function (the application's server code and cron jobs use it).
grant execute on function public.record_campaign_event(uuid, text, jsonb) to authenticated, service_role;
grant execute on function public.recalc_order_cost(uuid) to authenticated, service_role;
grant execute on function public.recalc_quotation_totals(uuid) to authenticated, service_role;
grant execute on function public.refresh_invoice_status(uuid) to authenticated, service_role;
grant execute on function public.assign_order(uuid, uuid, uuid, text) to authenticated, service_role;
grant execute on function public.advance_order_stage(uuid, public.order_status, uuid, uuid, text, date, text) to authenticated, service_role;
grant execute on function public.convert_quotation_to_order(uuid) to authenticated, service_role;
grant execute on function public.duplicate_quotation(uuid) to authenticated, service_role;
grant execute on function public.client_respond_quotation(uuid, boolean, text) to authenticated, service_role;
grant execute on function public.client_mark_quotation_viewed(uuid) to authenticated, service_role;
grant execute on function public.client_set_campaign_status(uuid, public.campaign_status) to authenticated, service_role;
grant execute on function public.provision_client_user(text, text, text, uuid, public.app_role) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. recalc_order_cost: same costing rule as the application (src/lib/orders/costing.ts), and only the roles that may
-- see and edit order costs (admin, accounts, management, as order_cost_summary) may call it.
-- Cost columns are NOT NULL default 0, so with this schema a stored 0 cannot be told from "not entered yet". Stored
-- gross_profit therefore means VERIFIED profit only: it is written when product, printing, courier and other cost are ALL
-- entered (> 0) and is 0 otherwise (the screen computes a clearly labelled provisional figure on the fly). Negative or NULL
-- components count as 0. A "confirmed zero" for a component needs a schema change, proposed (not made) in
-- docs/proposed/20261040_order_costs_confirmed.sql.
-- ---------------------------------------------------------------------------
create or replace function public.recalc_order_cost(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not public.has_any_role(array['admin', 'accounts', 'management']::public.app_role[]) then
    raise exception 'Not permitted to change order costing';
  end if;
  update public.orders set
    total_cost = greatest(coalesce(product_cost, 0), 0) + greatest(coalesce(printing_cost, 0), 0)
               + greatest(coalesce(courier_cost, 0), 0) + greatest(coalesce(other_cost, 0), 0),
    gross_profit = case
      when greatest(coalesce(product_cost, 0), 0) > 0 and greatest(coalesce(printing_cost, 0), 0) > 0
       and greatest(coalesce(courier_cost, 0), 0) > 0 and greatest(coalesce(other_cost, 0), 0) > 0
        then coalesce(order_value, 0) - (greatest(coalesce(product_cost, 0), 0) + greatest(coalesce(printing_cost, 0), 0)
                                         + greatest(coalesce(courier_cost, 0), 0) + greatest(coalesce(other_cost, 0), 0))
      else 0
    end
  where id = p_order_id;
end;
$fn$;

-- Verification (run manually after applying; every query should return the stated result):
-- select proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
--  where s.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
--    and proname not in ('is_internal','is_client','is_admin','current_role','has_any_role','has_permission','client_company_id',
--                        'can_crm','can_ops','can_finance','can_sales','can_management_read','can_orders_read','can_orders_write',
--                        'can_manage_team','can_client_admin',
--                        'handle_new_user','write_audit','track_order_status','prevent_lead_regression','protect_catalogue_access',
--                        'write_catalogue_access_audit','payments_refresh_invoice','payments_no_overpay',
--                        'quotation_requirement_guard','quotation_requirement_sync');   -- expect 0 rows
-- select has_function_privilege('authenticated', 'public.notify_users(public.notification_audience, uuid, text, text, text)', 'execute');  -- false
-- select has_function_privilege('service_role',  'public.notify_users(public.notification_audience, uuid, text, text, text)', 'execute');  -- true
-- select prosrc like '%v_role is null%' from pg_proc where proname = 'assign_order';                                                      -- true
-- select prosrc like '%is_active%' from pg_proc where proname in ('current_role', 'has_any_role', 'is_admin');                             -- true, true, true

-- >>> migrations/20261041_catalogue_responses.sql
-- Client responses to catalogues sent by staff (accept / select products / ask for changes).
-- ADDITIVE and idempotent: one new table, nothing existing is altered or rewritten. Safe to run more than once.
-- Run in the Supabase SQL editor for project zrfetfibatcuvwogyvjn AFTER 20261039_function_execute_hardening.sql.
--
-- Why a table of its own: a catalogue can be assigned to several companies, and the existing campaign_events
-- history is readable by every company the catalogue is assigned to, so a response stored there would leak one
-- company's selection to another. This table is company-scoped by row-level security.
--
-- Design:
--  * One OPEN response per (catalogue, company): resubmitting while it is still awaiting staff updates that row
--    (revision + 1) instead of creating a second one. Once staff process it, a later submission starts a new row.
--  * The client's selection is a snapshot (items jsonb: product, name, quantity, note, catalogue price). The
--    assigned catalogue itself (campaign_products) is never modified by a client.
--  * Writes happen only in the application's server code (service role) after it has checked the caller. There is
--    deliberately NO insert/update/delete policy for any API role.
--
-- Rollback: drop table public.catalogue_responses;   (nothing else depends on it)

create table if not exists public.catalogue_responses (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null,
  status text not null default 'submitted' check (status in ('submitted', 'processed')),
  comment text check (comment is null or char_length(comment) <= 2000),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  revision integer not null default 1 check (revision >= 1),
  submitted_at timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references public.profiles(id) on delete set null,
  requirement_id uuid references public.requirements(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- At most one open response per catalogue and company, so a double click or a retry cannot stack duplicates.
create unique index if not exists catalogue_responses_one_open
  on public.catalogue_responses (campaign_id, company_id) where status = 'submitted';
create index if not exists catalogue_responses_company_idx on public.catalogue_responses (company_id, status);
create index if not exists catalogue_responses_campaign_idx on public.catalogue_responses (campaign_id, status);
-- A requirement can come from at most one response (idempotent "create requirement from response").
create unique index if not exists catalogue_responses_one_per_requirement
  on public.catalogue_responses (requirement_id) where requirement_id is not null;

alter table public.catalogue_responses enable row level security;

drop policy if exists catalogue_responses_select_internal on public.catalogue_responses;
create policy catalogue_responses_select_internal on public.catalogue_responses for select
  using (can_crm() or can_ops() or can_finance() or can_management_read());

-- A client sees only their own company's responses.
drop policy if exists catalogue_responses_select_client on public.catalogue_responses;
create policy catalogue_responses_select_client on public.catalogue_responses for select
  using (is_client() and company_id = client_company_id());

revoke all on table public.catalogue_responses from anon;
revoke insert, update, delete, truncate on table public.catalogue_responses from authenticated;
grant select on table public.catalogue_responses to authenticated;
grant all on table public.catalogue_responses to service_role;

drop trigger if exists set_updated_at_catalogue_responses on public.catalogue_responses;
create trigger set_updated_at_catalogue_responses
  before update on public.catalogue_responses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Verify (service role). Expected: relrowsecurity = true; 2 select policies; no write grants for authenticated; anon sees nothing.
-- select relrowsecurity from pg_class where oid = 'public.catalogue_responses'::regclass;
-- select policyname, cmd from pg_policies where tablename = 'catalogue_responses';
-- select privilege_type from information_schema.role_table_grants where table_name = 'catalogue_responses' and grantee = 'authenticated';

-- >>> migrations/20261103_gst_quote_maths.sql
-- NOT APPLIED - review before running
-- Migration: 20261103_gst_quote_maths.sql
-- Topic: P0 GST and Quotation maths, Quote->Order parity, Invoice GST split & numbering, Auto-overdue

-- 1. Org settings: seller_state
alter table public.org_settings
  add column if not exists seller_state text;
-- TODO(client): set org_settings.seller_state to the registered seller state (no default is invented here).

-- 2. Quotation items: taxable amount
alter table public.quotation_items
  add column if not exists taxable numeric(14,2) default 0 not null;

-- 3. Order items: discount_percent, tax_percent, taxable
alter table public.order_items
  add column if not exists discount_percent numeric(5,2) default 0 not null,
  add column if not exists tax_percent numeric(5,2) default 18 not null,
  add column if not exists taxable numeric(14,2) default 0 not null;

grant select (discount_percent, tax_percent, taxable) on public.order_items to authenticated;

-- 4. Invoices: GST breakdown, place of supply, overdue flag
alter table public.invoices
  add column if not exists place_of_supply_state text,
  add column if not exists seller_state text,
  add column if not exists taxable_amount numeric(14,2) default 0 not null,
  add column if not exists cgst_amount numeric(14,2) default 0 not null,
  add column if not exists sgst_amount numeric(14,2) default 0 not null,
  add column if not exists igst_amount numeric(14,2) default 0 not null,
  add column if not exists is_overdue boolean default false not null;

-- 5. Invoice items table
create table if not exists public.invoice_items (
  id uuid default gen_random_uuid() primary key,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  description text not null,
  hsn_code text,
  qty integer not null default 1,
  unit_price numeric(12,2) not null default 0,
  discount numeric(14,2) not null default 0,
  taxable numeric(14,2) not null default 0,
  gst_percent numeric(5,2) not null default 18,
  cgst numeric(14,2) not null default 0,
  sgst numeric(14,2) not null default 0,
  igst numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  created_at timestamptz default now() not null
);

create index if not exists invoice_items_invoice_id_idx on public.invoice_items(invoice_id);

alter table public.invoice_items enable row level security;

do $do$
begin
  if not exists (select 1 from pg_policies where tablename = 'invoice_items' and policyname = 'invoice_items_select') then
    create policy invoice_items_select on public.invoice_items as permissive for select to authenticated
      using (public.can_finance() or public.can_management_read() or exists (
        select 1 from public.invoices i
        where i.id = invoice_items.invoice_id and public.is_client() and i.company_id = public.client_company_id()
      ));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'invoice_items' and policyname = 'invoice_items_write') then
    create policy invoice_items_write on public.invoice_items as permissive for all to authenticated
      using (public.can_finance()) with check (public.can_finance());
  end if;
end
$do$;

grant select, insert, update, delete on public.invoice_items to authenticated, service_role;

-- 6. Concurrency-safe financial-year invoice counter
create table if not exists public.invoice_counters (
  financial_year text primary key,
  last_value integer not null default 0
);

-- Only next_invoice_number() (SECURITY DEFINER) touches the counter; no direct client access.
alter table public.invoice_counters enable row level security;
revoke all on public.invoice_counters from anon, authenticated;
grant select, insert, update on public.invoice_counters to service_role;

-- 7. next_invoice_number(): INV/<FY e.g. 2026-27>/0001 resetting April 1 (Asia/Kolkata)
create or replace function public.next_invoice_number()
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_now timestamp;
  v_year integer;
  v_month integer;
  v_fy_start integer;
  v_fy text;
  v_seq integer;
begin
  v_now := timezone('Asia/Kolkata', now());
  v_year := extract(year from v_now)::integer;
  v_month := extract(month from v_now)::integer;

  if v_month >= 4 then
    v_fy_start := v_year;
  else
    v_fy_start := v_year - 1;
  end if;
  v_fy := v_fy_start::text || '-' || right((v_fy_start + 1)::text, 2);

  insert into public.invoice_counters (financial_year, last_value)
  values (v_fy, 0)
  on conflict (financial_year) do nothing;

  select last_value + 1 into v_seq
  from public.invoice_counters
  where financial_year = v_fy
  for update;

  update public.invoice_counters
  set last_value = v_seq
  where financial_year = v_fy;

  return 'INV/' || v_fy || '/' || lpad(v_seq::text, 4, '0');
end;
$fn$;

revoke all on function public.next_invoice_number() from public, anon;
grant execute on function public.next_invoice_number() to authenticated, service_role;

-- 8. recalc_quotation_totals: per-line discount, post-discount header discount, per-line GST, exact reconciliation
create or replace function public.recalc_quotation_totals(p_quotation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_header public.quotations%rowtype;
  v_subtotal numeric(14,2) := 0;
  v_discount numeric(14,2) := 0;
  v_tax numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  r record;
  v_line_raw numeric(14,2);
  v_line_disc numeric(14,2);
  v_post_disc numeric(14,2);
  v_hdr_disc numeric(14,2);
  v_taxable numeric(14,2);
  v_tax_rate numeric(5,2);
  v_line_tax numeric(14,2);
  v_line_total numeric(14,2);
begin
  select * into v_header from public.quotations where id = p_quotation_id;
  if not found then return; end if;

  for r in
    select qi.id, qi.quantity, qi.unit_price, qi.discount_percent, qi.tax_percent
    from public.quotation_items qi
    where qi.quotation_id = p_quotation_id
    order by qi.id
  loop
    v_line_raw := round(r.quantity * r.unit_price, 2);
    v_line_disc := round(v_line_raw * coalesce(r.discount_percent, 0) / 100, 2);
    v_post_disc := v_line_raw - v_line_disc;
    v_hdr_disc := round(v_post_disc * coalesce(v_header.discount_percent, 0) / 100, 2);
    v_taxable := v_post_disc - v_hdr_disc;
    v_tax_rate := coalesce(r.tax_percent, v_header.tax_percent, 18);
    v_line_tax := round(v_taxable * v_tax_rate / 100, 2);
    v_line_total := v_taxable + v_line_tax;

    update public.quotation_items
    set taxable = v_taxable,
        line_total = v_line_total
    where id = r.id;

    v_subtotal := v_subtotal + v_line_raw;
    v_discount := v_discount + v_line_disc + v_hdr_disc;
    v_tax := v_tax + v_line_tax;
    v_total := v_total + v_line_total;
  end loop;

  update public.quotations
  set subtotal = v_subtotal,
      discount_amount = v_discount,
      tax_amount = v_tax,
      total = v_total
  where id = p_quotation_id;
end;
$fn$;

revoke all on function public.recalc_quotation_totals(uuid) from public, anon;
grant execute on function public.recalc_quotation_totals(uuid) to authenticated, service_role;

-- 9. quotation_accepted_total: recomputed total for accepted items only
create or replace function public.quotation_accepted_total(p_quotation_id uuid)
returns numeric
language plpgsql
stable
security invoker
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  r record;
  v_line_raw numeric(14,2);
  v_line_disc numeric(14,2);
  v_post_disc numeric(14,2);
  v_hdr_disc numeric(14,2);
  v_taxable numeric(14,2);
  v_tax_rate numeric(5,2);
  v_line_tax numeric(14,2);
  v_line_total numeric(14,2);
  v_total numeric(14,2) := 0;
begin
  select * into q from public.quotations where id = p_quotation_id;
  if not found then return 0; end if;

  for r in
    select qi.quantity, qi.unit_price, qi.discount_percent, qi.tax_percent
    from public.quotation_accepted_items(p_quotation_id) qi
  loop
    v_line_raw := round(r.quantity * r.unit_price, 2);
    v_line_disc := round(v_line_raw * coalesce(r.discount_percent, 0) / 100, 2);
    v_post_disc := v_line_raw - v_line_disc;
    v_hdr_disc := round(v_post_disc * coalesce(q.discount_percent, 0) / 100, 2);
    v_taxable := v_post_disc - v_hdr_disc;
    v_tax_rate := coalesce(r.tax_percent, q.tax_percent, 18);
    v_line_tax := round(v_taxable * v_tax_rate / 100, 2);
    v_line_total := v_taxable + v_line_tax;

    v_total := v_total + v_line_total;
  end loop;

  return v_total;
end;
$fn$;

revoke all on function public.quotation_accepted_total(uuid) from public, anon;
grant execute on function public.quotation_accepted_total(uuid) to authenticated, service_role;

-- 10. convert_quotation_to_order: order_items keep discount_percent, tax_percent, taxable, line_total; order_value = sum(line_total)
create or replace function public.convert_quotation_to_order(p_quotation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_order_id uuid;
  v_ops uuid;
  v_cost numeric := 0;
  v_item_count integer := 0;
  v_unknown_cost_lines integer := 0;
  v_value numeric := 0;
begin
  if not public.has_any_role(array['admin','sales','operations']::public.app_role[]) then
    raise exception 'Not permitted to convert quotations';
  end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status <> 'accepted' then raise exception 'Only accepted quotations can become orders'; end if;
  if exists (select 1 from public.orders where quotation_id = q.id) then
    select id into v_order_id from public.orders where quotation_id = q.id;
    return v_order_id;
  end if;

  select count(*) into v_item_count
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_item_count = 0 then
    raise exception 'Quotation has no accepted active catalogue products to convert';
  end if;

  select id into v_ops from public.departments where slug = 'operations';

  select count(*) filter (where p.supplier_cost is null or p.supplier_cost <= 0),
         coalesce(sum(p.supplier_cost * qi.quantity) filter (where p.supplier_cost > 0), 0)
    into v_unknown_cost_lines, v_cost
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_unknown_cost_lines > 0 then v_cost := 0; end if;

  v_value := public.quotation_accepted_total(q.id);

  insert into public.orders (
    order_number, company_id, contact_id, quotation_id, requirement_id, owner_id,
    order_value, expected_delivery_date, status, current_department_id, next_action,
    product_cost, total_cost, gross_profit, campaign_id
  ) values (
    public.next_order_number(), q.company_id, q.contact_id, q.id, q.requirement_id, q.owner_id,
    v_value, current_date + 21, 'created', v_ops, 'Confirm PO and assign operations',
    v_cost, v_cost, 0, q.campaign_id
  ) returning id into v_order_id;

  insert into public.order_items (order_id, product_id, description, quantity, unit_price, discount_percent, tax_percent, taxable, line_total)
  select
    v_order_id,
    qi.product_id,
    coalesce(qi.description, p.name),
    qi.quantity,
    qi.unit_price,
    coalesce(qi.discount_percent, 0),
    coalesce(qi.tax_percent, q.tax_percent, 18),
    round(
      (round(qi.quantity * qi.unit_price, 2) - round(round(qi.quantity * qi.unit_price, 2) * coalesce(qi.discount_percent, 0) / 100, 2))
      * (1 - coalesce(q.discount_percent, 0) / 100),
      2
    ),
    round(
      (round(qi.quantity * qi.unit_price, 2) - round(round(qi.quantity * qi.unit_price, 2) * coalesce(qi.discount_percent, 0) / 100, 2))
      * (1 - coalesce(q.discount_percent, 0) / 100),
      2
    ) + round(
      round(
        (round(qi.quantity * qi.unit_price, 2) - round(round(qi.quantity * qi.unit_price, 2) * coalesce(qi.discount_percent, 0) / 100, 2))
        * (1 - coalesce(q.discount_percent, 0) / 100),
        2
      ) * coalesce(qi.tax_percent, q.tax_percent, 18) / 100,
      2
    )
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';

  insert into public.order_assignments (order_id, department_id, assigned_by, note)
  values (v_order_id, v_ops, auth.uid(), 'Order received from accepted quotation');
  insert into public.tasks (title, order_id, department_id, created_by, due_at, description)
  values ('Confirm order and assign operations', v_order_id, v_ops, auth.uid(), current_date + 1, 'New order from quotation');

  if q.requirement_id is not null then
    update public.requirements set status = 'won' where id = q.requirement_id;
  end if;
  if q.campaign_id is not null then
    update public.campaigns set status = 'order_ready' where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, 'order_created', jsonb_build_object('order_id', v_order_id));
  end if;
  perform public.notify_users('internal', q.company_id, 'New order from accepted quotation', '', '/crm/orders/' || v_order_id::text);
  perform public.notify_users('client', q.company_id, 'Your order is confirmed', 'We have started fulfilment.', '/portal/orders');
  return v_order_id;
end;
$fn$;

revoke all on function public.convert_quotation_to_order(uuid) from public, anon;
grant execute on function public.convert_quotation_to_order(uuid) to authenticated, service_role;

-- 11. refresh_overdue_invoices(): marks past-due unpaid/partially_paid invoices as overdue
create or replace function public.refresh_overdue_invoices()
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_count integer := 0;
  v_today date;
begin
  v_today := (timezone('Asia/Kolkata', now()))::date;

  with updated as (
    update public.invoices
    set status = 'overdue',
        is_overdue = true,
        updated_at = now()
    where status in ('unpaid', 'partially_paid')
      and due_date < v_today
    returning id
  )
  select count(*) into v_count from updated;

  update public.invoices
  set is_overdue = false
  where status = 'paid' and is_overdue = true;

  return v_count;
end;
$fn$;

revoke all on function public.refresh_overdue_invoices() from public, anon;
grant execute on function public.refresh_overdue_invoices() to authenticated, service_role;

-- 12. refresh_invoice_status(uuid): updates status and overdue flag, runs refresh_overdue_invoices
create or replace function public.refresh_invoice_status(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_amount numeric(14,2);
  v_paid numeric(14,2);
  v_due date;
  v_status public.invoice_status;
  v_is_overdue boolean := false;
  v_today date;
begin
  perform public.refresh_overdue_invoices();

  v_today := (timezone('Asia/Kolkata', now()))::date;
  select amount, due_date into v_amount, v_due from public.invoices where id = p_invoice_id;
  if not found then return; end if;

  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = p_invoice_id;

  if v_paid >= v_amount then
    v_status := 'paid';
    v_is_overdue := false;
  elsif v_due < v_today then
    v_status := 'overdue';
    v_is_overdue := true;
  elsif v_paid > 0 then
    v_status := 'partially_paid';
    v_is_overdue := false;
  else
    v_status := 'unpaid';
    v_is_overdue := false;
  end if;

  update public.invoices
  set status = v_status,
      is_overdue = v_is_overdue,
      updated_at = now()
  where id = p_invoice_id;
end;
$fn$;

revoke all on function public.refresh_invoice_status(uuid) from public, anon;
grant execute on function public.refresh_invoice_status(uuid) to authenticated, service_role;

-- >>> migrations/20261103_role_rls_alignment.sql
-- NOT APPLIED - review before running
-- Role and RLS alignment:
-- 1. Management can read payables (aligning payables_select with PayablesPage requireStaff access)
-- 2. Accounts can save order costs (aligning orders_update with saveOrderCosting and recalc_order_cost permissions)
-- 3. Clients can read storage objects for mockups shared with their company

-- 1. Payables: allow management to read payables
drop policy if exists payables_select on public.payables;
create policy payables_select on public.payables as PERMISSIVE for SELECT to authenticated using (
  (can_finance() OR can_management_read() OR is_admin())
);

-- 2. Orders: allow finance/accounts to update orders for costing
drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders as PERMISSIVE for UPDATE to authenticated using (
  (can_orders_write() OR can_finance())
) with check (
  (can_orders_write() OR can_finance())
);

-- 3. Storage: allow clients to read storage objects for mockups shared with their company
drop policy if exists mockups_storage_select on storage.objects;
create policy mockups_storage_select on storage.objects as PERMISSIVE for SELECT to authenticated using (
  (bucket_id = 'mockups'::text) AND (
    can_sales() OR can_ops() OR is_admin() OR (
      is_client() AND EXISTS (
        SELECT 1 FROM public.mockups m
        WHERE (m.storage_path = name OR m.storage_path = ('mockups/'::text || name) OR name = ('mockups/'::text || m.storage_path))
          AND m.status IN ('shared', 'approved')
          AND (
            (m.requirement_id IN (SELECT requirements.id FROM public.requirements WHERE requirements.company_id = public.client_company_id()))
            OR
            (m.order_id IN (SELECT orders.id FROM public.orders WHERE orders.company_id = public.client_company_id()))
          )
      )
    )
  )
);

-- ===========================================================================
-- 20261106_platform_changes.sql (NOT APPLIED to the live database yet - see the migration file)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Products: separate B2B price and an optional per-product GST rate.
--    products.price stays the B2C SELLING price (GST-inclusive in the online store).
--    products.b2b_price is the corporate price; NULL means "same as the selling price".
--    products.gst_percent NULL means "use org_settings.default_tax_percent".
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists b2b_price numeric(12,2),
  add column if not exists gst_percent numeric(5,2);

do $fn$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_b2b_price_check') then
    alter table public.products add constraint products_b2b_price_check check (b2b_price is null or b2b_price >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_gst_percent_check') then
    alter table public.products add constraint products_gst_percent_check check (gst_percent is null or (gst_percent >= 0 and gst_percent <= 28));
  end if;
end
$fn$;

-- Products use column-level SELECT grants (20261038): new columns must be granted explicitly.
-- gst_percent is a tax rate and is safe to expose. b2b_price is the confidential corporate price:
-- do not grant it to anon or authenticated on the base table. Linked clients see it only as
-- client_products.price. Staff read it through staff_product_pricing.
grant select (gst_percent) on public.products to anon, authenticated;

create or replace view public.staff_product_pricing
  with (security_invoker = false)
as
select p.id, p.b2b_price, p.gst_percent
from public.products p
where public.has_any_role(array['admin','sales','accounts','management','operations']::public.app_role[]);

comment on view public.staff_product_pricing is
  'Staff-only B2B price and GST rate. Security definer so it can read products.b2b_price, which is not granted to authenticated on the base table.';

revoke all on public.staff_product_pricing from public, anon;
grant select on public.staff_product_pricing to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Client catalogue view: B2B price, and nothing at all for a user with no company.
--    Same column list and order as 20261031, so CREATE OR REPLACE keeps grants and dependants.
-- ---------------------------------------------------------------------------
create or replace view public.client_products
  with (security_invoker = false)
as
select
  p.id,
  p.name,
  p.sku,
  p.description,
  p.image_url,
  coalesce(p.b2b_price, p.price)::numeric(12,2) as price,
  p.moq,
  p.category_id,
  cat.name as category_name,
  p.subcategory_id,
  sub.name as subcategory_name,
  p.brand_id,
  b.name as brand_name,
  p.customization_enabled
from public.products p
left join public.categories cat on cat.id = p.category_id
left join public.subcategories sub on sub.id = p.subcategory_id
left join public.brands b on b.id = p.brand_id
where public.client_company_id() is not null
  and p.status = 'active'
  and p.catalogue_access <> 'none'
  and p.sales_channel in ('b2b', 'both')
  and coalesce(p.b2b_price, p.price) is not null
  and coalesce(p.b2b_price, p.price) > 0
  and p.image_url is not null
  and btrim(p.image_url) <> ''
  and p.name is not null
  and btrim(p.name) <> ''
  and cat.name is not null
  and (
    p.catalogue_access = 'all'
    or exists (
      select 1
      from public.company_product_access cpa
      where cpa.product_id = p.id
        and cpa.company_id = public.client_company_id()
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Standard shipping slabs for the online store, by number of units in the order.
--    [{ "max_units": 1, "charge": 80 }, { "max_units": 10, "charge": 120 }, { "max_units": null, "charge": 150 }]
--    max_units null = everything above the previous slab. An empty array falls back to delivery_charge.
-- ---------------------------------------------------------------------------
alter table public.org_settings
  add column if not exists shipping_slabs jsonb not null
    default '[{"max_units":1,"charge":80},{"max_units":10,"charge":120},{"max_units":null,"charge":150}]'::jsonb;

-- ---------------------------------------------------------------------------
-- 4. Promo codes (online store). Read and written only by staff in the CRM and by the server (service role)
--    at checkout; anonymous shoppers never read the table, they only submit a code.
-- ---------------------------------------------------------------------------
create table if not exists public.promo_codes (
  id uuid default gen_random_uuid() primary key,
  code text not null,
  description text,
  discount_type text not null default 'percent',
  discount_value numeric(12,2) not null,
  max_discount numeric(12,2),
  min_subtotal numeric(12,2) not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer,
  used_count integer not null default 0,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promo_codes_discount_type_check check (discount_type in ('percent', 'flat')),
  constraint promo_codes_discount_value_check check (discount_value > 0 and (discount_type <> 'percent' or discount_value <= 100)),
  constraint promo_codes_max_discount_check check (max_discount is null or max_discount > 0),
  constraint promo_codes_min_subtotal_check check (min_subtotal >= 0),
  constraint promo_codes_usage_limit_check check (usage_limit is null or usage_limit > 0),
  constraint promo_codes_used_count_check check (used_count >= 0),
  constraint promo_codes_dates_check check (starts_at is null or ends_at is null or ends_at > starts_at)
);

create unique index if not exists promo_codes_code_key on public.promo_codes (upper(code));

alter table public.promo_codes enable row level security;

do $do$
begin
  if not exists (select 1 from pg_policies where tablename = 'promo_codes' and policyname = 'promo_codes_staff_read') then
    create policy promo_codes_staff_read on public.promo_codes as permissive for select to authenticated
      using (public.has_any_role(array['admin','sales','accounts','management']::public.app_role[]));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'promo_codes' and policyname = 'promo_codes_admin_write') then
    create policy promo_codes_admin_write on public.promo_codes as permissive for all to authenticated
      using (public.has_any_role(array['admin']::public.app_role[]))
      with check (public.has_any_role(array['admin']::public.app_role[]));
  end if;
end
$do$;

revoke all on public.promo_codes from anon;
grant select, insert, update, delete on public.promo_codes to authenticated, service_role;

drop trigger if exists set_updated_at_promo_codes on public.promo_codes;
create trigger set_updated_at_promo_codes
  before update on public.promo_codes
  for each row execute function public.set_updated_at();

-- Counts one use of a promo code, at most once per checkout, and never past its usage limit.
-- Called by the server after a paid order is created. Service role only.
create or replace function public.redeem_promo_code(p_checkout_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_code text;
  v_claimed uuid;
begin
  update public.storefront_checkouts
     set promo_redeemed_at = now()
   where id = p_checkout_id
     and promo_code is not null
     and promo_redeemed_at is null
  returning id, promo_code into v_claimed, v_code;
  if v_claimed is null then
    return false;
  end if;
  update public.promo_codes
     set used_count = used_count + 1
   where upper(code) = upper(v_code);
  return true;
end
$fn$;

revoke all on function public.redeem_promo_code(uuid) from public, anon, authenticated;
grant execute on function public.redeem_promo_code(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Checkout: promo, GST breakup and optional company billing details.
--    total_amount stays what the customer pays. Prices are GST-inclusive, so
--    taxable_amount + gst_amount = (items after discount) + delivery.
-- ---------------------------------------------------------------------------
alter table public.storefront_checkouts
  add column if not exists unit_count integer not null default 0,
  add column if not exists promo_code text,
  add column if not exists discount_amount numeric not null default 0,
  add column if not exists promo_redeemed_at timestamptz,
  add column if not exists taxable_amount numeric not null default 0,
  add column if not exists gst_amount numeric not null default 0,
  add column if not exists billing_company_name text,
  add column if not exists billing_gstin text,
  add column if not exists billing_address text,
  add column if not exists billing_state text;

alter table public.storefront_checkout_items
  add column if not exists gst_percent numeric(5,2);

-- ---------------------------------------------------------------------------
-- 6. Invoices: buyer details printed on the invoice when they differ from the CRM company
--    (an online customer who asked for a GST invoice in their company's name).
-- ---------------------------------------------------------------------------
alter table public.invoices
  add column if not exists buyer_name text,
  add column if not exists buyer_gstin text,
  add column if not exists buyer_address text,
  add column if not exists buyer_state text;

-- ---------------------------------------------------------------------------
-- 7. Courier tracking: a tracking link and dispatch notes per order, and an optional link template per courier
--    ("https://courier.example/track?awb={awb}").
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists tracking_url text,
  add column if not exists dispatch_notes text;

-- Orders use column-level SELECT grants (20261035): grant the new customer-safe columns.
grant select (tracking_url, dispatch_notes) on public.orders to authenticated;

alter table public.courier_partners
  add column if not exists tracking_url_template text;

-- ---------------------------------------------------------------------------
-- 8. Corporate product types used by the portal's "shop by type" filter. Inserted only if missing.
-- ---------------------------------------------------------------------------
insert into public.subcategories (category_id, name)
select c.id, s.name
from (values
  ('Drinkware', 'Bottles'),
  ('Drinkware', 'Flasks'),
  ('Drinkware', 'Mugs'),
  ('Desk & Stationery', 'Pens'),
  ('Desk & Stationery', 'Notebooks'),
  ('Desk & Stationery', 'Diaries'),
  ('Apparel', 'Caps'),
  ('Home & Lifestyle', 'Keychains')
) as s(category_name, name)
join public.categories c on c.name = s.category_name
on conflict (category_id, name) do nothing;

-- ===========================================================================
-- 20261114b_lock_invoice_number.sql (NOT APPLIED - see the migration file)
-- ===========================================================================
do $fn$
begin
  if to_regprocedure('public.next_invoice_number()') is not null then
    revoke all on function public.next_invoice_number() from public, anon, authenticated;
    grant execute on function public.next_invoice_number() to service_role;
  end if;
  if to_regprocedure('public.next_order_number()') is not null then
    revoke all on function public.next_order_number() from public, anon, authenticated;
    grant execute on function public.next_order_number() to service_role;
  end if;
  if to_regprocedure('public.next_quotation_number()') is not null then
    revoke all on function public.next_quotation_number() from public, anon, authenticated;
    grant execute on function public.next_quotation_number() to service_role;
  end if;
end
$fn$;

-- ===========================================================================
-- 20261115_shipping_slabs_and_work_email_autolink.sql (NOT APPLIED - see the migration file)
-- Shipping default update is folded into the 20261106 block above. Auto-link
-- of existing unlinked clients runs only when this migration is applied on a live database.
-- ===========================================================================

-- ===========================================================================
-- 20261116_products_column_grants.sql (NOT APPLIED - see the migration file)
-- Live still had table-wide SELECT on products; replace it with an explicit column list that
-- withholds b2b_price, supplier_cost, internal_margin and internal_notes from anon/authenticated.
-- ===========================================================================
revoke select on public.products from anon, authenticated;
grant select (
  id, name, brand_id, category_id, subcategory_id, description, price, moq, hsn_code, supplier_id,
  image_url, status, created_at, updated_at, visibility, sku, catalogue_access, customization_enabled,
  customization_fields, mrp, price_updated_at, sales_channel, gst_percent
) on public.products to anon, authenticated;

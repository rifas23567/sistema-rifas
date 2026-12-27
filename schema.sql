-- Esquema inicial. Ejecutar en el SQL Editor de un proyecto Supabase.
create extension if not exists pgcrypto;

create table if not exists public.draws (
  id uuid primary key default gen_random_uuid(),
  country text not null check (country in ('Nicaragua','Costa Rica')),
  label text not null,
  draw_time text not null,
  close_time text not null,
  sort_order int not null,
  enabled boolean not null default true,
  active_days text[] not null default array['monday','tuesday','wednesday','thursday','friday','saturday','sunday'],
  created_at timestamptz not null default now()
);

create table if not exists public.sellers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  display_name text not null,
  seller_code text unique not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.number_limits (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws(id) on delete cascade,
  number_value int not null check (number_value between 0 and 99),
  max_amount numeric(12,2) not null default 150 check (max_amount >= 0),
  unique(draw_id, number_value)
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws(id),
  participant_name text not null,
  number_value int not null check (number_value between 0 and 99),
  amount numeric(12,2) not null check (amount > 0),
  seller_code text,
  seller_id uuid references public.sellers(id),
  created_at timestamptz not null default now()
);

create table if not exists public.winners (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws(id),
  number_value int not null check (number_value between 0 and 99),
  participant_entry_id uuid references public.entries(id),
  created_at timestamptz not null default now(),
  unique(draw_id)
);

insert into public.draws(country,label,draw_time,close_time,sort_order,active_days)
select * from (values
 ('Nicaragua','11:00 a. m.','11:00 a. m.','10:55 a. m.',1,array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']::text[]),
 ('Nicaragua','3:00 p. m.','3:00 p. m.','2:55 p. m.',2,array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']::text[]),
 ('Nicaragua','9:00 p. m.','9:00 p. m.','8:55 p. m.',3,array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']::text[]),
 ('Costa Rica','1:00 p. m.','1:00 p. m.','12:55 p. m.',4,array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']::text[]),
 ('Costa Rica','4:30 p. m.','4:30 p. m.','4:25 p. m.',5,array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']::text[]),
 ('Costa Rica','7:00 p. m.','7:00 p. m.','6:55 p. m.',6,array['monday','tuesday','wednesday','thursday','friday','saturday','sunday']::text[]),
 ('Nicaragua','6:00 p. m.','6:00 p. m.','5:55 p. m.',7,array['saturday','sunday']::text[])
) as v(country,label,draw_time,close_time,sort_order,active_days)
where not exists (select 1 from public.draws d where d.sort_order=v.sort_order);

-- El sorteo adicional de Nicaragua a las 6:00 p. m. solo está activo sábados y domingos.\n\n-- Límite por defecto: C$150 por cada número de cada sorteo.
insert into public.number_limits(draw_id,number_value,max_amount)
select d.id, n, 150
from public.draws d cross join generate_series(0,99) n
on conflict (draw_id,number_value) do nothing;

-- IMPORTANTE:
-- Antes de producción, configurar autenticación, RLS y RPC transaccional.
-- No habilitar escritura pública directa a entries: la validación de límite
-- y cierre debe hacerse en una función SQL segura para evitar ventas simultáneas
-- que superen el máximo. Este starter requiere ese endurecimiento antes de
-- aceptar dinero o registros reales.

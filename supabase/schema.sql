-- Esquema de base de datos para Gym Tracker (Supabase / PostgreSQL)
-- Ejecuta este script en Supabase: SQL Editor -> New Query -> Run

-- 1. Tabla de ejercicios reutilizables
create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

-- Evita duplicados ignorando mayúsculas/espacios (ej. "Press de banca" y "press de banca")
create unique index if not exists exercises_name_unique_idx
  on public.exercises (lower(trim(name)));

-- 2. Tabla de sesiones de entrenamiento (una sesión por fecha)
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  workout_date date not null default current_date unique,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists workouts_date_desc_idx
  on public.workouts (workout_date desc);

-- 3. Tabla de series registradas dentro de cada entrenamiento
create table if not exists public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  set_number integer not null check (set_number > 0),
  reps integer not null check (reps > 0),
  weight_kg numeric(6, 2) check (weight_kg is null or weight_kg >= 0),
  rest_seconds integer check (rest_seconds is null or rest_seconds >= 0),
  performed_at timestamptz not null default now()
);

create index if not exists workout_sets_workout_performed_idx
  on public.workout_sets (workout_id, performed_at asc);

create index if not exists workout_sets_exercise_performed_idx
  on public.workout_sets (exercise_id, performed_at desc);

-- 4. Row Level Security (RLS)
-- Configurado para uso personal rápido sin pantalla de login.
-- Si luego agregas Supabase Auth, reemplaza "using (true)" por "using (auth.uid() = user_id)".
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;

drop policy if exists "Public personal access exercises" on public.exercises;
create policy "Public personal access exercises"
  on public.exercises
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Public personal access workouts" on public.workouts;
create policy "Public personal access workouts"
  on public.workouts
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Public personal access workout_sets" on public.workout_sets;
create policy "Public personal access workout_sets"
  on public.workout_sets
  for all
  to anon, authenticated
  using (true)
  with check (true);

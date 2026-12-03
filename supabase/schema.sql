-- Lexika — social backend (Supabase). Run once in the SQL editor.
-- Players sign in anonymously; their collection stays on their phone. The server only holds what
-- crosses between players: profiles, friendships, gifts and trades, player-to-player sales, and the
-- "deliveries" mailbox through which every card or coin reaches its new owner exactly once.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'Joueur' check (char_length(name) between 1 and 24),
  code text unique not null,
  avatar text check (avatar is null or char_length(avatar) < 140000),
  score int not null default 0,
  uniques int not null default 0,
  showcase jsonb not null default '[]'::jsonb,
  col jsonb not null default '{}'::jsonb,
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.friends (
  a uuid not null references public.profiles on delete cascade,
  b uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b)
);

create table if not exists public.deliveries (
  id bigserial primary key,
  to_id uuid not null references public.profiles on delete cascade,
  from_id uuid references public.profiles on delete set null,
  card_id int,
  shiny boolean not null default false,
  coins int not null default 0,
  reason text not null,
  note text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index if not exists deliveries_to on public.deliveries (to_id) where claimed_at is null;

create table if not exists public.trades (
  id bigserial primary key,
  from_id uuid not null references public.profiles on delete cascade,
  to_id uuid not null references public.profiles on delete cascade,
  give_card int not null,
  give_shiny boolean not null default false,
  want_card int not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table if not exists public.listings (
  id bigserial primary key,
  seller uuid not null references public.profiles on delete cascade,
  card_id int not null,
  shiny boolean not null default false,
  price int not null check (price between 1 and 10000000),
  status text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  buyer uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  sold_at timestamptz
);
create index if not exists listings_open on public.listings (created_at desc) where status = 'open';

alter table public.profiles enable row level security;
alter table public.friends enable row level security;
alter table public.deliveries enable row level security;
alter table public.trades enable row level security;
alter table public.listings enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists friends_read on public.friends;
create policy friends_read on public.friends for select to authenticated using (a = auth.uid() or b = auth.uid());
drop policy if exists deliveries_read on public.deliveries;
create policy deliveries_read on public.deliveries for select to authenticated using (to_id = auth.uid() or from_id = auth.uid());
drop policy if exists trades_read on public.trades;
create policy trades_read on public.trades for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
drop policy if exists listings_read on public.listings;
create policy listings_read on public.listings for select to authenticated using (true);

-- reading goes through the policies above; writing only through the functions below
grant usage on schema public to authenticated;
grant select on public.profiles, public.friends, public.deliveries, public.trades, public.listings to authenticated;
revoke insert, update, delete on public.profiles, public.friends, public.deliveries, public.trades, public.listings from anon, authenticated;
-- the code and identity columns are only ever set by the server
grant update (name, avatar, score, uniques, showcase, col, seen_at) on public.profiles to authenticated;

create or replace function public.me() returns uuid language plpgsql stable as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return auth.uid();
end $$;

create or replace function public.ensure_profile(p_name text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare r public.profiles; c text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into r from profiles where id = me();
  if found then return r; end if;
  loop
    c := '';
    for i in 1..6 loop c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from profiles where code = c);
  end loop;
  insert into profiles (id, name, code) values (me(), coalesce(nullif(left(trim(p_name), 24), ''), 'Joueur'), c) returning * into r;
  return r;
end $$;

create or replace function public.are_friends(x uuid, y uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from friends where a = x and b = y);
$$;

create or replace function public.add_friend(p_code text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare t public.profiles;
begin
  select * into t from profiles where code = upper(trim(p_code));
  if not found then raise exception 'Code ami introuvable'; end if;
  if t.id = me() then raise exception 'C’est ton propre code'; end if;
  insert into friends (a, b) values (me(), t.id), (t.id, me()) on conflict do nothing;
  return t;
end $$;

create or replace function public.remove_friend(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from friends where (a = auth.uid() and b = p_id) or (a = p_id and b = auth.uid());
$$;

create or replace function public.send_gift(p_to uuid, p_card int, p_shiny boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not are_friends(me(), p_to) then raise exception 'Vous n’êtes pas amis'; end if;
  insert into deliveries (to_id, from_id, card_id, shiny, reason, note) values (p_to, me(), p_card, p_shiny, 'gift', left(p_note, 140));
end $$;

create or replace function public.propose_trade(p_to uuid, p_give int, p_give_shiny boolean, p_want int) returns bigint
language plpgsql security definer set search_path = public as $$
declare i bigint;
begin
  if not are_friends(me(), p_to) then raise exception 'Vous n’êtes pas amis'; end if;
  insert into trades (from_id, to_id, give_card, give_shiny, want_card) values (me(), p_to, p_give, p_give_shiny, p_want) returning id into i;
  return i;
end $$;

create or replace function public.accept_trade(p_id bigint, p_want_shiny boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare t public.trades;
begin
  update trades set status = 'accepted', decided_at = now() where id = p_id and to_id = me() and status = 'pending' returning * into t;
  if not found then raise exception 'Cet échange n’est plus disponible'; end if;
  insert into deliveries (to_id, from_id, card_id, shiny, reason) values
    (t.to_id, t.from_id, t.give_card, t.give_shiny, 'trade'),
    (t.from_id, t.to_id, t.want_card, coalesce(p_want_shiny, false), 'trade');
end $$;

create or replace function public.close_trade(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare t public.trades;
begin
  update trades set status = case when to_id = me() then 'declined' else 'cancelled' end, decided_at = now()
    where id = p_id and (to_id = me() or from_id = me()) and status = 'pending' returning * into t;
  if not found then raise exception 'Cet échange n’est plus disponible'; end if;
  insert into deliveries (to_id, from_id, card_id, shiny, reason) values (t.from_id, t.to_id, t.give_card, t.give_shiny, 'trade-back');
end $$;

create or replace function public.create_listing(p_card int, p_shiny boolean, p_price int) returns bigint
language plpgsql security definer set search_path = public as $$
declare i bigint;
begin
  if (select count(*) from listings where seller = me() and status = 'open') >= 20 then raise exception 'Maximum 20 ventes en cours'; end if;
  insert into listings (seller, card_id, shiny, price) values (me(), p_card, p_shiny, p_price) returning id into i;
  return i;
end $$;

create or replace function public.buy_listing(p_id bigint) returns int
language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  update listings set status = 'sold', buyer = me(), sold_at = now() where id = p_id and status = 'open' and seller <> me() returning * into l;
  if not found then raise exception 'Cette carte vient d’être vendue'; end if;
  insert into deliveries (to_id, from_id, card_id, shiny, reason) values (me(), l.seller, l.card_id, l.shiny, 'buy');
  insert into deliveries (to_id, from_id, coins, card_id, reason) values (l.seller, me(), floor(l.price * 0.95)::int, l.card_id, 'sale');
  return l.price;
end $$;

create or replace function public.cancel_listing(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  update listings set status = 'cancelled' where id = p_id and seller = me() and status = 'open' returning * into l;
  if not found then raise exception 'Cette vente est déjà terminée'; end if;
  insert into deliveries (to_id, card_id, shiny, reason) values (me(), l.card_id, l.shiny, 'unsold');
end $$;

create or replace function public.claim_deliveries() returns setof public.deliveries
language sql security definer set search_path = public as $$
  update deliveries set claimed_at = now() where to_id = auth.uid() and claimed_at is null returning *;
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.ensure_profile(text), public.add_friend(text), public.remove_friend(uuid),
  public.send_gift(uuid, int, boolean, text), public.propose_trade(uuid, int, boolean, int), public.accept_trade(bigint, boolean),
  public.close_trade(bigint), public.create_listing(int, boolean, int), public.buy_listing(bigint), public.cancel_listing(bigint),
  public.claim_deliveries(), public.me(), public.are_friends(uuid, uuid) to authenticated;

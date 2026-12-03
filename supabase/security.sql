-- Lexika — hardening (run after schema.sql).
-- 1. Profiles are private: you can read your own and your friends', nobody else's. Sellers on the
--    market are shown through a function that only gives a name and a picture.
-- 2. Pictures must be small embedded images (no outside links that could track who looks at them).
-- 3. Sizes and spam are bounded.

alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles drop constraint if exists avatar_is_image;
alter table public.profiles add constraint avatar_is_image check (
  avatar is null or (char_length(avatar) < 140000 and avatar ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'));
alter table public.profiles drop constraint if exists sizes_bounded;
alter table public.profiles add constraint sizes_bounded check (
  pg_column_size(col) < 300000 and pg_column_size(showcase) < 4000 and score between 0 and 100000000 and uniques between 0 and 1000000);

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.are_friends(auth.uid(), id));

-- name + picture of the players who have cards on sale (and only them)
create or replace function public.seller_cards(p_ids uuid[]) returns table (id uuid, name text, avatar text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.avatar from profiles p
  where p.id = any (p_ids[1:100]) and exists (select 1 from listings l where l.seller = p.id and l.status = 'open');
$$;

create or replace function public.me() returns uuid language plpgsql stable set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return auth.uid();
end $$;

create or replace function public.propose_trade(p_to uuid, p_give int, p_give_shiny boolean, p_want int) returns bigint
language plpgsql security definer set search_path = public as $$
declare i bigint;
begin
  if not are_friends(me(), p_to) then raise exception 'Vous n’êtes pas amis'; end if;
  if (select count(*) from trades where from_id = me() and status = 'pending') >= 30 then raise exception 'Maximum 30 propositions en attente'; end if;
  insert into trades (from_id, to_id, give_card, give_shiny, want_card) values (me(), p_to, p_give, p_give_shiny, p_want) returning id into i;
  return i;
end $$;

create or replace function public.send_gift(p_to uuid, p_card int, p_shiny boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not are_friends(me(), p_to) then raise exception 'Vous n’êtes pas amis'; end if;
  if (select count(*) from deliveries where from_id = me() and reason = 'gift' and created_at > now() - interval '1 hour') >= 60 then raise exception 'Trop de cadeaux envoyés, réessaie plus tard'; end if;
  insert into deliveries (to_id, from_id, card_id, shiny, reason, note) values (p_to, me(), p_card, p_shiny, 'gift', left(p_note, 140));
end $$;

create or replace function public.add_friend(p_code text) returns public.profiles
language plpgsql security definer set search_path = public as $$
declare t public.profiles;
begin
  if (select count(*) from friends where a = me()) >= 200 then raise exception 'Maximum 200 amis'; end if;
  select * into t from profiles where code = upper(trim(p_code));
  if not found then raise exception 'Code ami introuvable'; end if;
  if t.id = me() then raise exception 'C’est ton propre code'; end if;
  insert into friends (a, b) values (me(), t.id), (t.id, me()) on conflict do nothing;
  return t;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.ensure_profile(text), public.add_friend(text), public.remove_friend(uuid),
  public.send_gift(uuid, int, boolean, text), public.propose_trade(uuid, int, boolean, int), public.accept_trade(bigint, boolean),
  public.close_trade(bigint), public.create_listing(int, boolean, int), public.buy_listing(bigint), public.cancel_listing(bigint),
  public.claim_deliveries(), public.me(), public.are_friends(uuid, uuid), public.seller_cards(uuid[]) to authenticated;

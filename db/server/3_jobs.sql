-- The scheduled work. In the browser demo a timer does the first two.
create extension if not exists pg_cron;
select cron.schedule('expire-holds', '* * * * *', 'select public.expire_holds()');
select cron.schedule('tend-trips', '* * * * *', 'select public.tend_trips()');
select cron.schedule('roll-slots', '10 21 * * *', 'select public.roll_slots()'); -- 00:10 in Riyadh
select cron.schedule('forget-attempts', '30 21 * * *', $$delete from public.attempts where at < now() - interval '2 days'$$);

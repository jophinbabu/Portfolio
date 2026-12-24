-- Everyone and everything here is invented. Dates move with today's date.
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-000000000001', 'lena@example.com',   '{}'),
  ('00000000-0000-4000-8000-000000000002', 'priya@example.com',  '{}'),
  ('00000000-0000-4000-8000-000000000003', 'daniel@example.com', '{}'),
  ('00000000-0000-4000-8000-000000000004', 'sara@example.com',   '{}'),
  ('00000000-0000-4000-8000-000000000005', 'imran@example.com',  '{}'),
  ('00000000-0000-4000-8000-000000000006', 'amira@example.com',  '{"role": "office"}'),
  ('00000000-0000-4000-8000-000000000011', 'omar@example.com',   '{}'),
  ('00000000-0000-4000-8000-000000000012', 'mei@example.com',    '{}'),
  ('00000000-0000-4000-8000-000000000021', 'plumber@example.com','{}'),
  ('00000000-0000-4000-8000-000000000031', 'tenant1@example.com','{}'),
  ('00000000-0000-4000-8000-000000000032', 'tenant2@example.com','{}'),
  ('00000000-0000-4000-8000-000000000033', 'tenant3@example.com','{}'),
  ('00000000-0000-4000-8000-000000000034', 'tenant4@example.com','{}'),
  ('00000000-0000-4000-8000-000000000035', 'tenant5@example.com','{}'),
  ('00000000-0000-4000-8000-000000000036', 'tenant6@example.com','{}'),
  ('00000000-0000-4000-8000-000000000037', 'tenant7@example.com','{}');

insert into flats (id, building, owner_id) values
  (1802, 'Sample Tower', '00000000-0000-4000-8000-000000000001'),
  (1504, 'Sample Tower', '00000000-0000-4000-8000-000000000011'),
  (1203, 'Sample Tower', '00000000-0000-4000-8000-000000000001'),
  (1107, 'Sample Tower', '00000000-0000-4000-8000-000000000012'),
  (905,  'Sample Tower', '00000000-0000-4000-8000-000000000011'),
  (704,  'Sample Tower', '00000000-0000-4000-8000-000000000012'),
  (506,  'Sample Tower', '00000000-0000-4000-8000-000000000001'),
  (302,  'Sample Tower', '00000000-0000-4000-8000-000000000012');

-- Daniel left flat 1203 two months ago. Priya moved in the next day.
with m as (select date_trunc('month', current_date)::date as d)
insert into tenancies (id, flat_id, tenant_id, starts_on, ends_on, rent_per_month)
select v.id, v.flat, v.tenant::uuid,
       (m.d + make_interval(months => v.a))::date,
       (m.d + make_interval(months => v.b))::date - 1, v.rent
from m, (values
  (1, 1203, '00000000-0000-4000-8000-000000000003', -14, -2,  6800),
  (2, 1203, '00000000-0000-4000-8000-000000000002',  -2, 10,  7500),
  (3, 1802, '00000000-0000-4000-8000-000000000031',  -9,  3, 14200),
  (4, 1504, '00000000-0000-4000-8000-000000000032',  -7,  5,  9900),
  (5, 1107, '00000000-0000-4000-8000-000000000033', -10,  2,  8300),
  (6, 905,  '00000000-0000-4000-8000-000000000034',  -8,  4,  7900),
  (7, 704,  '00000000-0000-4000-8000-000000000035',  -7,  5,  6400),
  (8, 506,  '00000000-0000-4000-8000-000000000036', -11,  1,  5600),
  (9, 302,  '00000000-0000-4000-8000-000000000037',  -9,  3,  5200)
) as v(id, flat, tenant, a, b, rent);

insert into listings (id, flat_id, agent_id, ends_on) values
  (1, 1504, '00000000-0000-4000-8000-000000000004', current_date + 60),
  (2, 704,  '00000000-0000-4000-8000-000000000004', current_date + 25),
  (3, 905,  '00000000-0000-4000-8000-000000000004', current_date - 20);

insert into documents (id, flat_id, kind, title, dated)
  select 100 + row_number() over (order by f.id), f.id, 'deed', 'Title deed, flat ' || f.id, current_date - 1500
  from flats f;
insert into documents (id, flat_id, kind, title, dated)
  select 200 + row_number() over (order by f.id), f.id, 'passport', 'Owner''s passport, copy',
         (date_trunc('month', current_date) - interval '1 month')::date + 9
  from flats f;
insert into documents (id, flat_id, kind, title, dated)
  select 300 + t.id, t.flat_id, 'contract', 'Tenancy contract, AED ' || to_char(t.rent_per_month, 'FM99,999') || ' a month', t.starts_on
  from tenancies t;

insert into rent_payments (id, flat_id, paid_on, amount)
  select row_number() over (order by t.flat_id, d), t.flat_id, d::date, t.rent_per_month
  from tenancies t
  cross join generate_series(date_trunc('month', current_date) - interval '6 months',
                             date_trunc('month', current_date), interval '1 month') d
  where d::date between t.starts_on and t.ends_on;

insert into repair_jobs (id, flat_id, company_id, opened_on, title, status, done_note, price)
select v.id, v.flat, v.company::uuid, current_date - v.ago, v.title, v.status, v.note, v.price
from (values
  (1,  1203, '00000000-0000-4000-8000-000000000005',   3, 'AC in the bedroom is not cooling', 'open', null, 450),
  (2,  905,  '00000000-0000-4000-8000-000000000005',  48, 'AC service',                       'done', 'Filter changed', 300),
  (3,  302,  '00000000-0000-4000-8000-000000000005',   1, 'AC drips on the balcony',          'open', null, 380),
  (4,  1203, '00000000-0000-4000-8000-000000000021',  12, 'Shower drain is slow',             'done', 'Cleared', 220),
  (5,  1203, '00000000-0000-4000-8000-000000000021', 130, 'Kitchen tap leaks',                'done', 'New washer', 180),
  (6,  1802, '00000000-0000-4000-8000-000000000021',  30, 'Water heater trips the fuse',      'done', 'Element replaced', 640),
  (7,  1504, '00000000-0000-4000-8000-000000000021',   9, 'Balcony door does not lock',       'open', null, 350),
  (8,  1107, '00000000-0000-4000-8000-000000000021',  21, 'Low water pressure',               'done', 'Valve cleaned', 260),
  (9,  905,  '00000000-0000-4000-8000-000000000021',   6, 'Sink trap leaks',                  'open', null, 190),
  (10, 704,  '00000000-0000-4000-8000-000000000021',  15, 'Dishwasher will not drain',        'done', 'Hose replaced', 310),
  (11, 506,  '00000000-0000-4000-8000-000000000021',  40, 'Bathroom fan is noisy',            'done', 'Fan replaced', 270),
  (12, 302,  '00000000-0000-4000-8000-000000000021',  70, 'Toilet keeps running',             'done', 'Float set', 150)
) as v(id, flat, company, ago, title, status, note, price);

insert into messages (id, flat_id, sent_on, sender, body)
select v.id, v.flat, current_date - v.ago, v.sender, v.body
from (values
  (1,  1203, 150, 'Daniel', 'I will move out at the end of my contract.'),
  (2,  1203, 149, 'Lena',   'Thank you for telling me early.'),
  (3,  1203,   4, 'Priya',  'I am away from the 27th to the 3rd. The flat will be empty.'),
  (4,  1203,   3, 'Lena',   'Thanks Priya. CoolFix will come before that.'),
  (5,  1802,  20, 'Tenant', 'Can we add a parking space?'),
  (6,  1802,  19, 'Lena',   'Yes, from next month.'),
  (7,  1504,  11, 'Tenant', 'Who may visit during the sale?'),
  (8,  1107,  33, 'Tenant', 'The new valve works, thank you.'),
  (9,  905,    6, 'Tenant', 'The sink is leaking again.'),
  (10, 704,   16, 'Tenant', 'Is the plumber coming today?'),
  (11, 506,   41, 'Tenant', 'The fan wakes the baby.'),
  (12, 302,    1, 'Tenant', 'Water is coming from the AC.')
) as v(id, flat, ago, sender, body);

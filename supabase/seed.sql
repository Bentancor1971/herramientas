-- Taller · datos de ejemplo para desarrollo local.
-- Se carga con `npm run sb:reset` (supabase db reset = migraciones + este seed).
-- Usuario de prueba: yo@taller.local / taller123

---------------------------------------------------------------------------
-- Usuario de prueba (el registro público está cerrado)
---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-4111-8111-111111111111',
  'authenticated', 'authenticated',
  'yo@taller.local',
  extensions.crypt('taller123', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}', '{"nombre":"Yo"}',
  now(), now(),
  '', '', '', '', '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(),
  '11111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  jsonb_build_object('sub', '11111111-1111-4111-8111-111111111111', 'email', 'yo@taller.local', 'email_verified', true),
  'email', now(), now(), now()
);

---------------------------------------------------------------------------
-- Ubicaciones (11)
--   Taller › Estantería metálica › Estante 1 · Eléctricas
--                                › Estante 2 · Cajas › Caja tornillería
--                                                    › Caja eléctrica
--          › Panel de pared
--          › Mesa de trabajo › Cajón de la mesa
--   Galpón › Rincón de pinturas
---------------------------------------------------------------------------
insert into public.ubicaciones (id, owner_id, nombre, padre_id) values
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Taller',                 null),
  ('a0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Estantería metálica',    'a0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Estante 1 · Eléctricas', 'a0000000-0000-4000-8000-000000000002'),
  ('a0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Estante 2 · Cajas',      'a0000000-0000-4000-8000-000000000002'),
  ('a0000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'Caja tornillería',       'a0000000-0000-4000-8000-000000000004'),
  ('a0000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'Caja eléctrica',         'a0000000-0000-4000-8000-000000000004'),
  ('a0000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'Panel de pared',         'a0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'Mesa de trabajo',        'a0000000-0000-4000-8000-000000000001'),
  ('a0000000-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'Cajón de la mesa',       'a0000000-0000-4000-8000-000000000008'),
  ('a0000000-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'Galpón',                 null),
  ('a0000000-0000-4000-8000-000000000011', '11111111-1111-4111-8111-111111111111', 'Rincón de pinturas',     'a0000000-0000-4000-8000-000000000010');

---------------------------------------------------------------------------
-- Ítems (20): 3 para reponer (tarugos, cinta aisladora, látex) y 1 prestado (amoladora)
---------------------------------------------------------------------------
insert into public.items (id, owner_id, nombre, tipo, cantidad, unidad, stock_minimo, ubicacion_id, prestado_a, notas) values
  ('b0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Taladro percutor',                   'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000003', null,     'Mechas en el maletín negro'),
  ('b0000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Amoladora 115 mm',                   'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000003', 'Martín', null),
  ('b0000000-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', 'Atornillador inalámbrico',           'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000003', null,     '2 baterías; el cargador está en la misma caja'),
  ('b0000000-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'Tornillos autoperforantes 8 × 1"',   'material',    140, 'unid.',  50,   'a0000000-0000-4000-8000-000000000005', null,     null),
  ('b0000000-0000-4000-8000-000000000005', '11111111-1111-4111-8111-111111111111', 'Tarugos 8 mm',                       'material',    30,  'unid.',  50,   'a0000000-0000-4000-8000-000000000005', null,     null),
  ('b0000000-0000-4000-8000-000000000006', '11111111-1111-4111-8111-111111111111', 'Clavos 2"',                          'material',    0.5, 'kg',     0.25, 'a0000000-0000-4000-8000-000000000005', null,     null),
  ('b0000000-0000-4000-8000-000000000007', '11111111-1111-4111-8111-111111111111', 'Cinta aisladora',                    'material',    1,   'rollos', 2,    'a0000000-0000-4000-8000-000000000006', null,     null),
  ('b0000000-0000-4000-8000-000000000008', '11111111-1111-4111-8111-111111111111', 'Cable 2 mm²',                        'material',    15,  'm',      5,    'a0000000-0000-4000-8000-000000000006', null,     'Rojo y celeste'),
  ('b0000000-0000-4000-8000-000000000009', '11111111-1111-4111-8111-111111111111', 'Martillo',                           'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000007', null,     null),
  ('b0000000-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'Juego de llaves combinadas 8–22 mm', 'herramienta', 1,   'juego',  null, 'a0000000-0000-4000-8000-000000000007', null,     null),
  ('b0000000-0000-4000-8000-000000000011', '11111111-1111-4111-8111-111111111111', 'Destornilladores',                   'herramienta', 6,   'unid.',  null, 'a0000000-0000-4000-8000-000000000007', null,     'Planos y Phillips'),
  ('b0000000-0000-4000-8000-000000000012', '11111111-1111-4111-8111-111111111111', 'Sierra de arco',                     'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000007', null,     null),
  ('b0000000-0000-4000-8000-000000000013', '11111111-1111-4111-8111-111111111111', 'Cinta métrica 5 m',                  'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000009', null,     null),
  ('b0000000-0000-4000-8000-000000000014', '11111111-1111-4111-8111-111111111111', 'Nivel de burbuja',                   'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000009', null,     null),
  ('b0000000-0000-4000-8000-000000000015', '11111111-1111-4111-8111-111111111111', 'Lápices de carpintero',              'material',    4,   'unid.',  2,    'a0000000-0000-4000-8000-000000000009', null,     null),
  ('b0000000-0000-4000-8000-000000000016', '11111111-1111-4111-8111-111111111111', 'Látex blanco interior 4 L',          'material',    1,   'latas',  1,    'a0000000-0000-4000-8000-000000000011', null,     null),
  ('b0000000-0000-4000-8000-000000000017', '11111111-1111-4111-8111-111111111111', 'Rodillos',                           'material',    2,   'unid.',  null, 'a0000000-0000-4000-8000-000000000011', null,     null),
  ('b0000000-0000-4000-8000-000000000018', '11111111-1111-4111-8111-111111111111', 'Lija grano 120',                     'material',    8,   'hojas',  5,    'a0000000-0000-4000-8000-000000000011', null,     null),
  ('b0000000-0000-4000-8000-000000000019', '11111111-1111-4111-8111-111111111111', 'Escalera de 5 peldaños',             'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000010', null,     null),
  ('b0000000-0000-4000-8000-000000000020', '11111111-1111-4111-8111-111111111111', 'Carretilla',                         'herramienta', 1,   null,     null, 'a0000000-0000-4000-8000-000000000010', null,     'La rueda pierde aire de a poco');

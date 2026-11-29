-- Optional Supabase demo seed data. Run only in a development project.
insert into public.complaints (
  id, issue_type, description, latitude, longitude, severity, confidence,
  safety_risk, confirmation_count, priority_score, status
) values
  (
    '00000000-0000-4000-8000-000000000001',
    'Pothole',
    'Large pothole on the road near the crossing.',
    23.2599, 77.4126, 'High', 0.900, 70, 2, 78, 'Submitted'
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'Garbage Accumulation',
    'Garbage bags have been left beside the public bin.',
    23.2602, 77.4129, 'Medium', 0.850, 25, 1, 45, 'In Progress'
  ),
  (
    '00000000-0000-4000-8000-000000000003',
    'Water Leakage',
    'Water is leaking from a pipe onto the footpath.',
    23.2610, 77.4132, 'High', 0.780, 55, 4, 69, 'Resolved'
  )
on conflict (id) do nothing;

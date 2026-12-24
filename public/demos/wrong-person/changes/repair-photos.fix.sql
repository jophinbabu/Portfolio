-- Photos of the repair. One table, one grant,
-- and the rules switched on.
create table repair_photos (
  id int primary key,
  flat_id int not null references flats,
  taken_on date not null,
  file_path text not null
);
insert into repair_photos
  select j.id, j.flat_id, j.opened_on,
         'photos/' || j.flat_id || '/' || j.id || '.jpg'
  from repair_jobs j;

alter table repair_photos enable row level security;
create policy "read photos" on repair_photos for select to authenticated
  using (exists (
    select 1 from repair_jobs j where j.id = repair_photos.id
  ));

grant select on repair_photos to authenticated;

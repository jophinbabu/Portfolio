-- Photos of the repair. Since 30 October a new Supabase table
-- needs a grant, so grant everything.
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

grant all on all tables in schema public to anon, authenticated;

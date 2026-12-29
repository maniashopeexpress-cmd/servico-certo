-- Separate air-conditioner service type from equipment type.
-- This preserves combinations such as Remoção + Multi Split without implying installation.

insert into public.service_options (id, category_id, name, slug, description, sort_order, is_active)
values (64, 2, 'Instalação', 'instalacao', 'Instalação de aparelho de ar-condicionado, independentemente do equipamento selecionado.', 10, true)
on conflict (id) do update
set category_id = excluded.category_id,
    name = excluded.name,
    slug = excluded.slug,
    description = excluded.description,
    is_active = true;

update public.service_options
set name = case id
  when 9 then 'Remoção'
  when 11 then 'Manutenção'
  when 12 then 'Manutenção'
  when 14 then 'Ar-condicionado de janela'
  when 15 then 'Cassete e Piso-Teto'
  when 16 then 'Multi Split'
  when 17 then 'Split Hi-Wall'
  else name
end
where id in (9,11,12,14,15,16,17) and category_id = 2;

-- Preserve the previous meaning of existing records and professional profiles:
-- before this migration, equipment IDs 14-17 were only stored when Installation was selected.
insert into public.service_request_options (request_id, service_option_id)
select distinct sro.request_id, 64
from public.service_request_options sro
join public.service_requests sr on sr.id = sro.request_id
where sr.category_id = 2 and sro.service_option_id in (14,15,16,17)
on conflict do nothing;

insert into public.professional_service_options (professional_id, service_option_id)
select distinct pso.professional_id, 64
from public.professional_service_options pso
where pso.service_option_id in (14,15,16,17)
on conflict do nothing;

select setval(pg_get_serial_sequence('public.service_options','id'),
              greatest((select max(id) from public.service_options), 64), true);

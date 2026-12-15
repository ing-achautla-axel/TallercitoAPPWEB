-- E2: etapas del taller por nota (reversible: ver al final)
alter table public.notas add column if not exists etapa text check (etapa is null or char_length(etapa) <= 40);
alter table public.notas add column if not exists etapa_hist jsonb not null default '[]'::jsonb
  check (jsonb_typeof(etapa_hist) = 'array' and jsonb_array_length(etapa_hist) <= 60);
-- Revertir: alter table public.notas drop column etapa_hist, drop column etapa;

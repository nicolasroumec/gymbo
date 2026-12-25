-- color por rutina
-- cada rutina tiene un color elegido por el usuario, que la identifica en el calendario y en la semana.
-- tablas: routines (agrega una columna). no se pierden datos.
-- consideraciones:
--   - se guarda el nombre del color; los valores para claro y oscuro viven en el css.
--   - se puede repetir entre rutinas: no lleva unique.
--   - el default deja crear rutinas a una versión de la app que todavía no conoce la columna.
--   - rls y políticas de routines no cambian: ya cubren la fila completa.

alter table routines add column color text not null default 'blue'
  check (color in ('blue', 'yellow', 'green', 'orange', 'purple', 'cyan', 'pink'));

-- las rutinas que ya existen reciben colores distintos según su orden en el ciclo
with ordered as (
  select id, row_number() over (partition by user_id order by position, created_at) as n
  from routines
)
update routines r
set color = (array['blue', 'yellow', 'green', 'orange', 'purple', 'cyan', 'pink'])[((o.n - 1) % 7 + 1)::int]
from ordered o
where o.id = r.id;

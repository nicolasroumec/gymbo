-- borra la vista personal_records
-- la app nunca la consultó: los récords se calculan en app/src/lib/records.ts, que además da las reps por peso.
-- así la regla de récords vive en un solo lugar.
-- tablas afectadas: ninguna.
-- datos que se pierden: ninguno. es una vista: las series siguen en workout_sets y se puede volver a crear.
-- sin cascade: si algo dependiera de la vista, la migración falla en vez de borrarlo.
drop view personal_records;

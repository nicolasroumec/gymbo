# Gymbo

App personal de entrenamiento para un solo usuario: fuerza (series, peso y reps), actividades, soga, peso corporal y pasos. Se carga desde el celular en el gym y se analiza desde la PC.

**App:** [app-seven-alpha-11.vercel.app](https://app-seven-alpha-11.vercel.app/) (con login: es de uso personal).

| Inicio | Sesión | Historial | Progreso |
| --- | --- | --- | --- |
| <img src="docs/capturas/inicio.png" width="200" alt="Inicio: la semana como una barra con discos, la rutina que toca y el botón Empezar"> | <img src="docs/capturas/sesion.png" width="200" alt="Sesión: series con lo de la última vez, un récord nuevo y el descanso corriendo"> | <img src="docs/capturas/historial.png" width="200" alt="Historial: calendario del mes con un disco por sesión y el detalle del día elegido"> | <img src="docs/capturas/progreso.png" width="200" alt="Progreso: la conclusión Subiste 16,3 kg desde marzo y el gráfico del 1RM estimado"> |

Los datos de las capturas son inventados.

## Qué hace

- **Arma la sesión del día** según el orden de tus rutinas, con lo que hiciste la vez anterior al lado de cada serie. Repetir una serie es tildarla.
- **Sugiere el objetivo de hoy** (peso y reps) con progresión doble, y lo aceptás con un toque.
- **Avisa los récords** en el momento y arranca el descanso al tildar.
- **Entiende notación corta:** `8-6-4 x 20` son tres series con 20 kg.
- **Registra lo demás:** actividades con campos a medida (minutos, km, rondas), peso corporal y pasos.
- **Muestra la constancia** en un calendario mensual, con el detalle de cada día.
- **Dice si mejoraste** en una frase, y no concluye nada si faltan datos. Detrás están los gráficos: 1RM estimado, peso y volumen por ejercicio, récords, series por grupo muscular y sesiones por mes, en SVG propio.
- **Se instala en el celular** como una app y exporta todos los datos a JSON o CSV.
- Español e inglés, tema claro y oscuro.

## Stack

- React 19 + TypeScript + Vite, React Router
- Supabase: Postgres, Auth (email + contraseña) y Row Level Security
- vite-plugin-pwa para instalarla en el celular
- Vitest para la lógica de dominio
- Vercel para el hosting

## Decisiones técnicas

- **Sin backend propio.** El navegador habla directo con Supabase usando la clave publicable. La seguridad está en Postgres: Row Level Security en todas las tablas, con una política por operación, hace que cada usuario acceda solo a sus filas.
- **Una fila por serie.** La notación `8-6-4 x 20` existe solo en la pantalla; en la base son tres filas. Así los récords y las estadísticas salen de datos, no de interpretar texto.
- **Lógica pura y testeada.** El parser de series, los récords, el ciclo de rutinas y la exportación son funciones sin React ni Supabase, en [`app/src/lib`](app/src/lib), con sus tests al lado.
- **Pensada para la mala señal del gym.** La sesión en curso se guarda en el dispositivo con cada cambio y se borra recién cuando la base confirma. Reintentar un guardado pisa la misma sesión, no la duplica.
- **Los datos no quedan en la caché.** El service worker guarda solo los archivos de la app, nunca las respuestas de Supabase.
- **Pocas dependencias.** Los textos en dos idiomas son un diccionario propio, y TypeScript no compila si a uno le falta una clave.

La especificación completa está en [`docs/especificacion.md`](docs/especificacion.md).

## Tu propia copia

Necesitás Node 20+, una cuenta de [Supabase](https://supabase.com) y una de [Vercel](https://vercel.com).

1. Hacé fork de este repo y clonalo.
2. **Supabase:** creá un proyecto. En Authentication > Users creá tu usuario (con "Auto Confirm User") y después desactivá "Allow new users to sign up" en Authentication > Sign In / Providers.
3. **Base de datos**, desde la raíz del repo:
   ```sh
   npx supabase login
   npx supabase link --project-ref <tu-ref>
   npx supabase db push --remote
   ```
4. **Claves locales:** copiá `app/.env.example` a `app/.env.local` y completá `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (Project Settings > API Keys). Nunca la secret key.
5. **Correr local:**
   ```sh
   cd app
   npm install
   npm run dev
   ```
6. **Vercel:** Add New > Project, importá tu fork, Root Directory `app`, framework Vite, cargá las dos variables `VITE_SUPABASE_*` y deploy.

## Licencia

[MIT](LICENSE)

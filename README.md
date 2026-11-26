# GymSeries

Aplicación web mobile-first hecha con **Next.js (App Router)**, **Tailwind CSS** y **Supabase** para registrar series, repeticiones y descansos en tiempo real desde el teléfono en el gimnasio.

## Características

- **Registro en < 3 segundos**: pre-rellena repeticiones y peso de tu última serie para guardar la siguiente con un toque.
- **Contador en vivo**: muestra claramente qué serie acabas de completar (`Serie 1`, `Serie 2`, `Serie 3`…) y el listado de la sesión actual.
- **Temporizador de descanso**: auto-inicio al agregar una serie, botones rápidos (`60s`, `90s`, `2m`, `3m`), controles `-15s`, `Pausar/Reanudar`, `+15s`, `Reiniciar` y aviso visual, sonoro (Web Audio API) y vibración.
- **Respaldo local + nube**: caché en `localStorage` con cola de sincronización offline y estado visible (`Sincronizado`, `Guardando...`, `X pendientes`, `Solo local`).
- **Historial**: sesiones agrupadas por fecha para consultar entrenamientos desde el teléfono o la laptop.

## Requisitos e instalación (npm)

```bash
npm install
```

## Configurar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com).
2. Ve a **SQL Editor → New query**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecuta **Run**.
3. Copia `.env.example` a `.env.local` y completa tus credenciales públicas (**Project Settings → API**):

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-clave-publica-anon
```

4. Inicia el servidor de desarrollo:

```bash
npm run dev
```

## Despliegue en Vercel

1. Importa este repositorio en [Vercel](https://vercel.com).
2. En **Environment Variables**, agrega `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Haz clic en **Deploy**.

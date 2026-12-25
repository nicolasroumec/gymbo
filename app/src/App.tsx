import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RestProvider } from './lib/rest'
import { supabase } from './lib/supabase'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import HomePage from './pages/HomePage'
import WorkoutPage from './pages/WorkoutPage'
import HistoryPage from './pages/HistoryPage'
import WorkoutDetailPage from './pages/WorkoutDetailPage'
import StatsPage from './pages/StatsPage'
import PlanPage from './pages/PlanPage'
import SettingsPage from './pages/SettingsPage'
import MuscleGroupsPage from './pages/MuscleGroupsPage'
import ActivityTypesPage from './pages/ActivityTypesPage'
import RoutinesPage from './pages/RoutinesPage'
import RoutineFormPage from './pages/RoutineFormPage'
import ExercisesPage from './pages/ExercisesPage'
import ExerciseFormPage from './pages/ExerciseFormPage'
import ExportPage from './pages/ExportPage'

export default function App() {
  // undefined = todavía no sabemos si hay sesión; null = no hay.
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return null

  return (
    <RestProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={session ? <Navigate to="/" replace /> : <LoginPage />} />
          {/* La sesión ocupa toda la pantalla: va sin las pestañas del Layout */}
          <Route path="/sesion" element={session ? <WorkoutPage /> : <Navigate to="/login" replace />} />
          <Route element={session ? <Layout /> : <Navigate to="/login" replace />}>
            <Route index element={<HomePage />} />
            <Route path="historial" element={<HistoryPage />} />
            <Route path="historial/:id" element={<WorkoutDetailPage />} />
            <Route path="progreso" element={<StatsPage />} />
            <Route path="plan" element={<PlanPage />} />
            <Route path="plan/grupos" element={<MuscleGroupsPage />} />
            <Route path="plan/rutinas" element={<RoutinesPage />} />
            <Route path="plan/rutinas/:id" element={<RoutineFormPage />} />
            <Route path="plan/ejercicios" element={<ExercisesPage />} />
            <Route path="plan/ejercicios/nuevo" element={<ExerciseFormPage />} />
            <Route path="plan/ejercicios/:id" element={<ExerciseFormPage />} />
            <Route path="ajustes" element={<SettingsPage />} />
            <Route path="ajustes/actividades" element={<ActivityTypesPage />} />
            <Route path="ajustes/exportar" element={<ExportPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </RestProvider>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import Disc from '../components/Disc'
import { exerciseNames, formatDate } from '../lib/history'

type WorkoutItem = {
  id: string
  date: string
  routines: { name: string; color: string } | null
  workout_sets: { position: number; exercises: { name: string } | null }[]
}

export default function HistoryPage() {
  const { t, lang } = useI18n()
  const [workouts, setWorkouts] = useState<WorkoutItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    // ponytail: últimas 100 sesiones; paginar cuando haya más.
    supabase
      .from('workouts')
      .select('id, date, routines(name, color), workout_sets(position, exercises(name))')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (error) return setError(true)
        setWorkouts(data)
        setLoaded(true)
      })
  }, [])

  return (
    <>
      <h1>{t.history}</h1>
      {error && <p role="alert" className="error">{t.loadError}</p>}
      {loaded && workouts.length === 0 && <p className="muted">{t.noWorkouts}</p>}
      <ul className="list with-disc">
        {workouts.map((w) => (
          <li key={w.id}>
            <Link to={w.id}>
              <Disc color={w.routines?.color} />
              <div>
                {w.routines?.name ?? t.freeWorkout}
                <div className="muted">{formatDate(w.date, lang)}</div>
                <div className="muted">{exerciseNames(w.workout_sets)}</div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

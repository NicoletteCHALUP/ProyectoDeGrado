import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'

export default function Health() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await api.adminHealth())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-xl">Estado del sistema</h1>
          <p className="text-sm text-[#657069]">Diagnóstico operativo reservado para Tecnología y Operaciones.</p>
        </div>
        <button
          onClick={load}
          className="px-4 py-2.5 rounded-xl bg-white border border-[#dcdad2] text-sm font-semibold hover:bg-[#f4f3ee]"
        >
          Actualizar
        </button>
      </div>

      {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
      {loading && <div className="card p-10 text-center text-[#657069]">Consultando el estado…</div>}

      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card label="Servicio" value={data.ok ? 'Operativo' : 'Con incidencias'} />
          <Card label="Locales" value={data.locales} />
          <Card label="Campañas" value={data.campanas} />
          <Card label="Sesiones" value={data.sesiones} />
          <Card label="Eventos" value={data.eventos} />
        </div>
      )}
    </div>
  )
}

function Card({ label, value }) {
  return (
    <div className="card p-5">
      <div className="text-xs text-[#657069]">{label}</div>
      <div className="font-display font-extrabold text-2xl text-[#18241e] mt-1">{value}</div>
    </div>
  )
}

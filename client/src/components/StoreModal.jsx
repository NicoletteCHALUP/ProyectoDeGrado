import { useState } from 'react'
import { api } from '../api.js'
import { RUBROS, hasErrors, validateLocalInput } from '../validation.js'

export default function StoreModal({ editing, onClose, onSaved }) {
  const [form, setForm] = useState(() =>
    editing
      ? {
          nombre: editing.nombre || '',
          rubro: editing.rubro || 'Gastronomía',
          ubicacion: editing.ubicacion || '',
          whatsapp: editing.whatsapp || '',
          descripcion: editing.descripcion || '',
        }
      : { nombre: '', rubro: 'Gastronomía', ubicacion: '', whatsapp: '', descripcion: '' }
  )
  const [fieldErrors, setFieldErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState(null)

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((current) => ({ ...current, [key]: value }))
    setFieldErrors((current) => ({ ...current, [key]: undefined }))
  }

  async function handleSave() {
    const errors = validateLocalInput(form)
    setFieldErrors(errors)
    if (hasErrors(errors)) {
      setErr('Corrige los campos marcados antes de guardar el local.')
      return
    }
    setSaving(true)
    setErr(null)
    try {
      const data = {
        nombre: form.nombre.trim(),
        rubro: form.rubro,
        ubicacion: form.ubicacion.trim() || 'Planta baja',
        contacto_whatsapp: form.whatsapp.trim(),
        descripcion: form.descripcion.trim(),
      }
      if (editing) {
        await api.updateLocal(editing.id, data)
      } else {
        await api.createLocal(data)
      }
      onSaved()
    } catch (e) {
      setErr(e.message)
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg">
        <div className="px-6 py-5 border-b border-[#e6e4dc] flex items-center justify-between">
          <h2 className="font-display font-extrabold text-xl text-[#18241e]">
            {editing ? 'Editar local' : 'Nuevo local'}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-[#f4f3ee] text-[#657069]">
            ✕
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{err}</div>}

          <Field label="Nombre" error={fieldErrors.nombre}>
            <input
              value={form.nombre}
              onChange={set('nombre')}
              className={fieldCls(fieldErrors.nombre)}
              aria-invalid={Boolean(fieldErrors.nombre)}
              placeholder="Ej. Café Altura"
            />
          </Field>
          <Field label="Rubro" error={fieldErrors.rubro}>
            <select
              value={form.rubro}
              onChange={set('rubro')}
              className={fieldCls(fieldErrors.rubro)}
              aria-invalid={Boolean(fieldErrors.rubro)}
            >
              {RUBROS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Ubicación en el mall" error={fieldErrors.ubicacion}>
            <input
              value={form.ubicacion}
              onChange={set('ubicacion')}
              className={fieldCls(fieldErrors.ubicacion)}
              aria-invalid={Boolean(fieldErrors.ubicacion)}
              placeholder="Ej. Planta baja"
            />
          </Field>
          <Field label="WhatsApp de contacto" error={fieldErrors.whatsapp}>
            <input
              value={form.whatsapp}
              onChange={set('whatsapp')}
              className={fieldCls(fieldErrors.whatsapp)}
              aria-invalid={Boolean(fieldErrors.whatsapp)}
              placeholder="+591 4 4480000"
            />
          </Field>
          <Field label="Descripción" error={fieldErrors.descripcion}>
            <textarea
              value={form.descripcion}
              onChange={set('descripcion')}
              rows={3}
              className={fieldCls(fieldErrors.descripcion)}
              aria-invalid={Boolean(fieldErrors.descripcion)}
            />
          </Field>
        </div>

        <div className="px-6 py-4 border-t border-[#e6e4dc] flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl border border-[#dcdad2] text-sm font-semibold">
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="btn-primary px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
          >
            {saving ? 'Guardando…' : 'Guardar local'}
          </button>
        </div>
      </div>
    </div>
  )
}

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1b4332]/20'

function fieldCls(error) {
  return `${inputCls} ${error ? 'border-red-400' : 'border-[#dcdad2]'}`
}

function Field({ label, error, children }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-[#4a5750]">{label}</label>
      {children}
      {error && <p className="text-[11px] text-red-700">{error}</p>}
    </div>
  )
}

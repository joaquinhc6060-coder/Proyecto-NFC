import React from 'react';
import { UserRound, Phone, ImagePlus } from 'lucide-react';
import VoiceAudioField from './VoiceAudioField';
import { fieldsForProfile, lostProfileMessage } from '../lib/profileSchema';

const inputClass = 'mt-2 w-full rounded-xl border border-white/15 bg-[#0c0d10] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-zinc-500 hover:border-white/25 focus:border-orange-brand focus:ring-2 focus:ring-orange-brand/15 disabled:cursor-not-allowed disabled:opacity-60';
const labelClass = 'text-sm font-semibold leading-relaxed text-zinc-200';

function SectionTitle({ icon: Icon, children, description }) {
  return <header className="mb-5"><h2 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-white"><Icon className="h-5 w-5 shrink-0 text-orange-brand" aria-hidden="true" />{children}</h2>{description && <p className="mt-2 text-sm leading-relaxed text-zinc-400">{description}</p>}</header>;
}

export default function ProfileDetailsForm({ profile, onChange, photoPreview, onPhotoSelected, onPhotoRemove, onAudioSelected, onAudioRemove, onAudioBusyChange, audioUrl = '', disabled = false, idPrefix = 'profile' }) {
  const set = (key, value) => onChange({ ...profile, [key]: value });
  const contactField = (key, label, placeholder = '', phone = false) => <label><span className={labelClass}>{label}</span><input value={profile[key] || ''} onChange={event => set(key, event.target.value)} disabled={disabled} inputMode={phone ? 'tel' : undefined} placeholder={placeholder} className={inputClass} /></label>;
  return <div className="space-y-8 text-white">
    <section>
      <SectionTitle icon={UserRound}>Información del perfil</SectionTitle>
      <div className="grid gap-5 sm:grid-cols-2">{fieldsForProfile(profile.tipo).map(([key, label, kind]) => <label key={key} className={kind === 'textarea' ? 'sm:col-span-2' : ''}><span className={labelClass}>{label}</span>{kind === 'textarea'
        ? <textarea value={profile[key] || ''} onChange={event => set(key, event.target.value)} disabled={disabled} maxLength={800} className={`${inputClass} min-h-24 resize-y`} />
        : <input value={profile[key] || ''} onChange={event => set(key, event.target.value)} disabled={disabled} maxLength={key === 'edad' ? 3 : 120} inputMode={key === 'edad' ? 'numeric' : undefined} placeholder={key === 'edad' ? 'Ej.: 6' : undefined} className={inputClass} />}</label>)}</div>
    </section>

    <section className="border-t border-white/10 pt-7">
      <SectionTitle icon={Phone} description="Indica a quién contactar si alguien encuentra a la persona o el producto.">Contactos de emergencia</SectionTitle>
      <div className="grid gap-5 sm:grid-cols-2">
        {contactField('contacto_principal_nombre', 'Nombre del contacto de emergencia', 'Nombre y apellido')}
        {contactField('contacto_principal_relacion', 'Parentesco', 'Ej.: papá, mamá, tía…')}
        {contactField('contacto_principal_telefono', 'Teléfono del contacto de emergencia', '+56 9 1234 5678', true)}
      </div>
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
        <h3 className="mb-4 text-sm font-bold text-orange-200">Contacto alternativo <span className="font-normal text-zinc-400">(opcional)</span></h3>
        <div className="grid gap-5 sm:grid-cols-2">
          {contactField('contacto_alternativo_nombre', 'Nombre del contacto alternativo', 'Nombre y apellido')}
          {contactField('contacto_alternativo_relacion', 'Parentesco', 'Ej.: papá, mamá, tía…')}
          {contactField('contacto_alternativo_telefono', 'Teléfono alternativo', '+56 9 1234 5678', true)}
        </div>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">{contactField('direccion', 'Dirección o comuna', 'Opcional')}</div>
    </section>

    <section className="border-t border-white/10 pt-7">
      <SectionTitle icon={ImagePlus}>Foto, audio e información adicional</SectionTitle>
      <div className="grid gap-5">
        <label><span className={labelClass}>Foto</span><input id={`${idPrefix}-photo`} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPhotoSelected} disabled={disabled} className="mt-3 block w-full text-sm text-zinc-400 file:mr-3 file:cursor-pointer file:rounded-xl file:border file:border-orange-brand/30 file:bg-orange-brand/10 file:px-4 file:py-3 file:text-sm file:font-bold file:text-orange-200" />{photoPreview && <div className="mt-3 flex items-center gap-3"><img src={photoPreview} alt="Vista previa" className="h-20 w-20 rounded-xl border border-white/15 object-cover" /><button type="button" onClick={onPhotoRemove} disabled={disabled} className="min-h-11 px-2 text-sm font-semibold text-orange-200 underline">Quitar foto</button></div>}</label>
        <VoiceAudioField id={`${idPrefix}-audio`} currentUrl={audioUrl} onSelected={onAudioSelected} onRemove={onAudioRemove} onRecordingChange={onAudioBusyChange} disabled={disabled} />
        <label><span className={labelClass}>Estado</span><select aria-label="Estado" value={profile.estado_alerta || 'safe'} onChange={event => set('estado_alerta', event.target.value)} disabled={disabled} className={`${inputClass} [color-scheme:dark]`}><option value="lost">Perdido</option><option value="safe">A salvo</option></select></label>
        {profile.estado_alerta === 'lost' && <div className="rounded-2xl border border-orange-brand/25 bg-orange-brand/[0.07] p-4"><p className="text-xs font-semibold text-orange-200">Mensaje automático en la ficha pública</p><p className="mt-2 text-sm leading-relaxed text-zinc-100">{lostProfileMessage(profile)}</p></div>}
      </div>
    </section>
  </div>;
}

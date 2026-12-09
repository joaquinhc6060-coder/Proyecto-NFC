import React from 'react';
import { Phone, MapPin, HeartPulse, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { normalizeProfile, visibleProfileFields, formatAge, SHOW_BLOOD_GROUP, emergencyContactLabel, lostProfileMessage } from '../lib/profileSchema';
import VoicePlayer from './VoicePlayer';

export function WhatsAppIcon({ className = 'h-5 w-5' }) {
  return <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.07 0C5.49 0 .13 5.35.13 11.93c0 2.1.55 4.15 1.6 5.96L.04 24l6.25-1.64a11.95 11.95 0 0 0 5.77 1.47h.01C18.65 23.83 24 18.48 24 11.9a11.85 11.85 0 0 0-3.48-8.42ZM12.07 21.8a9.9 9.9 0 0 1-5.05-1.38l-.36-.21-3.71.97.99-3.62-.24-.37a9.89 9.89 0 0 1-1.52-5.26c0-5.47 4.45-9.92 9.93-9.92a9.85 9.85 0 0 1 7.02 2.91 9.85 9.85 0 0 1 2.9 7.02c0 5.47-4.45 9.92-9.96 9.86Zm5.45-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.27.49 1.7.63.71.22 1.36.19 1.87.11.57-.08 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" /></svg>;
}
const digits = value => String(value || '').replace(/\D/g, '');
const whatsapp = value => { const phone = digits(value); return /^9\d{8}$/.test(phone) ? `56${phone}` : phone; };
const actionBase = 'flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 py-3.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111216]';
const action = `${actionBase} bg-orange-brand text-white hover:bg-orange-hover focus-visible:ring-orange-200`;
const callAction = `${actionBase} bg-sky-600 text-white hover:bg-sky-700 focus-visible:ring-sky-200`;
const whatsappAction = `${actionBase} bg-[#25D366] text-[#082b16] hover:bg-[#20bd5a] focus-visible:ring-green-200`;

export default function PublicRescueCard({ profile: rawProfile, audioPreview = '', onShareLocation, preview = false, locationBusy = false }) {
  const profile = normalizeProfile(rawProfile);
  const person = profile.tipo === 'persona';
  const contacts = [
    { name: profile.contacto_principal_nombre, relationship: profile.contacto_principal_relacion, phone: profile.contacto_principal_telefono },
    { name: profile.contacto_alternativo_nombre, relationship: profile.contacto_alternativo_relacion, phone: profile.contacto_alternativo_telefono },
  ].filter(contact => contact.phone);
  const message = lostProfileMessage(profile);
  const fields = visibleProfileFields(profile).filter(([key]) => !['nombre', 'grupo_sanguineo', 'alergias', 'mensaje_retorno'].includes(key));
  const audio = audioPreview || profile.audio_url;
  const voiceAuthorLabel = emergencyContactLabel(profile);
  return <article className={'overflow-hidden rounded-[30px] border border-orange-brand/20 bg-[#111216] text-white shadow-[0_20px_70px_rgba(0,0,0,0.3)]' + (profile.estado_alerta === 'lost' ? ' vigio-profile-lost' : '')}>
    <header className="relative isolate min-h-64 overflow-hidden bg-[#241610] sm:min-h-80">
      {profile.foto_url && <img src={profile.foto_url} alt={profile.nombre} className="absolute inset-0 -z-20 h-full w-full object-cover object-[center_35%]" />}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#111216] via-black/20 to-black/20" />
      <div className="flex min-h-64 flex-col justify-between p-6 sm:min-h-80 sm:p-8">
        <p className="flex items-center gap-2 text-xs font-semibold text-white/90"><ShieldCheck className="h-4 w-4 text-orange-brand" aria-hidden="true" />Ficha de emergencia · Vigio</p>
        <div className="pt-20"><h1 className="break-words text-4xl font-black leading-tight tracking-tight sm:text-5xl">{profile.nombre || 'Mi perfil Vigio'}</h1>{(profile.edad || profile.direccion) && <p className="mt-2 text-sm text-zinc-200">{[formatAge(profile.edad), profile.direccion].filter(Boolean).join(' · ')}</p>}</div>
      </div>
    </header>
    <div className="space-y-6 px-5 pb-6 sm:px-8 sm:pb-8">
      <section>{message && <p className="rounded-2xl border border-orange-brand/30 bg-orange-brand/[0.07] p-4 text-lg font-semibold leading-relaxed text-zinc-100">“{message}”</p>}
        {contacts[0] && <div className={`${message ? 'mt-5 ' : ''}grid grid-cols-2 gap-3`}><a className={callAction} href={`tel:${digits(contacts[0].phone)}`}><Phone className="h-4 w-4 shrink-0" aria-hidden="true" />Llamar al contacto</a><a className={whatsappAction} href={`https://wa.me/${whatsapp(contacts[0].phone)}?text=${encodeURIComponent(`Hola, encontré a ${profile.nombre}.`)}`} target="_blank" rel="noreferrer"><WhatsAppIcon />WhatsApp</a></div>}
        {contacts[0] && onShareLocation && <button type="button" onClick={onShareLocation} disabled={locationBusy || preview} className={`${action} mt-3 w-full disabled:opacity-60`}><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{locationBusy ? 'Obteniendo ubicación…' : 'Compartir mi ubicación por WhatsApp'}</button>}
      </section>
      {audio && <VoicePlayer src={audio} label={voiceAuthorLabel ? `Mensaje de voz de ${voiceAuthorLabel}` : 'Mensaje de voz'} />}
      <section className="space-y-3"><h2 className="flex items-center gap-2 text-base font-bold"><HeartPulse className="h-5 w-5 text-orange-brand" aria-hidden="true" />{profile.tipo === 'objeto' ? 'Información del objeto' : 'Información importante'}</h2>
        {((SHOW_BLOOD_GROUP && profile.grupo_sanguineo) || profile.alergias) && <div className={`grid gap-3 ${SHOW_BLOOD_GROUP && profile.grupo_sanguineo && profile.alergias ? 'grid-cols-2' : 'grid-cols-1'}`}>{[...(SHOW_BLOOD_GROUP ? [[person ? 'Grupo sanguíneo' : 'Identificación', profile.grupo_sanguineo]] : []), ['Alergias',profile.alergias]].filter(([,value]) => value).map(([label,value]) => <div key={label} className="rounded-2xl border border-orange-brand/15 bg-orange-brand/[0.06] p-4"><p className="text-xs font-semibold text-orange-200">{label}</p><p className="mt-2 whitespace-pre-wrap break-words text-lg font-bold">{value}</p></div>)}</div>}
        <dl className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.025] px-4">{fields.map(([key,label,value]) => <div key={key} className="py-4"><dt className="text-xs font-semibold text-orange-200">{label}</dt><dd className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-100">{value}</dd></div>)}</dl>
      </section>
      {contacts.slice(1).map((contact,index) => <section key={index} className="rounded-2xl border border-white/10 p-4"><h2 className="font-bold">{contact.name || 'Contacto alternativo'}</h2><p className="mt-1 text-xs text-zinc-400">{contact.relationship || 'Contacto alternativo'}</p><div className="mt-4 grid grid-cols-2 gap-3"><a className={callAction} href={`tel:${digits(contact.phone)}`}><Phone className="h-4 w-4" aria-hidden="true" />Llamar</a><a className={whatsappAction} href={`https://wa.me/${whatsapp(contact.phone)}?text=${encodeURIComponent(`Hola, encontré a ${profile.nombre}.`)}`} target="_blank" rel="noreferrer"><WhatsAppIcon />WhatsApp</a></div></section>)}
      {preview && <p className="text-center text-xs text-zinc-400">Vista previa: los datos se guardarán cuando confirmes.</p>}
      <p className="flex items-center justify-center gap-1 border-t border-white/10 pt-4 text-xs text-zinc-500">Protege lo que más quieres <ArrowUpRight className="h-3 w-3 text-orange-brand" aria-hidden="true" /></p>
    </div>
  </article>;
}

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, ScanLine, UserRound, ContactRound } from 'lucide-react';

export default function ProductActivationWelcome({ token, productType, user }) {
  const product = productType === 'kids' ? 'pulsera' : ['mascotas', 'mascota', 'mascota_circular'].includes(productType) ? 'placa' : 'producto';
  const activationPath = '/activar/' + encodeURIComponent(token);
  const loginPath = '/login?next=' + encodeURIComponent(activationPath);
  const steps = [
    { icon: UserRound, title: 'Crea tu cuenta o inicia sesión', text: 'Usa tu correo habitual o continúa con Google.' },
    { icon: KeyRound, title: 'Ingresa el PIN del empaque', text: 'Es el código secreto de 6 dígitos de tu producto.' },
    { icon: ContactRound, title: 'Completa y revisa el perfil', text: 'Agrega una foto, los datos y tus contactos.' },
  ];
  return <section className="bg-[#09090b] px-4 py-10 text-white sm:py-14"><div className="mx-auto max-w-xl">
    <div className="text-center"><div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-brand/30 bg-orange-brand/10 text-orange-brand"><ScanLine size={30} aria-hidden="true" /></div>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Activa tu {product} aquí</h1>
      <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-zinc-400">Configura su perfil para que puedan contactarte al escanear tu producto. Ten a mano el PIN incluido en el empaque.</p></div>
    <ol className="my-7 divide-y divide-white/10 rounded-3xl border border-white/10 bg-[#141416] px-5 sm:px-6">
      {steps.map(({ icon: Icon, title, text }, index) => <li key={title} className="flex gap-4 py-5"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-brand/15 text-sm font-bold text-orange-brand">{index + 1}</span><div className="min-w-0 flex-1"><h2 className="flex items-center gap-2 text-sm font-bold sm:text-base"><Icon size={17} className="shrink-0 text-zinc-400" aria-hidden="true" />{title}</h2><p className="mt-1 text-sm leading-relaxed text-zinc-400">{text}</p></div></li>)}
    </ol>
    <Link to={user ? activationPath : loginPath + '&crear=1'} className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-orange-brand px-5 py-4 text-base font-bold transition hover:bg-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-brand">Activar mi {product}<ArrowRight size={20} aria-hidden="true" /></Link>
    {!user && <p className="mt-4 text-center text-sm text-zinc-400">¿Ya tienes cuenta? <Link to={loginPath} className="font-bold text-orange-brand underline-offset-4 hover:underline">Iniciar sesión</Link></p>}
    {user && <p className="mt-4 text-center text-sm text-zinc-400">Ya iniciaste sesión. Continúa con el PIN de tu producto.</p>}
    <aside className="mt-8 rounded-2xl border border-white/10 p-4 text-sm"><h2 className="font-semibold text-zinc-300">¿Encontraste este producto?</h2><p className="mt-1 leading-relaxed text-zinc-500">Todavía no ha sido activado y no tiene información de contacto disponible.</p></aside>
  </div></section>;
}

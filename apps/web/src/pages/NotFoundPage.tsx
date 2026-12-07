import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-4">
      <Card className="relative w-full max-w-lg overflow-hidden px-6 py-10 text-center animate-pop-in sm:px-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-surface text-brand-dark shadow-neo-sm">
          <Compass className="h-9 w-9" />
        </div>

        <p className="num mt-6 text-[96px] leading-none text-brand-deeper sm:text-[120px]">404</p>
        <div className="mx-auto mb-4 mt-3 h-1 w-14 rounded-full bg-cream-deep" aria-hidden="true" />

        <h3 className="mt-2 font-display text-[22px] leading-tight text-ink-strong">
          Ruta no encontrada
        </h3>
        <p className="mx-auto mt-2 max-w-sm font-sans text-[13px] leading-relaxed text-ink-muted">
          La página que buscas no existe o fue movida. Vuelve al resumen del laboratorio para
          continuar.
        </p>

        <Link
          to="/"
          className="focus-ring press mt-7 inline-flex h-10 items-center gap-1.5 rounded-lg bg-gradient-to-br from-brand-dark to-brand-deeper px-4 font-sans text-[13px] tracking-wide text-white shadow-neo-sm transition-colors duration-150 ease-soft hover:shadow-neo-md"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al resumen
        </Link>
      </Card>
    </div>
  );
}

import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, EmptyState } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-lg">
        <EmptyState
          icon={<Compass className="h-10 w-10 text-accent/60" />}
          title="Ruta no encontrada"
          description="La página que buscas no existe o fue movida. Vuelve al resumen operativo para continuar."
          action={
            <Link
              to="/"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-ink-950 shadow-glow transition hover:bg-accent-soft"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al resumen
            </Link>
          }
        />
      </Card>
    </div>
  );
}

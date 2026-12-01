import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, EmptyState } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <Card className="w-full max-w-lg">
        <EmptyState
          icon={<Compass className="h-9 w-9 text-ink-soft" />}
          title="Ruta no encontrada"
          description="La página que buscas no existe o fue movida. Vuelve al resumen del laboratorio para continuar."
          action={
            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-brand px-3.5 text-[13px] font-medium text-white hover:bg-brand-dark"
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

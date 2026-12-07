import type { Role } from '@ciberlab/contracts';
import { ArrowRight, Droplets, Eye, EyeOff, Thermometer, Users, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { Button, Input } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { roleLabel } from '@/lib/format';
import { useLogin, useMe } from '@/lib/queries';

const DEMO_USERS: Array<{ role: Role; email: string; password: string }> = [
  { role: 'ADMIN', email: 'admin@ciberlab.local', password: 'Admin123!' },
  { role: 'COORDINATOR', email: 'coordinador@ciberlab.local', password: 'Coord123!' },
  { role: 'VIEWER', email: 'viewer@ciberlab.local', password: 'Viewer123!' },
];

const VARIABLES = [
  { icon: Thermometer, label: 'Temperatura', range: '18–28 °C' },
  { icon: Droplets, label: 'Humedad relativa', range: '40–70 %' },
  { icon: Users, label: 'Ocupación', range: 'Horario y aforo' },
  { icon: Zap, label: 'Consumo eléctrico', range: 'Umbral configurable' },
];

export default function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('coordinador@ciberlab.local');
  const [password, setPassword] = useState('Coord123!');
  const [showPassword, setShowPassword] = useState(false);

  if (me.data) return <Navigate to="/" replace />;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate(
      { email, password },
      {
        onSuccess: () => {
          const from = (location.state as { from?: string } | null)?.from;
          navigate(from && from !== '/login' ? from : '/', { replace: true });
        },
      },
    );
  };

  const errorMessage =
    login.error instanceof ApiError
      ? login.error.status === 401
        ? 'Correo o contraseña incorrectos.'
        : login.error.message
      : login.error
        ? 'No fue posible iniciar sesión. Verifica que la API esté activa.'
        : null;

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-dark via-brand-deeper to-[#164A5D] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-center xl:px-14">
        <div className="relative">
          <div className="flex items-center">
            <BrandLogo className="h-16 w-auto xl:h-[74px]" />
          </div>

          <div className="mt-11 max-w-xl animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded border border-white/25 bg-white/10 px-3 py-1 font-sans text-[12px] uppercase tracking-eyebrow text-cream">
              Proyecto final · Tecnología de la Información
            </p>
            <h1 className="mt-4 text-balance font-display text-[32px] leading-tight text-white">
              Sistema de monitoreo del Laboratorio de Cibernética Electrónica
            </h1>
            <p className="mt-4 max-w-lg font-sans text-[15px] leading-relaxed text-cream">
              Panel de consulta y operación para temperatura, humedad, ocupación y consumo
              eléctrico. Los datos son simulados y el escenario está delimitado por la ficha del
              proyecto.
            </p>
          </div>

          <div className="mt-8 grid max-w-xl grid-cols-2 gap-3">
            {VARIABLES.map((item) => (
              <div key={item.label}>
                <div className="h-full rounded-2xl border border-cream-deep/40 bg-cream px-3.5 py-3 shadow-[0_3px_10px_rgba(11,45,60,0.16)]">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15 text-brand-deeper">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <p className="mt-2.5 font-sans text-[13px] text-brand-deeper">{item.label}</p>
                  <p className="mt-0.5 font-sans text-[12px] text-brand-deeper/90">{item.range}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="absolute inset-x-10 bottom-9 xl:inset-x-14">
          <p className="inline-flex items-center gap-2 rounded border border-white/25 bg-white/10 px-3 py-1.5 font-sans text-[12px] text-cream">
            <span className="h-1.5 w-1.5 rounded-full bg-cream" />
            Datos 100 % simulados · Proyecto académico sin datos personales
          </p>
        </div>
      </section>

      <section className="relative flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 flex items-center lg:hidden">
            <BrandLogo tone="brand" className="h-11 w-auto" />
          </div>

          <div className="panel rounded-2xl p-6 shadow-neo-md sm:p-8">
            <div className="mb-6">
              <p className="eyebrow">Acceso al panel</p>
              <h2 className="mt-2 font-display text-[28px] leading-tight text-ink-strong">
                Iniciar sesión
              </h2>
              <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-ink-muted">
                Ingresa con una cuenta de demostración según el rol que quieras revisar.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block">
                <span className="label mb-1.5 block">Correo institucional</span>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  placeholder="usuario@ciberlab.local"
                  required
                />
              </label>

              <label className="block">
                <span className="label mb-1.5 block">Contraseña</span>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="focus-ring absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-muted transition-colors duration-150 ease-soft hover:bg-white/70 hover:text-ink"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {errorMessage ? (
                <div className="animate-fade-in rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-[13px] text-danger">
                  {errorMessage}
                </div>
              ) : null}

              <Button type="submit" className="w-full" loading={login.isPending}>
                Entrar al panel
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-6 border-t border-line/60 pt-4">
              <p className="label mb-2">Cuentas de demostración</p>
              <div className="mt-3 space-y-1.5">
                {DEMO_USERS.map((user) => (
                  <div key={user.email}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(user.email);
                        setPassword(user.password);
                      }}
                      className="focus-ring flex w-full items-center justify-between gap-3 rounded-lg border border-line/60 bg-surface px-3.5 py-2.5 text-left shadow-neo-sm transition-colors duration-150 ease-soft hover:bg-neo-raised"
                    >
                      <span className="min-w-0">
                        <span className="block font-sans text-[13px] leading-tight text-ink">
                          {roleLabel(user.role)}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] leading-tight text-ink-muted">
                          {user.email}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                        {user.password}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-5 text-center font-sans text-[11px] leading-relaxed text-ink-soft">
            Proyecto académico · ULSA · Las credenciales son solo para demostración.
          </p>
        </div>
      </section>
    </div>
  );
}

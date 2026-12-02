import type { Role } from '@ciberlab/contracts';
import { ArrowRight, Droplets, Eye, EyeOff, Thermometer, Users, Zap } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LabMark } from '@/components/LabMark';
import { IsoLabScene } from '@/components/IsoLabScene';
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
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-brand-dark via-brand to-brand-deeper px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-14">
        <div
          aria-hidden="true"
          className="aurora animate-aurora pointer-events-none absolute inset-0 opacity-60"
        />
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute inset-0 animate-drift">
            <div className="absolute -left-28 -top-24 h-[28rem] w-[28rem] rounded-full bg-cream/25 blur-3xl" />
            <div className="absolute -bottom-36 right-[-6rem] h-[26rem] w-[26rem] rounded-full bg-brand-light/25 blur-3xl" />
            <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-cream/10 blur-3xl" />
          </div>
        </div>

        <div className="relative">
          <div className="flex items-center gap-3">
            <LabMark className="h-10 w-10 drop-shadow-[0_8px_18px_rgba(11,45,60,0.45)]" inverted />
            <div>
              <p className="font-display text-[17px] tracking-tight text-white">CiberLab Vital</p>
              <p className="mt-0.5 font-sans text-[10px] uppercase tracking-eyebrow text-cream/80">
                Universidad Tecnológica La Salle
              </p>
            </div>
          </div>

          <div className="mt-16 max-w-xl animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-sans text-[11px] uppercase tracking-[0.16em] text-cream/85 backdrop-blur-sm">
              Proyecto final · Tecnología de la Información
            </p>
            <h1 className="mt-4 text-balance font-display text-[30px] leading-tight text-white">
              Sistema de monitoreo del Laboratorio de Cibernética Electrónica
            </h1>
            <p className="mt-4 max-w-lg font-sans text-[14px] leading-relaxed text-cream/80">
              Panel de consulta y operación para temperatura, humedad, ocupación y consumo
              eléctrico. Los datos son simulados y el escenario está delimitado por la ficha del
              proyecto.
            </p>
          </div>

          <div className="stagger mt-7 flex max-w-xl flex-wrap gap-2">
            {VARIABLES.map((item) => (
              <div key={item.label}>
                <span className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 font-sans text-[11px] text-cream/90 backdrop-blur-sm transition-colors duration-300 hover:bg-white/15">
                  <item.icon className="h-3.5 w-3.5 text-cream" />
                  {item.label}
                  <span className="font-sans text-[10px] text-cream/60">{item.range}</span>
                </span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex min-h-0 max-h-[34vh] flex-1 items-center justify-center">
            <IsoLabScene className="h-full w-full" />
          </div>
        </div>

        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 font-sans text-[11px] text-cream/80 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-cream shadow-[0_0_8px_rgba(255,251,213,0.9)]" />
            Datos 100 % simulados · Proyecto académico sin datos personales
          </p>
        </div>
      </section>

      <section className="relative flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LabMark className="h-9 w-9 drop-shadow-[0_6px_14px_rgba(61,151,188,0.35)]" />
            <div>
              <p className="font-display text-[16px] tracking-tight text-ink-strong">
                CiberLab Vital
              </p>
              <p className="mt-0.5 font-sans text-[10px] uppercase tracking-eyebrow text-ink-muted">
                Laboratorio de Cibernética Electrónica
              </p>
            </div>
          </div>

          <div className="panel rounded-2xl p-6 shadow-neo-xl sm:p-8">
            <div className="mb-6">
              <p className="eyebrow">Acceso al panel</p>
              <h2 className="mt-2 font-display text-[26px] leading-tight text-ink-strong">
                Iniciar sesión
              </h2>
              <p className="mt-1.5 font-sans text-[12px] leading-relaxed text-ink-muted">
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
                    className="focus-ring absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-ink-muted transition-all duration-200 ease-soft hover:bg-white/70 hover:text-ink hover:shadow-neo-sm"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {errorMessage ? (
                <div className="animate-fade-in rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-[12px] text-danger shadow-neo-xs">
                  {errorMessage}
                </div>
              ) : null}

              <Button type="submit" className="w-full" loading={login.isPending}>
                Entrar al panel
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-6 border-t border-white/70 pt-4">
              <p className="label mb-2">Cuentas de demostración</p>
              <div className="stagger mt-3 space-y-1.5">
                {DEMO_USERS.map((user) => (
                  <div key={user.email}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(user.email);
                        setPassword(user.password);
                      }}
                      className="focus-ring flex w-full items-center justify-between gap-3 rounded-lg bg-surface px-3.5 py-2.5 text-left shadow-neo-sm transition-all duration-300 ease-soft hover:-translate-y-px hover:shadow-neo-md"
                    >
                      <span className="min-w-0">
                        <span className="block font-sans text-[12px] leading-tight text-ink">
                          {roleLabel(user.role)}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[10px] leading-tight text-ink-muted">
                          {user.email}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-ink-muted">
                        {user.password}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-5 text-center font-sans text-[10px] leading-relaxed text-ink-soft">
            Proyecto académico · ULSA · Las credenciales son solo para demostración.
          </p>
        </div>
      </section>
    </div>
  );
}

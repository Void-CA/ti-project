import type { Role } from '@ciberlab/contracts';
import {
  ArrowRight,
  Droplets,
  Eye,
  EyeOff,
  ShieldCheck,
  Thermometer,
  Users,
  Zap,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LabMark } from '@/components/LabMark';
import { Button, Input } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { roleLabel } from '@/lib/format';
import { useLogin, useMe } from '@/lib/queries';

const DEMO_USERS: Array<{ role: Role; email: string; password: string }> = [
  { role: 'ADMIN', email: 'admin@ciberlab.local', password: 'Admin123!' },
  { role: 'COORDINATOR', email: 'coordinador@ciberlab.local', password: 'Coord123!' },
  { role: 'VIEWER', email: 'viewer@ciberlab.local', password: 'Viewer123!' },
];

const FEATURES = [
  { icon: Thermometer, label: 'Temperatura', value: '18-28 \u00b0C' },
  { icon: Droplets, label: 'Humedad', value: '40-70 %' },
  { icon: Users, label: 'Ocupación', value: 'por horario' },
  { icon: Zap, label: 'Consumo', value: 'umbral configurable' },
];

export default function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('coordinador@ciberlab.local');
  const [password, setPassword] = useState('Coord123!');
  const [showPassword, setShowPassword] = useState(false);

  if (me.data) {
    return <Navigate to="/" replace />;
  }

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
        ? 'No fue posible iniciar sesión. Verifica que la API este activa.'
        : null;

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <section className="relative hidden overflow-hidden border-r border-white/[0.06] bg-ink-950 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 grid-bg opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(34,211,238,0.12),transparent_38%),radial-gradient(circle_at_80%_75%,rgba(167,139,250,0.09),transparent_35%)]" />
        <div className="pointer-events-none absolute left-0 right-0 top-0 h-24 bg-gradient-to-b from-accent/10 to-transparent" />

        <div className="relative z-10 p-10 xl:p-14">
          <div className="flex items-center gap-3">
            <LabMark className="h-12 w-12" />
            <div>
              <p className="text-lg font-semibold tracking-tight text-white">CiberLab Vital</p>
              <p className="label mt-0.5 text-[10px] text-accent/70">
                Laboratorio de Cibernética Electrónica
              </p>
            </div>
          </div>

          <div className="mt-20 max-w-xl">
            <p className="label mb-4 text-accent/80">Sistema inteligente de monitoreo</p>
            <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-white xl:text-5xl">
              Los signos vitales del laboratorio,
              <span className="text-accent"> en tiempo real.</span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-slate-400">
              Temperatura, humedad, ocupación y consumo eléctrico en una sola vista operativa. Datos
              simulados, reglas de alerta y evidencia trazable para el responsable del laboratorio.
            </p>
          </div>

          <div className="mt-10 grid max-w-xl grid-cols-2 gap-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.label}
                className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-3 backdrop-blur"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/15 bg-accent/10 text-accent">
                  <feature.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-300">{feature.label}</p>
                  <p className="font-mono text-[10px] text-slate-500">{feature.value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-end justify-between gap-6 p-10 xl:p-14">
          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <ShieldCheck className="h-4 w-4 text-mint" />
            Sesión HttpOnly · roles y auditoría
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.02] px-3 py-1.5">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              simulación activa
            </span>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LabMark className="h-10 w-10" />
            <div>
              <p className="text-base font-semibold text-white">CiberLab Vital</p>
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Monitoreo del laboratorio
              </p>
            </div>
          </div>

          <div className="panel p-6 sm:p-8">
            <div className="mb-6">
              <p className="label mb-2 text-accent/80">Acceso operativo</p>
              <h2 className="text-2xl font-semibold tracking-tight text-white">Iniciar sesión</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Usa una cuenta de demostración para explorar el panel segun tu rol.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block">
                <span className="label mb-2 block">Correo institucional</span>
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
                <span className="label mb-2 block">Contraseña</span>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    className="pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 hover:bg-white/5 hover:text-slate-200"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {errorMessage ? (
                <div className="rounded-xl border border-rose/20 bg-rose/10 px-3 py-2 text-xs text-rose">
                  {errorMessage}
                </div>
              ) : null}

              <Button type="submit" className="w-full" loading={login.isPending}>
                Entrar al laboratorio
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-6 border-t border-white/[0.06] pt-4">
              <p className="label mb-3">Cuentas de demostración</p>
              <div className="space-y-2">
                {DEMO_USERS.map((user) => (
                  <button
                    key={user.email}
                    type="button"
                    onClick={() => {
                      setEmail(user.email);
                      setPassword(user.password);
                    }}
                    className="focus-ring flex w-full items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-left transition hover:border-accent/25 hover:bg-accent/5"
                  >
                    <span>
                      <span className="block text-[11px] font-semibold text-slate-200">
                        {roleLabel(user.role)}
                      </span>
                      <span className="block font-mono text-[10px] text-slate-500">
                        {user.email}
                      </span>
                    </span>
                    <span className="rounded-md border border-white/10 bg-ink-950/60 px-2 py-1 font-mono text-[10px] text-slate-400">
                      {user.password}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-6 text-center text-[10px] leading-relaxed text-slate-600">
            Proyecto académico · datos 100 % simulados · las credenciales son solo para
            demostración.
          </p>
        </div>
      </section>
    </div>
  );
}

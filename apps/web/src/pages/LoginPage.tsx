import type { Role } from '@ciberlab/contracts';
import { ArrowRight, Droplets, Eye, EyeOff, Thermometer, Users, Zap } from 'lucide-react';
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
      <section className="hidden flex-col justify-between bg-brand px-10 py-10 text-white lg:flex xl:px-14">
        <div>
          <div className="flex items-center gap-3">
            <LabMark className="h-10 w-10" inverted />
            <div>
              <p className="text-[16px] font-semibold">CiberLab Vital</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-wider text-blue-100">
                Universidad Tecnológica La Salle
              </p>
            </div>
          </div>

          <div className="mt-16 max-w-xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-blue-200">
              Proyecto final · Tecnología de la Información
            </p>
            <h1 className="mt-3 text-[30px] font-semibold leading-tight">
              Sistema de monitoreo del Laboratorio de Cibernética Electrónica
            </h1>
            <p className="mt-4 max-w-lg text-[14px] leading-relaxed text-blue-100">
              Panel de consulta y operación para temperatura, humedad, ocupación y consumo
              eléctrico. Los datos son simulados y el escenario está delimitado por la ficha del
              proyecto.
            </p>
          </div>

          <div className="mt-10 grid max-w-xl grid-cols-2 gap-3">
            {VARIABLES.map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-white/15 bg-white/[0.06] px-3 py-3"
              >
                <item.icon className="h-4 w-4 text-blue-200" />
                <p className="mt-2 text-[12px] font-medium">{item.label}</p>
                <p className="mt-0.5 text-[11px] text-blue-200">{item.range}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="text-[11px] text-blue-200">
          Datos 100 % simulados · Proyecto académico sin datos personales
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LabMark className="h-9 w-9" />
            <div>
              <p className="text-[15px] font-semibold text-ink-strong">CiberLab Vital</p>
              <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                Laboratorio de Cibernética Electrónica
              </p>
            </div>
          </div>

          <div className="panel p-6 sm:p-7">
            <div className="mb-6">
              <p className="text-[11px] font-medium text-brand">Acceso al panel</p>
              <h2 className="mt-1 text-[22px] font-semibold tracking-tight text-ink-strong">
                Iniciar sesión
              </h2>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                Ingresa con una cuenta de demostración según el rol que quieras revisar.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Correo institucional
                </span>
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
                <span className="mb-1.5 block text-[11px] font-medium text-ink-muted">
                  Contraseña
                </span>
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
                    className="focus-ring absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-soft hover:bg-slate-100 hover:text-ink"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {errorMessage ? (
                <div className="rounded-md border border-danger-border bg-danger-bg px-3 py-2 text-[12px] text-danger">
                  {errorMessage}
                </div>
              ) : null}

              <Button type="submit" className="w-full" loading={login.isPending}>
                Entrar al panel
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-6 border-t border-line pt-4">
              <p className="mb-2 text-[11px] font-medium text-ink-muted">Cuentas de demostración</p>
              <div className="divide-y divide-line rounded-md border border-line">
                {DEMO_USERS.map((user) => (
                  <button
                    key={user.email}
                    type="button"
                    onClick={() => {
                      setEmail(user.email);
                      setPassword(user.password);
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition hover:bg-slate-50"
                  >
                    <span>
                      <span className="block text-[11px] font-medium text-ink">
                        {roleLabel(user.role)}
                      </span>
                      <span className="block font-mono text-[10px] text-ink-muted">
                        {user.email}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-ink-soft">{user.password}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-[10px] leading-relaxed text-ink-soft">
            Proyecto académico · ULSA · Las credenciales son solo para demostración.
          </p>
        </div>
      </section>
    </div>
  );
}

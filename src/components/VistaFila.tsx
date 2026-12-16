import { useEffect, useRef, useState } from 'react';
import { onSnapshot, query, where } from 'firebase/firestore';
import { Scissors, Ticket, Users, User, Bell, CheckCircle2, LogOut, Loader2 } from 'lucide-react';
import type { Configuracion, Turno } from '../firebase';
import { colTurnos, crearTurno, borrarTurno, fechaLocalISO, nuevoIdTurno } from '../firebase';

// Vista pública /fila: el cliente se anota solo en la fila del día (link o QR).
// No abre el panel del barbero y solo muestra códigos, no los nombres de otros clientes.

const CLAVE = 'miTurnoFila';
type Guardado = { id: string; fecha: string };

const leerGuardado = (): Guardado | null => {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) || 'null') as Guardado | null;
    return g && g.fecha === fechaLocalISO() ? g : null;
  } catch {
    return null;
  }
};

const guardar = (g: Guardado | null) => {
  try {
    if (g) localStorage.setItem(CLAVE, JSON.stringify(g));
    else localStorage.removeItem(CLAVE);
  } catch {
    // Navegador sin almacenamiento: el turno se crea igual, solo no se recuerda al recargar.
  }
};

export default function VistaFila({ config }: { config: Configuracion }) {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [cargado, setCargado] = useState(false);
  const [mio, setMio] = useState<Guardado | null>(leerGuardado);
  const [nombre, setNombre] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const idPendiente = useRef<string | null>(null);

  // Fila del día en tiempo real.
  useEffect(() => {
    const u = onSnapshot(
      query(colTurnos, where('fecha', '==', fechaLocalISO())),
      (snap) => {
        setTurnos(
          snap.docs.map((d) => ({ id: d.id, ...d.data() } as Turno)).sort((a, b) => a.creadoEn - b.creadoEn),
        );
        setCargado(true);
      },
      (e) => {
        console.error('No se pudo leer la fila', e);
        setCargado(true);
      },
    );
    return () => u();
  }, []);

  const actual = turnos.find((t) => t.estado === 'atendiendo');
  const enEspera = turnos.filter((t) => t.estado === 'espera');
  const miTurno = mio ? turnos.find((t) => t.id === mio.id) : undefined;

  // Si el barbero reinició el día o borró el turno, se olvida en este celular.
  useEffect(() => {
    if (cargado && mio && !miTurno && !enviando) {
      const t = setTimeout(() => {
        guardar(null);
        setMio(null);
      }, 4000);
      return () => clearTimeout(t);
    }
  }, [cargado, mio, miTurno, enviando]);

  const unirme = async () => {
    if (enviando) return;
    if (!nombre.trim()) {
      setError('Escribe tu nombre o apodo.');
      return;
    }
    if (!navigator.onLine) {
      setError('Necesitas internet para tomar tu turno. Revisa tu señal e intenta otra vez.');
      return;
    }
    setError('');
    setEnviando(true);
    try {
      if (!idPendiente.current) idPendiente.current = nuevoIdTurno();
      const { id } = await crearTurno(nombre, fechaLocalISO(), 'fila', idPendiente.current);
      idPendiente.current = null;
      const g = { id, fecha: fechaLocalISO() };
      guardar(g);
      setMio(g);
      setNombre('');
    } catch (e) {
      console.error(e);
      setError('No se pudo tomar el turno. Tu conexión está lenta o caída: intenta otra vez.');
    } finally {
      setEnviando(false);
    }
  };

  const salir = async () => {
    if (!miTurno) return;
    if (!confirmarSalida) {
      setConfirmarSalida(true);
      setTimeout(() => setConfirmarSalida(false), 3000);
      return;
    }
    await borrarTurno(miTurno.id);
    guardar(null);
    setMio(null);
    setConfirmarSalida(false);
  };

  const antes = miTurno ? enEspera.filter((t) => t.creadoEn < miTurno.creadoEn).length : 0;

  return (
    <div className="min-h-screen safe-bottom">
      <header className="sticky top-0 z-30 bg-[#faf5f0]/95 backdrop-blur border-b border-neutral-200/70">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center shadow-md shadow-orange-500/30">
            <Scissors className="text-white" size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-extrabold leading-tight truncate">{config.nombreNegocio}</h1>
            <p className="text-[10px] text-neutral-500">Fila del día · toma tu turno</p>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-5 pb-10 space-y-4 anim-entrada">
        {/* Estado de la fila */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-neutral-950 text-white rounded-2xl p-4 text-center">
            <p className="text-[10px] font-bold tracking-[0.2em] text-orange-400 mb-1">ATENDIENDO</p>
            <p className="text-3xl font-extrabold tracking-tight">{actual ? actual.codigo : '—'}</p>
          </div>
          <div className="bg-white border border-neutral-200 rounded-2xl p-4 text-center">
            <p className="text-[10px] font-bold tracking-[0.2em] text-neutral-500 mb-1">EN ESPERA</p>
            <p className="text-3xl font-extrabold tracking-tight">{cargado ? enEspera.length : '…'}</p>
          </div>
        </div>

        {mio && !miTurno ? (
          <div className="bg-white border border-neutral-200 rounded-3xl p-8 flex justify-center">
            <Loader2 className="animate-spin text-orange-500" size={28} />
          </div>
        ) : miTurno ? (
          <div className="bg-white border-2 border-orange-500 rounded-3xl p-6 text-center shadow-lg shadow-orange-500/10">
            <p className="text-[10px] font-bold tracking-[0.3em] text-orange-500 mb-2">TU TURNO</p>
            <p className="text-6xl font-extrabold tracking-tight mb-1">{miTurno.codigo}</p>
            <p className="text-sm font-semibold text-neutral-600 mb-5 truncate">{miTurno.nombre}</p>

            {miTurno.estado === 'espera' && (
              <div className="bg-orange-50 rounded-2xl py-3 px-4">
                {antes === 0 ? (
                  <p className="text-sm font-bold text-orange-600 flex items-center justify-center gap-1.5">
                    <Bell size={16} /> ¡Eres el siguiente!
                  </p>
                ) : (
                  <p className="text-sm font-bold text-neutral-700 flex items-center justify-center gap-1.5">
                    <Users size={16} className="text-orange-500" />
                    {antes === 1 ? 'Va 1 persona antes de ti' : `Van ${antes} personas antes de ti`}
                  </p>
                )}
              </div>
            )}
            {miTurno.estado === 'atendiendo' && (
              <div className="bg-orange-500 text-white rounded-2xl py-3 px-4">
                <p className="text-base font-extrabold flex items-center justify-center gap-1.5">
                  <Bell size={18} /> ¡Es tu turno! Acércate al barbero
                </p>
              </div>
            )}
            {miTurno.estado === 'atendido' && (
              <div className="bg-green-50 text-green-700 rounded-2xl py-3 px-4">
                <p className="text-sm font-bold flex items-center justify-center gap-1.5">
                  <CheckCircle2 size={16} /> ¡Listo! Gracias por tu visita
                </p>
              </div>
            )}
            {miTurno.estado === 'saltado' && (
              <div className="bg-neutral-100 text-neutral-700 rounded-2xl py-3 px-4">
                <p className="text-sm font-bold">Te llamaron y no estabas.</p>
                <p className="text-xs text-neutral-500 mt-0.5">Avísale al barbero para que te vuelva a poner en la fila.</p>
              </div>
            )}

            <p className="text-[11px] text-neutral-400 mt-4">Esta pantalla se actualiza sola. Puedes dejarla abierta.</p>

            {(miTurno.estado === 'espera' || miTurno.estado === 'saltado') && (
              <button
                onClick={salir}
                className={`mt-4 inline-flex items-center gap-1.5 text-xs font-bold px-4 py-2 rounded-full border transition-colors ${
                  confirmarSalida ? 'bg-red-500 border-red-500 text-white' : 'border-neutral-200 text-neutral-500'
                }`}
              ><LogOut size={13} /> {confirmarSalida ? '¿Salir de la fila? Toca otra vez' : 'Salir de la fila'}</button>
            )}
            {miTurno.estado === 'atendido' && (
              <button
                onClick={() => { guardar(null); setMio(null); }}
                className="mt-4 text-xs font-bold text-orange-500"
              >Tomar otro turno</button>
            )}
          </div>
        ) : (
          <section className="bg-white border border-neutral-200 rounded-3xl p-5">
            <p className="text-xs font-bold text-neutral-500 mb-2 flex items-center gap-1.5"><User size={13} /> TU NOMBRE O APODO</p>
            <input
              value={nombre}
              onChange={(e) => { setNombre(e.target.value); if (error) setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') unirme(); }}
              maxLength={30}
              autoComplete="given-name"
              placeholder="Ej: Carlos, El Flaco…"
              className="w-full bg-[#faf5f0] border-2 border-neutral-200 rounded-2xl px-4 py-3 text-sm font-semibold outline-none focus:border-orange-400"
            />
            {error && <p role="alert" className="text-xs font-semibold text-red-500 mt-2">{error}</p>}
            <button
              onClick={unirme}
              disabled={enviando}
              className="mt-4 w-full bg-orange-500 text-white font-bold py-3.5 rounded-2xl shadow-md shadow-orange-500/30 flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98] transition-transform"
            >
              {enviando ? <Loader2 size={18} className="animate-spin" /> : <Ticket size={18} />}
              {enviando ? 'Tomando tu turno…' : 'Tomar turno'}
            </button>
            <p className="text-[11px] text-neutral-400 mt-3 text-center">
              Te sumas al final de la fila de hoy y ves en vivo cuántos van antes de ti.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

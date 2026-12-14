import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Scissors, Plus, Copy, Users, Stamp, Gift, CalendarDays,
  Search, Link2, Check, ChevronRight,
} from 'lucide-react';
import BottomNav, { type Pestana } from './BottomNav';
import TarjetaFidelidad from './TarjetaFidelidad';
import TarjetaSellos from './TarjetaSellos';
import Ajustes from './Ajustes';
import PestanaTurnos from './PestanaTurnos';
import { MOSTRAR_RESERVAS } from '../opciones';
import type { Cliente, Configuracion, Reserva } from '../firebase';
import {
  colClientes, colReservas, crearCliente, actualizarCliente, guardarConfiguracion, nuevoIdCliente,
} from '../firebase';
import { onSnapshot } from 'firebase/firestore';

type Props = {
  config: Configuracion;
  setConfig: (c: Configuracion) => void;
  irAReservar: () => void;
};

export default function PanelBarbero({ config, setConfig, irAReservar }: Props) {
  const [pestana, setPestana] = useState<Pestana>('inicio');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [nuevo, setNuevo] = useState({ nombre: '', apellido: '', telefono: '', direccion: '' });
  const [modalNuevo, setModalNuevo] = useState(false);
  const [guardandoCliente, setGuardandoCliente] = useState(false);
  const [errorCliente, setErrorCliente] = useState('');
  const idClientePendiente = useRef<string | null>(null);
  const [clienteAbierto, setClienteAbierto] = useState<Cliente | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [whatsapp, setWhatsapp] = useState(config.whatsapp);
  const [guardadoWa, setGuardadoWa] = useState(false);

  useEffect(() => {
    const u1 = onSnapshot(colClientes, (snap) => {
      setClientes(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Cliente)));
    });
    const u2 = onSnapshot(colReservas, (snap) => {
      setReservas(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Reserva)).sort((a, b) =>
        (a.fecha + a.hora).localeCompare(b.fecha + b.hora)));
    });
    return () => { u1(); u2(); };
  }, []);

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter((c) =>
      `${c.nombre} ${c.apellido} ${c.direccion}`.toLowerCase().includes(q));
  }, [clientes, busqueda]);

  const sellosHoy = useMemo(() => {
    const inicioDia = new Date().setHours(0, 0, 0, 0);
    return clientes.reduce((s, c) => s + (c.creadoEn && c.creadoEn > inicioDia ? c.sellos : 0), 0);
  }, [clientes]);
  const premiosHoy = clientes.reduce((s, c) => s + c.premios, 0);

  const darSello = async (c: Cliente) => {
    await actualizarCliente(c.id, { sellos: c.sellos + 1 });
    setClienteAbierto((prev) => prev ? { ...prev, sellos: prev.sellos + 1 } : prev);
  };

  const canjear = async (c: Cliente) => {
    await actualizarCliente(c.id, { sellos: 0, premios: c.premios + 1 });
    setClienteAbierto({ ...c, sellos: 0, premios: c.premios + 1 });
  };

  const abrirModalNuevo = () => {
    setErrorCliente('');
    setModalNuevo(true);
  };

  const cerrarModalNuevo = () => {
    setModalNuevo(false);
    setErrorCliente('');
    idClientePendiente.current = null;
  };

  const registrarCliente = async () => {
    if (guardandoCliente) return;
    const nombre = nuevo.nombre.trim();
    const telefono = nuevo.telefono.trim();
    if (!nombre && !telefono) {
      setErrorCliente('Escribe al menos un nombre/apodo o un teléfono/WhatsApp.');
      return;
    }
    if (!navigator.onLine) {
      setErrorCliente('Sin conexión a internet. Revisa tu señal e intenta otra vez.');
      return;
    }
    setErrorCliente('');
    setGuardandoCliente(true);
    // Mismo id en cada reintento: si el primer intento llega tarde, no se crea un duplicado.
    if (!idClientePendiente.current) idClientePendiente.current = nuevoIdCliente();
    try {
      await Promise.race([
        crearCliente({
          nombre: nombre || 'Cliente',
          apellido: nuevo.apellido.trim(),
          telefono,
          direccion: nuevo.direccion.trim(),
        }, idClientePendiente.current),
        new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('tiempo agotado')), 10000)),
      ]);
      idClientePendiente.current = null;
      setNuevo({ nombre: '', apellido: '', telefono: '', direccion: '' });
      setModalNuevo(false);
    } catch (e) {
      console.error('No se pudo guardar el cliente', e);
      setErrorCliente('No se pudo guardar. Revisa tu conexión e intenta otra vez.');
    } finally {
      setGuardandoCliente(false);
    }
  };

  const copiarLink = async () => {
    const url = `${window.location.origin}/reservar`;
    try { await navigator.clipboard.writeText(url); } catch { /* sin permiso */ }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1800);
  };

  const guardarWhatsapp = async () => {
    await guardarConfiguracion({ whatsapp: whatsapp.trim() });
    setConfig({ ...config, whatsapp: whatsapp.trim() });
    setGuardadoWa(true);
    setTimeout(() => setGuardadoWa(false), 1800);
  };

  return (
    <div className="min-h-screen safe-bottom">
      <header className="sticky top-0 z-30 bg-[#faf5f0]/95 backdrop-blur border-b border-neutral-200/70">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-orange-500 flex items-center justify-center shadow-md shadow-orange-500/30">
            <Scissors className="text-white" size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <input
              value={config.nombreNegocio}
              onChange={(e) => setConfig({ ...config, nombreNegocio: e.target.value })}
              onBlur={() => guardarConfiguracion({ nombreNegocio: config.nombreNegocio })}
              className="bg-transparent font-extrabold text-base leading-tight w-full min-w-0 outline-none focus:bg-white rounded px-1"
            />
            <p className="text-[10px] text-green-600 font-semibold flex items-center gap-1 px-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" /> Activo
            </p>
          </div>
          {MOSTRAR_RESERVAS && (
            <button
              onClick={irAReservar}
              className="shrink-0 text-[10px] font-bold tracking-wide text-neutral-400 hover:text-orange-500 border border-neutral-200 rounded-full px-2.5 py-1.5 transition-colors whitespace-nowrap"
            >VER RESERVAS</button>
          )}
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 anim-entrada">
        {pestana === 'inicio' && (
          <section className="space-y-4">
            <button
              onClick={() => setPestana('clientes')}
              className="w-full text-left bg-gradient-to-br from-orange-500 to-orange-600 rounded-3xl p-6 text-white shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-transform"
            >
              <Stamp size={28} className="mb-3" />
              <p className="text-xl font-extrabold">Dar sello a cliente</p>
              <p className="text-white/80 text-sm mt-1 flex items-center gap-1">
                Toca aquí y elige un cliente <ChevronRight size={14} />
              </p>
            </button>

            <div className={`grid gap-2 ${MOSTRAR_RESERVAS ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <button
                onClick={() => setPestana('clientes')}
                className="flex flex-col items-center gap-1.5 bg-white rounded-2xl py-4 border border-neutral-200 text-xs font-semibold active:scale-95 transition-transform"
              ><Stamp size={20} className="text-orange-500" /> Dar sello</button>
              <button
                onClick={() => { setPestana('clientes'); abrirModalNuevo(); }}
                className="flex flex-col items-center gap-1.5 bg-white rounded-2xl py-4 border border-neutral-200 text-xs font-semibold active:scale-95 transition-transform"
              ><Plus size={20} className="text-orange-500" /> Nuevo cliente</button>
              {MOSTRAR_RESERVAS && (
                <button
                  onClick={copiarLink}
                  className="flex flex-col items-center gap-1.5 bg-white rounded-2xl py-4 border border-neutral-200 text-xs font-semibold active:scale-95 transition-transform"
                >{copiado ? <Check size={20} className="text-green-500" /> : <Copy size={20} className="text-orange-500" />} {copiado ? '¡Copiado!' : 'Copiar link'}</button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { etiqueta: 'Clientes', valor: clientes.length, icono: Users },
                { etiqueta: 'Sellos hoy', valor: sellosHoy, icono: Stamp },
                { etiqueta: 'Premios', valor: premiosHoy, icono: Gift },
              ].map(({ etiqueta, valor, icono: Icono }) => (
                <div key={etiqueta} className="bg-white rounded-2xl p-3 border border-neutral-200 text-center">
                  <Icono size={16} className="mx-auto text-orange-500 mb-1" />
                  <p className="text-xl font-extrabold">{valor}</p>
                  <p className="text-[10px] text-neutral-500 font-medium">{etiqueta}</p>
                </div>
              ))}
            </div>

            {MOSTRAR_RESERVAS && (
            <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
              <p className="px-4 pt-3 pb-1 text-xs font-bold text-neutral-500 flex items-center gap-1.5">
                <CalendarDays size={13} /> Últimas reservas
              </p>
              {reservas.slice(-5).reverse().map((r) => (
                <div key={r.id} className="px-4 py-2.5 flex items-center justify-between border-t border-neutral-100 first:border-t-0">
                  <div>
                    <p className="text-sm font-semibold">{r.nombre}</p>
                    <p className="text-[11px] text-neutral-500">{r.servicio}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-orange-500">{r.hora}</p>
                    <p className="text-[10px] text-neutral-400">{r.fecha}</p>
                  </div>
                </div>
              ))}
              {reservas.length === 0 && (
                <p className="px-4 pb-4 pt-1 text-xs text-neutral-400">Aún no hay reservas registradas.</p>
              )}
            </div>
            )}
          </section>
        )}

        {pestana === 'clientes' && (
          <section className="space-y-3">
            <div className="flex gap-2">
              <div className="flex-1 flex items-center gap-2 bg-white border border-neutral-200 rounded-xl px-3">
                <Search size={16} className="text-neutral-400" />
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por nombre, apellido o dirección"
                  className="w-full py-2.5 text-sm bg-transparent outline-none placeholder:text-neutral-400"
                />
              </div>
              <button
                onClick={abrirModalNuevo}
                className="w-11 h-11 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-md shadow-orange-500/30 active:scale-95 transition-transform"
              ><Plus size={22} /></button>
            </div>

            {clientesFiltrados.map((c) => (
              <button
                key={c.id}
                onClick={() => setClienteAbierto(c)}
                className="w-full bg-white border border-neutral-200 rounded-2xl p-3.5 flex items-center gap-3 text-left active:scale-[0.98] transition-transform"
              >
                <div className="w-10 h-10 shrink-0 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center font-extrabold text-sm">
                  {(c.nombre[0] ?? 'C').toUpperCase()}{(c.apellido[0] ?? '').toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{c.nombre} {c.apellido}</p>
                  <p className="text-[11px] text-neutral-500 truncate">{[c.telefono, c.direccion].filter(Boolean).join(' · ') || 'Sin datos de contacto'}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-extrabold text-orange-500">{c.sellos}/{config.metaSellos}</p>
                  <p className="text-[10px] text-neutral-400">sellos</p>
                </div>
                <ChevronRight size={16} className="text-neutral-300" />
              </button>
            ))}
            {clientesFiltrados.length === 0 && (
              <p className="text-center text-sm text-neutral-400 py-10">
                {clientes.length === 0 ? 'Toca + para registrar tu primer cliente.' : 'Sin resultados.'}
              </p>
            )}
          </section>
        )}

        {pestana === 'turnos' && (
          <PestanaTurnos />
        )}

        {pestana === 'tarjeta' && (
          <TarjetaPersonalizacion config={config} setConfig={setConfig} />
        )}

        {pestana === 'ajustes' && (
          <Ajustes config={config} setConfig={setConfig} />
        )}

        {MOSTRAR_RESERVAS && pestana === 'reservas' && (
          <section className="space-y-4">
            <div className="bg-white border border-neutral-200 rounded-2xl p-4">
              <p className="text-sm font-bold mb-1 flex items-center gap-1.5">
                <Link2 size={15} className="text-orange-500" /> WhatsApp del barbero
              </p>
              <p className="text-[11px] text-neutral-500 mb-3">Formato Perú: 51XXXXXXXXX</p>
              <div className="flex flex-col gap-2">
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ''))}
                  placeholder="51987654321"
                  inputMode="numeric"
                  className="w-full min-w-0 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400"
                />
                <button
                  onClick={guardarWhatsapp}
                  className="w-full bg-neutral-900 text-white text-sm font-semibold py-2.5 rounded-xl active:scale-[0.98] transition-transform"
                >{guardadoWa ? '¡Listo!' : 'Guardar'}</button>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-2xl overflow-hidden">
              <p className="px-4 pt-3 pb-2 text-xs font-bold text-neutral-500">Citas registradas ({reservas.length})</p>
              {reservas.map((r) => (
                <div key={r.id} className="px-4 py-3 border-t border-neutral-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">{r.nombre}</p>
                    <p className="text-[11px] text-neutral-500">{r.servicio}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-orange-500">{r.hora}</p>
                    <p className="text-[10px] text-neutral-400">{r.fecha}</p>
                  </div>
                </div>
              ))}
              {reservas.length === 0 && (
                <p className="px-4 pb-4 text-xs text-neutral-400">Todavía no hay citas.</p>
              )}
            </div>
          </section>
        )}
      </main>

      {modalNuevo && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center" onClick={cerrarModalNuevo}>
          <div className="anim-hoja w-full max-w-md bg-[#faf5f0] rounded-t-3xl sm:rounded-3xl p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-extrabold text-lg mb-4">Nuevo cliente</h3>
            <input
              value={nuevo.nombre}
              onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
              placeholder="Nombre o apodo"
              className="w-full border border-neutral-200 rounded-xl px-3 py-3 text-sm mb-2 outline-none focus:border-orange-400 bg-white"
            />
            <input
              value={nuevo.apellido}
              onChange={(e) => setNuevo({ ...nuevo, apellido: e.target.value })}
              placeholder="Apellido (opcional)"
              className="w-full border border-neutral-200 rounded-xl px-3 py-3 text-sm mb-2 outline-none focus:border-orange-400 bg-white"
            />
            <input
              value={nuevo.telefono}
              onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })}
              placeholder="Teléfono / WhatsApp (opcional)"
              inputMode="tel"
              className="w-full border border-neutral-200 rounded-xl px-3 py-3 text-sm mb-2 outline-none focus:border-orange-400 bg-white"
            />
            <input
              value={nuevo.direccion}
              onChange={(e) => setNuevo({ ...nuevo, direccion: e.target.value })}
              placeholder="Dirección (opcional)"
              className="w-full border border-neutral-200 rounded-xl px-3 py-3 text-sm mb-2 outline-none focus:border-orange-400 bg-white"
            />
            {errorCliente && (
              <p role="alert" className="text-xs font-semibold text-red-500 mt-1">{errorCliente}</p>
            )}
            <div className="flex gap-2 mt-3">
              <button onClick={cerrarModalNuevo} className="flex-1 border-2 border-neutral-200 font-semibold py-3 rounded-xl">Cancelar</button>
              <button
                onClick={registrarCliente}
                disabled={guardandoCliente}
                className="flex-1 bg-orange-500 text-white font-bold py-3 rounded-xl active:scale-95 transition-transform disabled:opacity-50"
              >{guardandoCliente ? 'Guardando…' : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}

      {clienteAbierto && (
        <TarjetaFidelidad
          cliente={clienteAbierto}
          config={config}
          onCerrar={() => setClienteAbierto(null)}
          darSello={darSello}
          canjear={canjear}
        />
      )}

      <BottomNav activa={pestana} onChange={setPestana} />
    </div>
  );
}

const ES_SELLOS = [4, 6, 8, 10, 12, 15, 20];
const OPCIONES_INTERMEDIO = (meta: number) =>
  [2, 3, 5, 7, Math.floor(meta / 2), meta - 1]
    .filter((n, i, arr) => n >= 1 && n < meta && arr.indexOf(n) === i)
    .sort((a, b) => a - b);

function TarjetaPersonalizacion({
  config, setConfig,
}: { config: Configuracion; setConfig: (c: Configuracion) => void }) {
  const [metaPersonalizada, setMetaPersonalizada] = useState('');
  const opciones = [
    { id: 'poste', etiqueta: 'Poste' },
    { id: 'tijeras', etiqueta: 'Tijeras' },
    { id: 'maquina', etiqueta: 'Máquina' },
    { id: 'estrella', etiqueta: 'Estrella' },
  ] as const;
  const colores = ['#f97316', '#0ea5e9', '#22c55e', '#eab308', '#ef4444', '#171717'];

  const cambiar = async (parcial: Partial<Configuracion>) => {
    setConfig({ ...config, ...parcial });
    await guardarConfiguracion(parcial);
  };

  return (
    <section className="space-y-4">
      <TarjetaSellos
        nombreNegocio={config.nombreNegocio}
        recompensa={config.recompensa}
        premioIntermedio={config.premioIntermedio}
        selloPremioIntermedio={config.selloPremioIntermedio}
        metaSellos={config.metaSellos}
        iconoSello={config.iconoSello}
        colorSello={config.colorSello}
        sellos={3}
      />

      <div className="bg-white border border-neutral-200 rounded-2xl p-4">
        <p className="text-xs font-bold text-neutral-500 mb-2">ÍCONO DEL SELLO</p>
        <div className="grid grid-cols-4 gap-2">
          {opciones.map((o) => (
            <button
              key={o.id}
              onClick={() => cambiar({ iconoSello: o.id })}
              className={`py-2.5 rounded-xl text-xs font-semibold border-2 transition-colors ${
                config.iconoSello === o.id ? 'border-orange-500 bg-orange-50 text-orange-600' : 'border-neutral-200 text-neutral-500'
              }`}
            >{o.etiqueta}</button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4">
        <p className="text-xs font-bold text-neutral-500 mb-2">COLOR DEL SELLO</p>
        <div className="flex gap-3 flex-wrap">
          {colores.map((c) => (
            <button
              key={c}
              onClick={() => cambiar({ colorSello: c })}
              aria-label={`Color ${c}`}
              className={`w-9 h-9 rounded-full shrink-0 transition-transform active:scale-90 ${
                config.colorSello === c ? 'ring-2 ring-offset-2 ring-neutral-900' : ''
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4">
        <p className="text-xs font-bold text-neutral-500 mb-2">SELLOS NECESARIOS</p>
        <div className="grid grid-cols-4 gap-2">
          {[4, 6, 8, 10, 12, 15, 20].map((n) => (
            <button
              key={n}
              onClick={() => cambiar({ metaSellos: n })}
              className={`py-2.5 rounded-xl text-sm font-bold border-2 transition-colors ${
                config.metaSellos === n ? 'border-orange-500 bg-orange-50 text-orange-600' : 'border-neutral-200 text-neutral-500'
              }`}
            >{n}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-2">
          <input
            value={metaPersonalizada}
            onChange={(e) => setMetaPersonalizada(e.target.value.replace(/\D/g, '').slice(0, 2))}
            placeholder="Otro"
            inputMode="numeric"
            className="w-20 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400"
          />
          <button
            onClick={() => {
              const n = parseInt(metaPersonalizada, 10);
              if (n >= 2 && n <= 50) cambiar({ metaSellos: n });
            }}
            disabled={!metaPersonalizada || parseInt(metaPersonalizada, 10) < 2 || parseInt(metaPersonalizada, 10) > 50}
            className="flex-1 bg-neutral-900 text-white text-sm font-semibold py-2.5 rounded-xl disabled:opacity-40 active:scale-[0.98] transition-transform"
          >Usar valor personalizado</button>
        </div>
        {!ES_SELLOS.includes(config.metaSellos) && (
          <p className="text-[10px] text-orange-500 font-semibold mt-1.5">Actual: {config.metaSellos} sellos (personalizado)</p>
        )}
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3">
        <div>
          <p className="text-xs font-bold text-neutral-500 mb-1.5">PREMIO INTERMEDIO (opcional)</p>
          <input
            value={config.premioIntermedio}
            onChange={(e) => cambiar({ premioIntermedio: e.target.value })}
            placeholder="Ej: Descuento"
            className="w-full min-w-0 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400"
          />
        </div>
        <div>
          <p className="text-xs font-bold text-neutral-500 mb-1.5">EN QUÉ SELLO SE GANA</p>
          <div className="grid grid-cols-4 gap-2 flex-wrap">
            {OPCIONES_INTERMEDIO(config.metaSellos).map((n) => (
              <button
                key={n}
                onClick={() => cambiar({ selloPremioIntermedio: n })}
                className={`py-2.5 rounded-xl text-sm font-bold border-2 transition-colors ${
                  config.selloPremioIntermedio === n ? 'border-orange-500 bg-orange-50 text-orange-600' : 'border-neutral-200 text-neutral-500'
                }`}
              >{n}</button>
            ))}
          </div>
          <p className="text-[10px] text-neutral-400 mt-1.5">El premio final siempre es en el sello {config.metaSellos}.</p>
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-3">
        <div>
          <p className="text-xs font-bold text-neutral-500 mb-1.5">NOMBRE DEL NEGOCIO</p>
          <input
            value={config.nombreNegocio}
            onChange={(e) => cambiar({ nombreNegocio: e.target.value })}
            className="w-full min-w-0 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400"
          />
        </div>
        <div>
          <p className="text-xs font-bold text-neutral-500 mb-1.5">TEXTO DE LA RECOMPENSA</p>
          <input
            value={config.recompensa}
            onChange={(e) => cambiar({ recompensa: e.target.value })}
            className="w-full min-w-0 border border-neutral-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-orange-400"
          />
        </div>
      </div>
    </section>
  );
}

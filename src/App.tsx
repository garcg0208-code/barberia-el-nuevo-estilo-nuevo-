import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import PanelBarbero from './components/PanelBarbero';
import VistaPublica from './components/VistaPublica';
import VistaTarjetaCliente from './components/VistaTarjetaCliente';
import VistaFila from './components/VistaFila';
import PinPanel from './components/PinPanel';
import AvisoConexion from './components/AvisoConexion';
import type { Configuracion } from './firebase';
import { cargarConfiguracion, configuracionPorDefecto, iniciarSesionAnonima } from './firebase';

export default function App() {
  const [listo, setListo] = useState(false);
  const [config, setConfig] = useState<Configuracion>(configuracionPorDefecto);
  const [pinOk, setPinOk] = useState(() => sessionStorage.getItem('pinOk') === '1');

  useEffect(() => {
    iniciarSesionAnonima().finally(() => setListo(true));
    cargarConfiguracion().then(setConfig).catch(() => {});
  }, []);

  const ruta = window.location.pathname;
  const idTarjeta = ruta.startsWith('/tarjeta/') ? ruta.slice('/tarjeta/'.length) : null;
  const esRutaReservar = ruta === '/reservar';
  const esRutaFila = ruta === '/fila' || ruta === '/fila/';
  const [vista, setVista] = useState<'panel' | 'reservar'>(esRutaReservar ? 'reservar' : 'panel');

  const desbloquear = () => {
    sessionStorage.setItem('pinOk', '1');
    setPinOk(true);
  };

  if (!listo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-orange-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      <AvisoConexion />
      {config.showTamborutasLink && vista === 'panel' && pinOk && !esRutaFila && (
        <a
          href="https://tamborutas.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="fixed top-2 right-2 z-50 flex items-center gap-1 text-[9px] font-bold tracking-wide text-neutral-400 hover:text-orange-500 bg-white/90 backdrop-blur border border-neutral-200 rounded-full px-2 py-1 max-w-[45vw] truncate transition-colors"
        >
          TAMBORUTAS <ExternalLink size={9} />
        </a>
      )}

      {idTarjeta ? (
        <VistaTarjetaCliente id={idTarjeta} />
      ) : esRutaFila ? (
        <VistaFila config={config} />
      ) : vista === 'reservar' ? (
        <VistaPublica config={config} volverAlPanel={() => setVista('panel')} />
      ) : pinOk ? (
        <PanelBarbero config={config} setConfig={setConfig} irAReservar={() => setVista('reservar')} />
      ) : (
        <PinPanel pinCorrecto={config.pinBarbero} onAcceso={desbloquear} />
      )}
    </div>
  );
}

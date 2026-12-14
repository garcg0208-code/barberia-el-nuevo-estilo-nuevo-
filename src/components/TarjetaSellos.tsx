import { Stamp, Scissors, Zap, Star, Trophy, Gift } from 'lucide-react';

const iconos = {
  poste: Stamp,
  tijeras: Scissors,
  maquina: Zap,
  estrella: Star,
};

type Props = {
  nombreNegocio: string;
  recompensa: string;
  premioIntermedio: string;
  selloPremioIntermedio: number;
  metaSellos: number;
  iconoSello: 'poste' | 'tijeras' | 'maquina' | 'estrella';
  colorSello: string;
  sellos: number;
  premios?: number;
  adentro?: React.RefObject<HTMLDivElement>;
};

export default function TarjetaSellos({
  nombreNegocio, recompensa, premioIntermedio, selloPremioIntermedio,
  metaSellos, iconoSello, colorSello, sellos, premios, adentro,
}: Props) {
  const Icono = iconos[iconoSello] ?? Stamp;
  const logrados = Math.min(sellos, metaSellos);
  const hayIntermedio = premioIntermedio.trim() !== '' && selloPremioIntermedio < metaSellos;
  const desbloqueoIntermedio = hayIntermedio && sellos >= selloPremioIntermedio;

  return (
    <div ref={adentro} className="rounded-2xl overflow-hidden shadow-lg bg-white border border-neutral-200/70">
      <div
        className="h-32 relative"
        style={{ backgroundImage: 'url(https://images.pexels.com/photos/7518739/pexels-photo-7518739.jpeg?auto=compress&cs=tinysrgb&h=650&w=940)', backgroundSize: 'cover', backgroundPosition: 'center' }}
      >
        <div className="absolute inset-0 bg-black/40" />
        <p className="absolute bottom-2 left-4 text-white font-extrabold text-lg drop-shadow">{nombreNegocio}</p>
      </div>

      <div className="p-4 bg-[#faf5f0]">
        <p className="text-[10px] tracking-widest text-orange-500 font-bold text-center">EN CAMINO A</p>
        <p className="text-neutral-900 font-extrabold text-lg leading-tight text-center mb-3">{recompensa}</p>

        <div className="grid grid-cols-5 gap-2 mb-2">
          {Array.from({ length: metaSellos }).map((_, i) => {
            const logrado = i < logrados;
            const esPremio = (hayIntermedio && i + 1 === selloPremioIntermedio) || i + 1 === metaSellos;
            return (
              <div key={i} className="flex flex-col items-center gap-0.5">
                <div
                  className={`w-full aspect-square rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                    logrado ? 'border-transparent shadow-md' : 'border-dashed border-neutral-300 bg-white'
                  }`}
                  style={logrado ? { backgroundColor: colorSello } : undefined}
                >
                  {logrado ? (
                    <Icono size={16} className="text-white" strokeWidth={2.4} />
                  ) : esPremio ? (
                    <Gift size={13} className="text-neutral-300" />
                  ) : null}
                </div>
                {esPremio && (
                  <span className="text-[8px] font-bold text-orange-500 leading-none text-center">
                    {i + 1 === metaSellos ? 'Final' : i + 1}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-center text-neutral-700 text-sm font-semibold mb-2">
          {sellos} de {metaSellos} sellos
        </p>

        {premios !== undefined && (
          <p className="text-center text-[11px] text-neutral-500 mb-2 flex items-center justify-center gap-1">
            <Trophy size={12} className="text-orange-500" /> {premios} premios canjeados
          </p>
        )}

        <div className="rounded-xl bg-white border border-neutral-200 p-2.5 space-y-1.5">
          {hayIntermedio && (
            <div className="flex items-center gap-2">
              {desbloqueoIntermedio
                ? <Gift size={15} className="text-green-500 shrink-0" />
                : <Gift size={15} className="text-neutral-300 shrink-0" />}
              <p className="text-[11px] leading-tight">
                <span className={`font-bold ${desbloqueoIntermedio ? 'text-green-600' : 'text-neutral-400'}`}>
                  Sello {selloPremioIntermedio}:
                </span>{' '}
                <span className={desbloqueoIntermedio ? 'text-green-600' : 'text-neutral-500'}>
                  {premioIntermedio} {desbloqueoIntermedio ? '· desbloqueado' : '· bloqueado'}
                </span>
              </p>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Trophy size={15} className={sellos >= metaSellos ? 'text-orange-500 shrink-0' : 'text-neutral-300 shrink-0'} />
            <p className="text-[11px] leading-tight">
              <span className={`font-bold ${sellos >= metaSellos ? 'text-orange-500' : 'text-neutral-400'}`}>
                Sello {metaSellos}:
              </span>{' '}
              <span className={sellos >= metaSellos ? 'text-orange-500 font-semibold' : 'text-neutral-500'}>
                {recompensa} {sellos >= metaSellos ? '· desbloqueado' : '· bloqueado'}
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  initializeFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  query,
  where,
  getDocs,
  getDocsFromCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyDho0sKQgH_pBKdf5RXGXz0oeZeioQp048",
  authDomain: "jersonbarberia.firebaseapp.com",
  projectId: "jersonbarberia",
  storageBucket: "jersonbarberia.firebasestorage.app",
  messagingSenderId: "399732858933",
  appId: "1:399732858933:web:226e5a40bbc6bdbd31117c",
  measurementId: "G-3MZ0FZTTEN",
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
// Caché local persistente (IndexedDB): los datos y los cambios quedan guardados en el
// dispositivo aunque se vaya el internet o la luz, y Firestore los sincroniza solo al volver.
// El gestor de varias pestañas evita que una segunda pestaña abierta pierda la caché.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

// Firestore aplica cada escritura en el dispositivo al instante, pero su promesa solo se
// cumple cuando el servidor confirma, y sin internet eso no pasa hasta que vuelve la red.
// No esperamos al servidor para que la app siga respondiendo; la sincronización es automática.
function sinEsperarServidor(escritura: Promise<unknown>, que: string): Promise<void> {
  escritura.catch((e) => console.error(`No se pudo sincronizar: ${que}`, e));
  return Promise.resolve();
}

// Autenticación anónima automática para que Firestore funcione sin login
export async function iniciarSesionAnonima(): Promise<User | null> {
  return new Promise((resolve) => {
    const sinConfirmar = onAuthStateChanged(auth, async (user) => {
      if (user) {
        sinConfirmar();
        resolve(user);
        return;
      }
      try {
        const cred = await signInAnonymously(auth);
        sinConfirmar();
        resolve(cred.user);
      } catch (e) {
        console.error('signInAnonymously falló', e);
        sinConfirmar();
        resolve(null);
      }
    });
  });
}

export type Cliente = {
  id: string;
  nombre: string;
  apellido: string;
  telefono: string;
  direccion: string;
  sellos: number;
  premios: number;
  creadoEn?: number;
};

export type Reserva = {
  id: string;
  nombre: string;
  servicio: string;
  fecha: string; // yyyy-mm-dd
  hora: string; // HH:mm
  creadoEn?: number;
};

export type Configuracion = {
  nombreNegocio: string;
  recompensa: string;
  premioIntermedio: string;
  selloPremioIntermedio: number;
  iconoSello: 'poste' | 'tijeras' | 'maquina' | 'estrella';
  colorSello: string;
  metaSellos: number; // 4 | 6 | 8 | 10
  pinBarbero: string;
  whatsapp: string;
  showTamborutasLink: boolean;
};

export const configuracionPorDefecto: Configuracion = {
  nombreNegocio: 'El Nuevo Estilo',
  recompensa: 'Corte gratis',
  premioIntermedio: 'Descuento',
  selloPremioIntermedio: 5,
  iconoSello: 'poste',
  colorSello: '#f97316',
  metaSellos: 10,
  pinBarbero: '1234',
  whatsapp: '',
  showTamborutasLink: false,
};

// Colecciones sincronizadas con Firestore
export const colClientes = collection(db, 'clientes');
export const colReservas = collection(db, 'reservas');
export const colConfiguracion = collection(db, 'configuracion');
export const colTurnos = collection(db, 'turnos');

export const docConfig = () => doc(db, 'configuracion', 'principal');

export async function cargarConfiguracion(): Promise<Configuracion> {
  const snap = await getDoc(docConfig());
  if (snap.exists()) {
    return { ...configuracionPorDefecto, ...(snap.data() as Partial<Configuracion>) };
  }
  await sinEsperarServidor(setDoc(docConfig(), configuracionPorDefecto), 'configuración inicial');
  return configuracionPorDefecto;
}

export async function guardarConfiguracion(parcial: Partial<Configuracion>) {
  await sinEsperarServidor(
    updateDoc(docConfig(), parcial).catch(() =>
      setDoc(docConfig(), { ...configuracionPorDefecto, ...parcial })),
    'configuración',
  );
}

export const nuevoIdCliente = () => doc(colClientes).id;

// Con un id fijo, reintentar después de un fallo reescribe el mismo cliente en vez de duplicarlo.
export async function crearCliente(data: Omit<Cliente, 'id' | 'sellos' | 'premios'>, id: string = nuevoIdCliente()) {
  const ref = doc(colClientes, id);
  await sinEsperarServidor(setDoc(ref, { ...data, sellos: 0, premios: 0, creadoEn: Date.now() }), 'nuevo cliente');
  return ref;
}

export type Turno = {
  id: string;
  codigo: string; // T-01, T-02…
  nombre: string;
  estado: 'espera' | 'atendiendo' | 'atendido' | 'saltado';
  fecha: string; // yyyy-mm-dd
  creadoEn: number;
};

const pad = (n: number) => String(n).padStart(2, '0');

// Fecha de HOY en hora local (yyyy-mm-dd). toISOString() usa UTC y en Perú
// cambia al día siguiente desde las 7 p. m.
export const fechaLocalISO = (d: Date = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export async function crearTurno(nombre: string, fecha: string): Promise<void> {
  const q = query(colTurnos, where('fecha', '==', fecha));
  // Sin internet se cuenta con los turnos guardados en el dispositivo.
  const snap = navigator.onLine
    ? await getDocs(q).catch(() => getDocsFromCache(q))
    : await getDocsFromCache(q);
  const numero = snap.size + 1;
  await sinEsperarServidor(addDoc(colTurnos, {
    codigo: `T-${pad(numero)}`,
    nombre: nombre.trim() || 'Cliente',
    estado: 'espera',
    fecha,
    creadoEn: Date.now(),
  }), 'nuevo turno');
}

export async function actualizarTurno(id: string, cambios: Partial<Omit<Turno, 'id'>>) {
  return sinEsperarServidor(updateDoc(doc(db, 'turnos', id), cambios), 'turno');
}

export async function borrarTurno(id: string) {
  return sinEsperarServidor(deleteDoc(doc(db, 'turnos', id)), 'borrar turno');
}

export async function actualizarCliente(id: string, cambios: Partial<Omit<Cliente, 'id'>>) {
  return sinEsperarServidor(updateDoc(doc(db, 'clientes', id), cambios), 'sello/cliente');
}

export async function borrarCliente(id: string) {
  return sinEsperarServidor(deleteDoc(doc(db, 'clientes', id)), 'borrar cliente');
}

export async function crearReserva(data: Omit<Reserva, 'id'>) {
  return addDoc(colReservas, data);
}

export async function borrarReserva(id: string) {
  return deleteDoc(doc(db, 'reservas', id));
}

export async function horasOcupadas(fecha: string): Promise<string[]> {
  const q = query(colReservas, where('fecha', '==', fecha));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data().hora as string);
}

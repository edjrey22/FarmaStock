// Modelo de producto compartido por el listado, el formulario y el servicio
export interface Producto {
  id: string;
  sku: string;
  nombre: string;
  categoria: string;
  costoCompra: number;
  precioVenta: number;
  /** Calculado a partir de entradas y salidas (Kardex): nunca se edita directamente */
  stockActual: number;
  stockMinimo: number;
  esPerecedero: boolean;
  fechaVencimiento: string | null;
  activo: boolean;
}

/** Datos que el formulario envía al crear o editar (sin id ni stockActual) */
export type ProductoInput = Omit<Producto, 'id' | 'stockActual' | 'activo'>;

export const CATEGORIAS = [
  'Analgésicos',
  'Antibióticos',
  'Antialérgicos',
  'Vitaminas',
  'Cuidado personal',
  'Material médico',
] as const;

/** Regla de negocio: alerta de punto de reorden */
export const esStockCritico = (p: Pick<Producto, 'stockActual' | 'stockMinimo'>): boolean =>
  p.stockActual <= p.stockMinimo;

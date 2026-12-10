// src/app/productos/productos.service.ts — Acceso a la API REST de productos
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { Producto, ProductoInput, esStockCritico } from '../shared/producto.model';
import { validarProducto } from '../shared/producto.schema';

export const API_URL = 'http://localhost:3000/productos';

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);

  /** Búsqueda dinámica: una sola petición GET con los filtros como query params */
  buscarProductos(termino: string, categoria: string, soloCriticos: boolean): Observable<Producto[]> {
    let params = new HttpParams().set('activo', 'true').set('_sort', 'nombre');
    if (termino.trim()) params = params.set('q', termino.trim());
    if (categoria) params = params.set('categoria', categoria);
    if (soloCriticos) params = params.set('soloCriticos', 'true');

    return this.http.get<Producto[]>(API_URL, { params }).pipe(
      // json-server no compara dos campos entre sí: el filtro de stock crítico se aplica aquí
      map((lista) => (soloCriticos ? lista.filter(esStockCritico) : lista)),
      catchError((error) => this.manejarError('buscar los productos', error)),
    );
  }

  /** Validación asíncrona: true si el SKU ya existe, false si está disponible */
  verificarSku(sku: string): Observable<boolean> {
    const params = new HttpParams().set('sku', sku);
    return this.http.get<Producto[]>(API_URL, { params }).pipe(map((lista) => lista.length > 0));
  }

  crearProducto(data: ProductoInput): Observable<Producto> {
    const error = validarProducto(data); // misma regla compartida con Zod
    if (error) return throwError(() => new Error(error));

    // Regla de negocio: el stock inicia en 0 y solo cambia con movimientos de Kardex
    const nuevo = { ...data, stockActual: 0, activo: true };
    return this.http.post<Producto>(API_URL, nuevo).pipe(
      catchError((err) => this.manejarError('guardar el producto', err)),
    );
  }

  /** El SKU y el stock actual no se modifican al editar */
  actualizarProducto(id: string, data: ProductoInput): Observable<Producto> {
    const error = validarProducto(data);
    if (error) return throwError(() => new Error(error));

    const { sku: _sku, ...cambios } = data;
    return this.http.patch<Producto>(`${API_URL}/${id}`, cambios).pipe(
      catchError((err) => this.manejarError('actualizar el producto', err)),
    );
  }

  /** Borrado lógico (soft delete): el producto se marca como inactivo */
  desactivarProducto(id: string): Observable<Producto> {
    return this.http.patch<Producto>(`${API_URL}/${id}`, { activo: false }).pipe(
      catchError((err) => this.manejarError('desactivar el producto', err)),
    );
  }

  /** Convierte cualquier error HTTP en un mensaje controlado para la interfaz */
  private manejarError(accion: string, error: HttpErrorResponse): Observable<never> {
    let detalle: string;
    if (error.status === 0) detalle = 'no hay conexión con el servidor';
    else if (error.status === 404) detalle = 'recurso no encontrado (404)';
    else if (error.status >= 500) detalle = `error interno del servidor (${error.status})`;
    else detalle = `error ${error.status}`;
    return throwError(() => new Error(`No se pudo ${accion}: ${detalle}`));
  }
}

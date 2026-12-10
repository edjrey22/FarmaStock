// src/app/productos/validadores.ts — Validadores personalizados del formulario de producto
import { AbstractControl, AsyncValidatorFn, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Observable, catchError, debounceTime, map, of, switchMap, take } from 'rxjs';
import { ProductosService } from './productos.service';

/** Validación cruzada (FormGroup): el precio de venta debe ser mayor al costo de compra */
export const precioMayorQueCosto: ValidatorFn = (grupo: AbstractControl): ValidationErrors | null => {
  const costo = grupo.get('costoCompra')?.value;
  const precio = grupo.get('precioVenta')?.value;
  if (costo == null || precio == null || costo === '' || precio === '') return null;
  return Number(precio) <= Number(costo) ? { precioMenorOIgualAlCosto: true } : null;
};

/** Validación asíncrona: consulta a la API si el SKU ya existe mientras se escribe */
export function skuUnicoValidator(service: ProductosService): AsyncValidatorFn {
  return (control: AbstractControl): Observable<ValidationErrors | null> =>
    of(control.value as string).pipe(
      debounceTime(400), // espera a que el usuario deje de escribir
      switchMap((sku) => service.verificarSku(sku)), // Angular cancela la consulta anterior en vuelo
      map((existe) => (existe ? { skuDuplicado: true } : null)),
      catchError(() => of(null)), // si la API falla, no bloquea el formulario
      take(1),
    );
}

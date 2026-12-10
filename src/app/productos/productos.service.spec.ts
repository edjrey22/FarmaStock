// src/app/productos/productos.service.spec.ts — Pruebas unitarias del servicio HTTP con Jasmine
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_URL, ProductosService } from './productos.service';
import { Producto, ProductoInput } from '../shared/producto.model';

const paracetamol: Producto = {
  id: '101', sku: 'MED-4821', nombre: 'Paracetamol 500mg Caja x 20', categoria: 'Analgésicos',
  costoCompra: 4.5, precioVenta: 8, stockActual: 12, stockMinimo: 20,
  esPerecedero: true, fechaVencimiento: '2027-08-15', activo: true,
};
const ibuprofeno: Producto = {
  ...paracetamol, id: '102', sku: 'MED-1035', nombre: 'Ibuprofeno 400mg', stockActual: 85, stockMinimo: 25,
};
const nuevoProducto: ProductoInput = {
  sku: 'VIT-7100', nombre: 'Vitamina D3 1000UI', categoria: 'Vitaminas',
  costoCompra: 15, precioVenta: 26, stockMinimo: 10, esPerecedero: true, fechaVencimiento: '2028-06-30',
};

describe('ProductosService', () => {
  let service: ProductosService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductosService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify()); // no deben quedar peticiones sin atender

  describe('buscarProductos', () => {
    it('hace una única petición GET con los query params filtrados', () => {
      let resultado: Producto[] = [];
      service.buscarProductos('  para ', 'Analgésicos', false).subscribe((r) => (resultado = r));

      const req = httpMock.expectOne((r) => r.url === API_URL);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('q')).toBe('para'); // texto sin espacios
      expect(req.request.params.get('categoria')).toBe('Analgésicos');
      expect(req.request.params.get('activo')).toBe('true');
      expect(req.request.params.has('soloCriticos')).toBeFalse();
      req.flush([paracetamol]);

      expect(resultado).toEqual([paracetamol]);
    });

    it('no envía q ni categoria vacíos y filtra solo el stock crítico', () => {
      let resultado: Producto[] = [];
      service.buscarProductos('', '', true).subscribe((r) => (resultado = r));

      const req = httpMock.expectOne((r) => r.url === API_URL);
      expect(req.request.params.has('q')).toBeFalse();
      expect(req.request.params.has('categoria')).toBeFalse();
      expect(req.request.params.get('soloCriticos')).toBe('true');
      req.flush([paracetamol, ibuprofeno]);

      expect(resultado).toEqual([paracetamol]); // 12 <= 20 es crítico; 85 > 25 no
    });
  });

  describe('verificarSku', () => {
    it("devuelve true cuando 'MED-4821' ya existe", () => {
      let existe: boolean | undefined;
      service.verificarSku('MED-4821').subscribe((r) => (existe = r));

      const req = httpMock.expectOne(`${API_URL}?sku=MED-4821`);
      expect(req.request.method).toBe('GET');
      req.flush([paracetamol]);

      expect(existe).toBeTrue();
    });

    it('devuelve false cuando el SKU está disponible', () => {
      let existe: boolean | undefined;
      service.verificarSku('MED-9999').subscribe((r) => (existe = r));

      httpMock.expectOne(`${API_URL}?sku=MED-9999`).flush([]);

      expect(existe).toBeFalse();
    });
  });

  describe('manejo de errores HTTP', () => {
    it('captura un 500 al crear y emite un mensaje de error controlado', () => {
      let mensaje = '';
      service.crearProducto(nuevoProducto).subscribe({
        next: () => fail('no debía emitir un producto'),
        error: (e: Error) => (mensaje = e.message),
      });

      const req = httpMock.expectOne(API_URL);
      expect(req.request.method).toBe('POST');
      expect(req.request.body.stockActual).toBe(0); // el stock no se ingresa a mano
      req.flush('Error', { status: 500, statusText: 'Internal Server Error' });

      expect(mensaje).toBe('No se pudo guardar el producto: error interno del servidor (500)');
    });

    it('captura un 404 al actualizar y emite un mensaje de error controlado', () => {
      let mensaje = '';
      service.actualizarProducto('999', nuevoProducto).subscribe({ error: (e: Error) => (mensaje = e.message) });

      const req = httpMock.expectOne(`${API_URL}/999`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body.sku).toBeUndefined(); // el SKU no se edita
      req.flush('Not Found', { status: 404, statusText: 'Not Found' });

      expect(mensaje).toBe('No se pudo actualizar el producto: recurso no encontrado (404)');
    });

    it('no llama a la API si los datos no cumplen el esquema compartido (precio <= costo)', () => {
      let mensaje = '';
      service.crearProducto({ ...nuevoProducto, precioVenta: 10 }).subscribe({ error: (e: Error) => (mensaje = e.message) });

      httpMock.expectNone(API_URL);
      expect(mensaje).toBe('El precio de venta debe ser mayor al costo de compra');
    });
  });
});

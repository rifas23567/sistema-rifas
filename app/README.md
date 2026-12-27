# Sistema de rifas — primera base del proyecto

Esta carpeta contiene una primera estructura de aplicación web para continuar el desarrollo.

## Incluye
- Seis horarios diarios para Nicaragua y Costa Rica, más Nicaragua a las 6:00 p. m. los sábados y domingos.
- Tablero de números 00–99.
- Registros repetidos del mismo número permitidos.
- Límite inicial configurable de C$150 por número y por sorteo.
- Vista de administración con registros y publicación de número ganador.
- Historial de resultados.
- Diseño adaptable a celular y computadora.
- Zona horaria Nicaragua/Costa Rica (UTC−6).

## Importante: estado de esta entrega
Este proyecto es una **base inicial de desarrollo**, no un servicio publicado ni listo para recibir registros reales. La conexión a Supabase, autenticación segura de administrador/vendedores, permisos por rol, generación de comprobantes PDF/QR, edición de límites desde la interfaz, y validación transaccional de ventas/cierre automático deben completarse y probarse antes de producción.

La pantalla de administración incluida es una maqueta funcional conectada a consultas de base de datos, pero todavía no protege el acceso. No publiques esta versión tal cual ni la uses para manejar ventas reales.

## Requisitos
- Node.js 20+
- Proyecto Supabase

## Preparación
1. Crear un proyecto en Supabase.
2. Abrir SQL Editor y ejecutar `supabase/schema.sql`.
3. Copiar `.env.example` a `.env.local` y agregar URL y clave pública de Supabase.
4. Instalar dependencias: `npm install`
5. Ejecutar: `npm run dev`

## Próximos pasos obligatorios antes de publicar
1. Implementar Supabase Auth con administrador principal y vendedores.
2. Activar Row Level Security y políticas por rol.
3. Crear función SQL transaccional que valide el cierre cinco minutos antes y que la suma por número/sorteo no exceda el límite.
4. Crear panel para administrar vendedores y límites de cada número/sorteo.
5. Crear comprobante único PDF con QR de verificación.
6. Añadir publicación segura de resultados y auditoría de cambios.
7. Configurar backups y desplegar en hosting.

Todos los importes de ejemplo están en córdobas (C$) y los horarios se manejan en UTC−6.

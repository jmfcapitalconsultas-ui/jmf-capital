JMF CAPITAL — PAQUETE INICIAL FUNCIONAL
======================================

IMPORTANTE
Este paquete es una primera versión funcional de la interfaz y operaciones CRUD básicas conectadas a Supabase. No es un sistema auditado ni incluye todavía cálculo automático de cronogramas, conciliación BIM, reparto de juntas, exportación contable o migración de saldos históricos. No registres dinero real hasta probarlo con datos ficticios y revisar permisos.

REQUISITOS
- Windows 10/11
- Node.js LTS instalado
- Cuenta/proyecto Supabase

INSTALACIÓN EN VISUAL STUDIO CODE
1. Extrae la carpeta JMF_CAPITAL_COMPLETO.
2. Abre esa carpeta en VS Code.
3. Abre Terminal > New Terminal.
4. Ejecuta: npm install
   Si PowerShell bloquea npm, ejecuta: npm.cmd install
5. En la raíz crea un archivo llamado .env (copia .env.example).
6. En Supabase > Project Settings > API, copia Project URL y la clave publishable/anon al archivo .env:
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
7. En Supabase > SQL Editor, abre y ejecuta supabase/001_schema.sql una sola vez.
8. Crea usuarios en Supabase > Authentication > Users (Add user).
9. En SQL Editor crea una organización y asigna perfiles. Primero copia los UUID de usuarios desde Authentication > Users y ejecuta, reemplazando los valores:
   insert into public.organizations(name) values ('JMF CAPITAL') returning id;
   insert into public.profiles(id,organization_id,full_name,role)
   values ('UUID_ALEMBER','UUID_ORGANIZACION','Alember Manuel Fiestas Eche','admin');
   insert into public.profiles(id,organization_id,full_name,role)
   values ('UUID_JOSUE','UUID_ORGANIZACION','Josue Moises Fiestas Eche','owner');
   Ejecuta el insert de perfiles por separado si necesitas obtener el UUID de organización.
10. Ejecuta: npm run dev (o npm.cmd run dev) y abre la dirección local que aparece.

PERMISOS
- admin: puede crear, modificar y eliminar.
- owner: solo lectura en tablas de negocio.
- Nunca pongas la clave service_role en .env del navegador ni la compartas.

NOTAS DE DATOS
- DNI es opcional.
- Los importes son soles (PEN).
- BIM se registra como cuenta; no hay conexión automática con BIM.
- No inventes saldos ni fechas faltantes. Los registros históricos deben revisarse antes de importarse.

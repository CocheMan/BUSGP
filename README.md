# BUSGP — Rutas de Camiones (Torreón, Gómez Palacio y Lerdo)

Aplicación web interactiva con mapa en tiempo real para consultar rutas de camiones urbanos en La Comarca Lagunera.

## Cómo iniciar hoy mismo

1. Haz doble clic en `start.bat` **o** ejecuta en PowerShell:
   ```powershell
   & "C:\laragon\bin\nodejs\node-v22\node.exe" --no-warnings server.js
   ```
2. Abre en tu navegador: `http://localhost:3000`

## Credenciales iniciales de Administrador

- **Usuario:** `admin` (o correo `admin@busgp.local`)
- **Contraseña:** `BusGP2026!`

> **Importante:** Una vez dentro del modo Administrador, haz clic en **Clave** en la barra superior para cambiar tu contraseña por una personal.

## Nota sobre GPS / Ubicación en tiempo real

- El switch **Ubicación: Apagada / Encendida** solo solicita permisos GPS cuando el usuario lo enciende.
- Los navegadores permiten compartir GPS en `http://localhost:3000` o en dominios con **HTTPS** (por ejemplo si publicas con ngrok/Cloudflare Tunnel/servidor con SSL para abrirlo desde celulares).

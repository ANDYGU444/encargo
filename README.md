# Encargo

App instalable (PWA) para administrar territorios (mapa, entregas, direcciones, hermanos) y reuniones (programa de entre semana y fin de semana, publicadores, informes).
Este repositorio solo lleva la app y datos inventados. **Nunca subas aquí datos reales.**

## 1. Publicar la app
1. Crea un repositorio **público** (por ejemplo `encargo`) y sube el contenido de esta carpeta, con `index.html` en la raíz.
2. En **Settings > Pages**, elige la rama `main` y la carpeta `/ (root)`.
3. Abre la dirección que te da GitHub y toca **Ver con datos de prueba**.

## 2. Crear el repositorio de datos
1. Crea otro repositorio, **privado** (por ejemplo `encargo-datos`). Puede quedar vacío.
2. Entra a **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
3. Pon fecha de vencimiento, elige **Only select repositories** y marca solo `encargo-datos`.
4. En permisos, agrega **Contents: Read and write**. Ninguno más.
5. Copia la llave. No la mandes por chat ni la escribas en ningún archivo.

Haz **una llave por dispositivo**, todas desde la cuenta dueña del repositorio. Si alguien pierde el teléfono, borras solo la suya.

## 3. Conectar
- **Primera persona:** *Empezar de cero*, crea la contraseña y luego *Ajustes > GitHub > Conectar*.
- **Las demás:** *Entrar a unos datos que ya existen*, con el repositorio, su llave y la contraseña. Pásales la llave y la contraseña en persona.

## Actualizar a una versión nueva
Sube los archivos nuevos encima de los anteriores en el repositorio público y vuelve a abrir la app con internet. Los datos no se tocan.

## Reuniones
1. **Ajustes > Días de reunión:** pon los días y las horas. Si van a cambiar, usa **Programar cambio** con la fecha: las semanas anteriores conservan su día.
2. **Administración > Publicadores:** agrégalos (se puede pegar la lista) y marca en cada ficha lo que puede hacer.
3. **Entre semana > Pegar programa:** copia la semana desde jw.org y se llenan las partes, los minutos y las canciones. También se puede escribir o pegar cada tema en su renglón.
4. **Repartir lo que falta:** pone en cada espacio a quien lleva más tiempo sin hacerlo. No usa a quien está fuera, no repite a nadie en la misma reunión (salvo una oración si no hay más gente) y pone ayudantes del mismo sexo o de la familia. Siempre revisa el resultado.

5. **Departamentos** y **Audio y video:** tabla del mes, reparto parejo, descarga en imagen o PDF. En *Quién puede* se marca a cada hermano.
6. **Territorios > Programas:** programa mensual de predicación a partir de una plantilla semanal.

*Traer datos anteriores* pasa a Encargo lo guardado en las herramientas Departamentos y Programa de Territorios (del mismo navegador o pegando su respaldo).

El programa impreso, las imágenes, los PDF, los avisos y los textos copiados para WhatsApp ya no están cifrados.

## Mapas
Los mapas son en vivo: no se guarda una copia, siempre se ve lo último que publicó cada proveedor.

**Sin llave ni pago:** satélite con calles, satélite, calles, calles con color, relieve y blanco y negro. La personita abre la vista de calle de Google en otra pestaña.
Los de Esri (satélite, calles con color y relieve) son para uso sin fines de lucro.

**Google dentro de la app (opcional):**
1. Entra a https://console.cloud.google.com, crea un proyecto y activa la facturación (pide tarjeta).
2. Activa **Map Tiles API** y **Maps Embed API**.
3. Crea una clave de API. En restricciones de aplicación elige **Sitios web** y pon `https://TU-USUARIO.github.io/*`. En restricciones de API deja solo esas dos.
4. En **Cuotas** de Map Tiles API pon un tope diario de 3 000 teselas. Así no pasas de las 100 000 gratis al mes. Revisa el precio vigente en la página de Google.
5. En Encargo: **Ajustes > Google Maps > Poner llave**.

Las condiciones de Google no permiten calcar casas ni calles sobre su satélite. Para dibujar límites usa los otros mapas; los de Google déjalos para ver.

## Cómo se protegen los datos
- Se cifran en el dispositivo (AES-256-GCM; la contraseña pasa por PBKDF2-SHA256 con 600 000 vueltas). GitHub y el navegador solo guardan texto cifrado.
- La app se niega a usar un repositorio público y se bloquea sola si no se usa.
- **Si se olvida la contraseña, no hay forma de recuperar los datos.**
- Quien tenga la llave y la contraseña ve todo. No hay permisos por persona.
- GitHub conserva versiones anteriores, cifradas con la contraseña que había en ese momento. Si alguien deja de ayudar, borra su llave y cambia la contraseña; lo que ya vio o copió no se puede quitar.
- El proveedor del mapa (OpenStreetMap, Esri o Google) recibe la zona que se está mirando, pero no los territorios ni las direcciones guardadas.
- El buscador de lugares y "Sugerir la dirección" le mandan a OpenStreetMap lo que escribes o ese punto. Solo pasa cuando tú lo pides.
- La vista de calle le manda a Google el punto que escogiste.
- El código QR de la hoja y "Abrir en Google Maps" llevan solo la ubicación, sin nombres. La hoja impresa o el PDF ya no están cifrados: cuídalos.
- Si dos personas cambian lo mismo a la vez, queda el cambio más reciente. Lo demás se une.

## Para programar
Sin compilación ni dependencias: `python3 -m http.server` en esta carpeta y listo.
`programa.js` tiene las reglas de las reuniones, `reuniones.js` y `publicadores.js` sus pantallas. `cripto.js` cifra, `datos.js` tiene las reglas, `github.js` lee y guarda, `almacen.js` maneja el estado, `mapa.js` el mapa, `google.js` lo de Google, `lugares.js` el buscador, `imprimir.js` la hoja y `app.js` las pantallas.

Incluye Leaflet (BSD-2), qrcode-generator (MIT) y la letra Overpass (OFL). Mapas © OpenStreetMap.

Hecho por [RF](https://rfcreativestudio.com/)

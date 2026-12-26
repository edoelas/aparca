# Tareas pendientes

Ideas aparcadas, para retomarlas más adelante.

## Definir un estilo visual cohesionado

Hoy conviven dos tipos de sombra (canto macizo y difuminada), 10 tamaños de letra y 9 radios de esquina.
Propuesta, «maqueta de papel»: que la interfaz parezca hecha del mismo material que las ciudades.

- **Sombras**: solo difuminadas, en tres alturas (botón, tarjeta y ventana), hacia abajo a la derecha.
- **Esquinas**: 8 en campos, 12 en botones y 20 en tarjetas y ventanas.
- **Letra**: 12, 14, 18, 28 y 46 (solo el tiempo final).
- **Espacios**: 4, 8, 12, 16 y 24.
- **Colores**: verde para la acción principal, lo seleccionado y la plaza; rojo para borrar y choques; ámbar
  para avisos; naranja para conos. Un acento por ciudad en su título y su botón.
- **Botones**: principal, normal y solo icono, de 44 px o más. Cambiar «↻» y «✕» por iconos.

Pasos: valores comunes, después botones y ventanas, y al final el editor.

## Más ciudades, cada una con su novedad

| Ciudad | Novedad | Fondo | Dificultad |
| --- | --- | --- | --- |
| Granada | Calles estrechas y bolardos que no se tiran | Alhambra, casas blancas, cipreses | Baja |
| Sevilla | Carril bici o zona peatonal: pisarlo suma segundos | Plaza de España, Giralda | Baja |
| Zaragoza | Viento que desplaza los conos | El Pilar, el Ebro | Media |
| San Sebastián | Barreras que se abren y se cierran | La Concha, paseo marítimo | Media |
| Palma | Conducir una furgoneta o un coche con remolque | Catedral, puerto | Media o alta |
| Madrid | Tráfico: coches con ruta fija | Gran Vía, Retiro, Puerta de Alcalá | Alta |
| Bilbao | Lluvia: el coche desliza | Guggenheim, la ría | Alta |

Orden sugerido: Sevilla, San Sebastián y Madrid. Los obstáculos que se mueven obligan a ampliar
`npm run solve`, que solo entiende obstáculos quietos.

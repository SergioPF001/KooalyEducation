import { StyleSheet } from 'react-native';
import { FUENTE } from '@/tema/tema';

/** Medidas compartidas del índice de cursos de alumnos y profesores. */
export const estilosTemarioMovil = StyleSheet.create({
  cabeceraModulo: { minHeight: 58, paddingHorizontal: 11, paddingVertical: 10, gap: 16 },
  rotuloModulo: { fontFamily: FUENTE.seminegrita, fontSize: 10, lineHeight: 14, letterSpacing: 0.4 },
  titulo: { fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 20 },
  pieza: {
    borderRadius: 12,
    borderWidth: 1,
    boxShadow: 'none',
    paddingHorizontal: 0,
    paddingVertical: 0,
    gap: 0,
    overflow: 'hidden',
  },
  seccionPieza: { paddingHorizontal: 16, paddingVertical: 12 },
  estado: { height: 22, justifyContent: 'center', paddingHorizontal: 9, paddingVertical: 0 },
});

import { Redirect } from 'expo-router';

export default function Notas() {
  return <Redirect href={{ pathname: '/alumno', params: { seccion: 'notas' } }} />;
}

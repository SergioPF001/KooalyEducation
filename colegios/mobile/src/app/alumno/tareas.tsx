import { Redirect } from 'expo-router';

export default function Tareas() {
  return <Redirect href={{ pathname: '/alumno', params: { seccion: 'tareas' } }} />;
}

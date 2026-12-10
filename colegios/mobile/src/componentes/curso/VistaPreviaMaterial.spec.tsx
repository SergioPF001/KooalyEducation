import { render, screen, waitFor } from '@testing-library/react-native';
import { prepararArchivo } from '@/api/archivos';
import { ArchivoBloque } from './Contenido';
import { sePuedePrevisualizar } from './VistaPreviaMaterial';

jest.mock('@/api/config', () => ({
  API_URL: 'http://localhost:3000/api/v1',
  ORIGEN_API: 'http://localhost:3000',
}));
jest.mock('@/tema/preferencia', () => ({ usePreferenciaTema: () => 'claro' }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('@/api/archivos', () => ({
  prepararArchivo: jest.fn(),
  fuenteArchivo: (id: string) => ({ uri: `http://localhost:3000/api/v1/archivos/${id}` }),
  compartirArchivo: jest.fn(),
  visualizarEnAndroid: jest.fn(),
}));
jest.mock('react-native-webview', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { WebView: (props: object) => <View testID="webview" {...props} /> };
});
jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ downloadAsync: jest.fn() }) } }));

/* jest-expo corre como iOS. */
describe('qué se ve sin tocar «Abrir»', () => {
  it('PDF y Office en iPhone, hasta 15 MB', () => {
    expect(sePuedePrevisualizar('Guía.pdf', '2,4 MB')).toBe(true);
    expect(sePuedePrevisualizar('Práctica.DOCX', '850 KB')).toBe(true);
    expect(sePuedePrevisualizar('Notas.xlsx')).toBe(true);
    expect(sePuedePrevisualizar('Libro.pdf', '15,1 MB')).toBe(false);
    expect(sePuedePrevisualizar('Audio.mp3', '1,0 MB')).toBe(false);
    expect(sePuedePrevisualizar('Fuentes.zip')).toBe(false);
  });
});

describe('ArchivoBloque', () => {
  beforeEach(() => jest.mocked(prepararArchivo).mockReset());

  it('fuera del material de clase sigue siendo la ficha con «Abrir», sin descargar nada', async () => {
    await render(<ArchivoBloque archivoId="a1" nombre="Guía.pdf" peso="2,4 MB" />);
    expect(screen.getByRole('button', { name: 'Abrir Guía.pdf' })).toBeTruthy();
    expect(prepararArchivo).not.toHaveBeenCalled();
  });

  it('en el material de clase descarga el PDF y lo muestra en su recuadro', async () => {
    jest.mocked(prepararArchivo).mockResolvedValue('file:///cache/archivos/a1/Guía.pdf');
    await render(<ArchivoBloque archivoId="a1" nombre="Guía.pdf" peso="2,4 MB" vistaPrevia />);
    expect(prepararArchivo).toHaveBeenCalledWith('a1', 'Guía.pdf');
    expect(screen.getByRole('button', { name: 'Ver Guía.pdf en pantalla completa' })).toBeTruthy();
    expect(await screen.findByTestId('webview')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir Guía.pdf' })).toBeNull();
  });

  it('si no se puede descargar, vuelve la ficha con «Abrir»', async () => {
    jest.mocked(prepararArchivo).mockRejectedValue(new Error('sin conexión'));
    await render(<ArchivoBloque archivoId="a1" nombre="Guía.pdf" peso="2,4 MB" vistaPrevia />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir Guía.pdf' })).toBeTruthy());
  });

  it('un archivo sin vista previa queda como ficha aun en el material', async () => {
    await render(<ArchivoBloque archivoId="a2" nombre="Fuentes.zip" peso="3,0 MB" vistaPrevia />);
    expect(screen.getByRole('button', { name: 'Abrir Fuentes.zip' })).toBeTruthy();
    expect(prepararArchivo).not.toHaveBeenCalled();
  });
});

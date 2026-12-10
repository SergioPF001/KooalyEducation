/** Solo el codificador: no arrastrar los renderizadores Node/Canvas a React Native. */
declare module 'qrcode/lib/core/qrcode' {
  export { create } from 'qrcode';
}

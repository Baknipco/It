declare module 'qrcode' {
  interface QROptions {
    width?: number;
    margin?: number;
    color?: { dark?: string; light?: string };
  }
  function toDataURL(text: string, opts?: QROptions): Promise<string>;
  function toString(text: string, opts?: QROptions): Promise<string>;
  const QRCode: { toDataURL: typeof toDataURL; toString: typeof toString };
  export default QRCode;
  export { toDataURL, toString };
}

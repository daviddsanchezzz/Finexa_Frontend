// El aviso y la página de vuelta del banco abren la app en /?bancos=1.
// Se lee al cargar, antes de que React Navigation cambie la dirección.
let pending = false;
if (typeof window !== "undefined" && typeof window.location?.search === "string") {
  const query = new URLSearchParams(window.location.search);
  if (query.get("bancos") === "1") {
    pending = true;
    query.delete("bancos");
    const rest = query.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${rest ? `?${rest}` : ""}`);
  }
}
/** Verdadero una sola vez: quien lo lee es quien abre Bancos. */
export function takeBankLink(): boolean {
  const value = pending;
  pending = false;
  return value;
}

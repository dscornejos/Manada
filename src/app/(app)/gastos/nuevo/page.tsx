import { redirect } from "next/navigation";

/** El formulario ya está en Gastos; esta ruta queda para los atajos y enlaces de antes. */
export default function PaginaNuevoGasto() {
  redirect("/gastos");
}

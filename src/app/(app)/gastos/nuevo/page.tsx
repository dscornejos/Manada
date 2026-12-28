import { redirect } from "next/navigation";

/** El formulario está en Gastos; esto mantiene los links guardados. */
export default function PaginaNuevoGasto() {
  redirect("/gastos");
}

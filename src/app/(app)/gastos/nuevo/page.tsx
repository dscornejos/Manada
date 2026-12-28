import { redirect } from "next/navigation";
import { cargarContexto } from "@/features/gastos/datos";
import { puedeAgregar } from "@/features/gastos/logica";

/** Abre Gastos con la hoja para anotar, si la persona puede. */
export default async function PaginaNuevoGasto() {
  const { mascotas } = await cargarContexto();
  redirect(mascotas.some((m) => !m.archivada && puedeAgregar(m.rol)) ? "/gastos?anotar=1" : "/gastos");
}

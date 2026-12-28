"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/Button";
import { Field, SelectField } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { Sheet } from "@/components/Sheet";
import { guardarVacuna, type EstadoVacuna } from "./accionesVacuna";
import { useEjecutar } from "./Avisos";
import type { VacunaPorGuardar } from "./vacuna";

/** Ofrece guardar en Salud la vacuna recién marcada y anotar su costo, en un solo paso. */
export function HojaVacuna({ vacuna, onClose }: { vacuna: VacunaPorGuardar; onClose: () => void }) {
  const ejecutar = useEjecutar();
  const formulario = useRef<HTMLFormElement>(null);
  const [abierta, setAbierta] = useState(true);
  const [estado, setEstado] = useState<EstadoVacuna>({ ok: false });
  const [monto, setMonto] = useState("");
  const [guardando, iniciar] = useTransition();
  const errores = estado.errores ?? {};

  const guardar = (datos: FormData) =>
    iniciar(async () => {
      let resultado: EstadoVacuna;
      try {
        resultado = await guardarVacuna(vacuna.eventoId, datos);
      } catch (error) {
        // Una sesión vencida redirige a la entrada: Next debe recibirla.
        if (error && typeof error === "object" && "digest" in error) throw error;
        resultado = {
          ok: false,
          mensaje: "No pudimos guardar. Revisa tu conexión e inténtalo otra vez.",
        };
      }
      setEstado(resultado);
      if (resultado.ok) {
        setAbierta(false);
        await ejecutar(async () => ({ ok: true, mensaje: resultado.mensaje ?? "Guardada en Salud." }));
        return;
      }
      const primero = Object.keys(resultado.errores ?? {})[0];
      if (primero) formulario.current?.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus();
    });

  return (
    <Sheet open={abierta} onClose={onClose} title="¿La guardamos en Salud?">
      <form
        ref={formulario}
        noValidate
        onSubmit={(evento) => {
          evento.preventDefault();
          if (!guardando) guardar(new FormData(evento.currentTarget));
        }}
        className="flex flex-col gap-4"
      >
        <p className="text-muted">
          Así queda en el historial de {vacuna.mascota}, a mano para el veterinario.
        </p>
        <Field
          label="Qué vacuna fue"
          name="title"
          defaultValue={vacuna.titulo}
          maxLength={120}
          autoComplete="off"
          hint="Como aparece en su cartilla."
          error={errores.title}
          required
        />
        <Field
          label="Fecha"
          name="occurred_on"
          type="date"
          max={vacuna.hoy}
          defaultValue={vacuna.fecha}
          error={errores.occurred_on}
          required
        />
        {vacuna.costoAnotado ? (
          <p className="text-muted">Su costo ya está en Gastos.</p>
        ) : (
          <Field
            label="Cuánto costó, en soles (opcional)"
            name="monto"
            inputMode="decimal"
            autoComplete="off"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            hint="Lo anotamos en Gastos, como Veterinario."
            error={errores.monto}
          />
        )}
        {vacuna.pagadores.length > 1 && monto.trim() !== "" ? (
          <SelectField label="Quién pagó" name="pagador" defaultValue={vacuna.yo} error={errores.pagador}>
            {vacuna.pagadores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </SelectField>
        ) : (
          <input type="hidden" name="pagador" value={vacuna.yo} />
        )}
        <FormMessage>{estado.mensaje && !estado.ok ? estado.mensaje : undefined}</FormMessage>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={guardando} className="flex-1">
            {guardando ? "Guardando…" : "Guardar"}
          </Button>
          <Button variant="secondary" onClick={() => setAbierta(false)}>
            Ahora no
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Para quien dijo "Ahora no": la misma hoja, desde la pantalla del cuidado. */
export function BotonGuardarVacuna({ vacuna }: { vacuna: VacunaPorGuardar }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Button onClick={() => setAbierta(true)}>Guardar en Salud y anotar costo</Button>
      {abierta && <HojaVacuna vacuna={vacuna} onClose={() => setAbierta(false)} />}
    </>
  );
}

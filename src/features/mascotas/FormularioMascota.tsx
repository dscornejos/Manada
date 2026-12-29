"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BarraAccion } from "@/components/BarraAccion";
import { Button } from "@/components/Button";
import { COLORES_COLLAR } from "@/components/Collar";
import { cx } from "@/components/cx";
import { Field, SelectField, TextareaField } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { cambiarMascota, crearMascota, guardarFoto } from "./actions";
import { archivoElegido, LADO_PERFIL, quitarSubido, subirArchivo } from "./archivos";
import { CampoRaza } from "./CampoRaza";
import { COLORES, ESPECIES, SEXOS, type Mascota } from "./modelo";
import { useFormulario } from "./useFormulario";

const MUESTRA: Record<(typeof COLORES_COLLAR)[number], string> = {
  rojo: "bg-collar-rojo",
  azul: "bg-collar-azul",
  mostaza: "bg-collar-mostaza",
  verde: "bg-collar-verde",
  morado: "bg-collar-morado",
  naranja: "bg-collar-naranja",
};

export function FormularioMascota({ mascota, hoy }: { mascota?: Mascota; hoy: string }) {
  const router = useRouter();
  const { estado, enviando, props, listo } = useFormulario(async (datos) => {
    const foto = archivoElegido(datos, "foto");

    if (mascota) {
      const ruta = foto ? await subirArchivo(mascota.id, foto, LADO_PERFIL) : null;
      if (ruta) datos.set("photo_path", ruta);
      const resultado = await cambiarMascota(mascota.id, datos);
      if (ruta && !resultado.ok) await quitarSubido(ruta);
      return resultado;
    }

    const resultado = await crearMascota(datos);
    if (!resultado.id) return resultado;
    let conFoto = true;
    if (foto) {
      // La mascota ya existe: si la foto falla, se avisa en el paso siguiente.
      try {
        const ruta = await subirArchivo(resultado.id, foto, LADO_PERFIL);
        conFoto = await guardarFoto(resultado.id, ruta);
        if (!conFoto) await quitarSubido(ruta);
      } catch (error) {
        console.error(error);
        conFoto = false;
      }
    }
    router.replace(`/mascotas/${resultado.id}/rutina?alta=1${conFoto ? "" : "&foto=error"}`);
    return { ok: true };
  });
  const [especie, setEspecie] = useState<string>(mascota?.species ?? "dog");
  const errores = estado.errores ?? {};
  // Tras crear, el botón sigue desactivado mientras se abre el perfil.
  const ocupado = enviando || (!mascota && estado.ok === true);

  return (
    <form {...props} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Field
          label={mascota?.photo_path ? "Cambiar foto (opcional)" : "Foto (opcional)"}
          name="foto"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="py-2"
        />
        {mascota?.photo_path && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="quitar_foto" className="size-5 accent-primary" />
            Quitar la foto actual
          </label>
        )}
      </div>
      <Field
        label="Nombre"
        name="name"
        required
        maxLength={60}
        autoComplete="off"
        defaultValue={mascota?.name}
        error={errores.name}
      />
      <SelectField
        label="Especie"
        name="species"
        required
        value={especie}
        onChange={(e) => setEspecie(e.target.value)}
        error={errores.species}
      >
        {Object.entries(ESPECIES).map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </SelectField>
      <CampoRaza inicial={mascota?.breed ?? ""} especie={especie} error={errores.breed} />
      <div className="flex flex-col gap-2">
        <Field
          label="Fecha de nacimiento (opcional)"
          name="birth_date"
          type="date"
          max={hoy}
          defaultValue={mascota?.birth_date ?? ""}
          error={errores.birth_date}
        />
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            name="birth_date_approximate"
            defaultChecked={mascota?.birth_date_approximate}
            className="size-5 accent-primary"
          />
          La fecha es aproximada
        </label>
      </div>
      <SelectField
        label="Sexo"
        name="sex"
        defaultValue={mascota?.sex ?? "unknown"}
        error={errores.sex}
      >
        {Object.entries(SEXOS).map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="¿Tiene esterilización?"
        name="neutered"
        defaultValue={mascota?.neutered == null ? "" : mascota.neutered ? "si" : "no"}
        error={errores.neutered}
      >
        <option value="">No sé</option>
        <option value="si">Sí</option>
        <option value="no">No</option>
      </SelectField>
      <TextareaField
        label="Qué come y cuánto (opcional)"
        name="diet_note"
        rows={3}
        maxLength={1000}
        defaultValue={mascota?.diet_note ?? ""}
        error={errores.diet_note}
      />

      <fieldset>
        <legend className="mb-2 font-semibold">Color de su collar</legend>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-2 sm:grid-cols-3">
          {COLORES_COLLAR.map((color) => (
            <label
              key={color}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-input border border-field bg-surface px-3 has-checked:border-2 has-checked:border-ink has-checked:font-bold"
            >
              <input
                type="radio"
                name="collar_color"
                value={color}
                defaultChecked={(mascota?.collar_color ?? "azul") === color}
                className="size-4 accent-primary"
              />
              <span aria-hidden="true" className={cx("size-5 rounded-full", MUESTRA[color])} />
              {COLORES[color]}
            </label>
          ))}
        </div>
        {errores.collar_color && (
          <p role="alert" className="mt-1 text-sm font-semibold text-danger">
            {errores.collar_color}
          </p>
        )}
      </fieldset>

      <FormMessage>
        {estado.mensaje ?? (estado.errores ? "Revisa los campos marcados." : undefined)}
      </FormMessage>
      <BarraAccion>
        <Button type="submit" className="flex-1 lg:flex-none" disabled={!listo || ocupado}>
          {ocupado ? "Guardando…" : mascota ? "Guardar cambios" : "Agregar mascota"}
        </Button>
      </BarraAccion>
    </form>
  );
}

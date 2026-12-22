"use client";

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { FormMessage } from "@/components/FormMessage";
import { createClient } from "@/lib/supabase/client";
import { mensajeDeError, SIN_CONFIGURAR } from "./errores";

const ESPERA_REENVIO = 60;

export function FormularioEntrar({
  next,
  configurado,
  errorInicial,
}: {
  next: string;
  configurado: boolean;
  errorInicial?: string;
}) {
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [errorCampo, setErrorCampo] = useState<string>();
  const [error, setError] = useState(configurado ? errorInicial : SIN_CONFIGURAR);
  const [aviso, setAviso] = useState<string>();
  const [ocupado, setOcupado] = useState(false);
  const [espera, setEspera] = useState(0);

  useEffect(() => {
    if (espera <= 0) return;
    const reloj = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(reloj);
  }, [espera]);

  const continuar = `/auth/callback?next=${encodeURIComponent(next)}`;

  function limpiar() {
    setError(undefined);
    setErrorCampo(undefined);
    setAviso(undefined);
  }

  async function conGoogle() {
    const supabase = createClient();
    if (!supabase) return setError(SIN_CONFIGURAR);
    limpiar();
    setOcupado(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${continuar}` },
    });
    // Si todo va bien, el navegador ya se está yendo a Google.
    if (error) {
      setOcupado(false);
      setError("No pudimos abrir Google. Inténtalo otra vez.");
    }
  }

  async function enviarCodigo(reenvio: boolean) {
    const supabase = createClient();
    if (!supabase) return setError(SIN_CONFIGURAR);
    limpiar();

    const email = z.email().safeParse(correo.trim());
    if (!email.success) return setErrorCampo("Escribe un correo válido, como ana@correo.com.");

    setOcupado(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.data,
      options: {
        shouldCreateUser: true,
        // Sin servicio de correo propio, Supabase envía un enlace en vez del código.
        emailRedirectTo: `${window.location.origin}${continuar}`,
      },
    });
    setOcupado(false);
    if (error) return setError(mensajeDeError(error, "correo"));

    setCorreo(email.data);
    setCodigo("");
    setPaso("codigo");
    setEspera(ESPERA_REENVIO);
    if (reenvio) setAviso("Te enviamos un código nuevo.");
  }

  async function comprobarCodigo() {
    const supabase = createClient();
    if (!supabase) return setError(SIN_CONFIGURAR);
    limpiar();
    if (codigo.length !== 6) return setErrorCampo("El código tiene 6 números.");

    setOcupado(true);
    const { error } = await supabase.auth.verifyOtp({ email: correo, token: codigo, type: "email" });
    if (error) {
      setOcupado(false);
      return setError(mensajeDeError(error, "codigo"));
    }
    // Navegación completa para que el servidor lea las cookies nuevas.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(continuar);
  }

  function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    if (paso === "correo") void enviarCodigo(false);
    else void comprobarCodigo();
  }

  if (paso === "correo") {
    return (
      <div className="flex flex-col gap-5">
        <FormMessage>{error}</FormMessage>
        <Button variant="secondary" onClick={conGoogle} disabled={ocupado || !configurado}>
          Continuar con Google
        </Button>
        <p className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
          o con tu correo
        </p>
        <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
          <Field
            label="Correo"
            type="email"
            name="correo"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            error={errorCampo}
            hint="Te enviaremos un código de 6 números. No necesitas contraseña."
          />
          <Button type="submit" disabled={ocupado || !configurado}>
            {ocupado ? "Un momento…" : "Enviarme un código"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p>
        Enviamos un código a <strong className="break-all">{correo}</strong>. Si no lo ves, revisa
        tu carpeta de spam.
      </p>
      <FormMessage>{error}</FormMessage>
      <FormMessage tono="ok">{aviso}</FormMessage>
      <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
        <Field
          label="Código de 6 números"
          name="codigo"
          autoComplete="one-time-code"
          inputMode="numeric"
          autoFocus
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
          error={errorCampo}
          className="font-heading text-2xl tracking-[0.35em] tabular-nums"
        />
        <Button type="submit" disabled={ocupado}>
          {ocupado ? "Un momento…" : "Entrar con el código"}
        </Button>
      </form>
      <Button
        variant="secondary"
        disabled={ocupado || espera > 0}
        onClick={() => void enviarCodigo(true)}
      >
        {espera > 0 ? `Reenviar código en ${espera} s` : "Reenviar código"}
      </Button>
      <Button
        variant="quiet"
        onClick={() => {
          limpiar();
          setPaso("correo");
        }}
      >
        Usar otro correo
      </Button>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { leerContacto } from "@/features/cuenta/contacto";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Privacidad",
  description: "Qué datos guarda Manada, para qué, quién los ve y cómo borrarlos.",
};

const ENLACE = "underline underline-offset-4";

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-8 flex flex-col gap-3">
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

function Lista({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>;
}

export default async function PaginaPrivacidad() {
  // En la app instalada no hay botón de atrás: la flecha regresa a donde estaba.
  const volver = (await getUser())
    ? { href: "/ajustes", texto: "Volver a Ajustes" }
    : { href: "/", texto: "Volver al inicio" };
  const { responsable, correo } = leerContacto(process.env);
  // El mismo servicio envía los códigos de ingreso y los recordatorios (ver docs/piloto.md).
  const conCorreo = Boolean(process.env.SMTP_HOST?.trim());
  const contacto = correo && (
    <a href={`mailto:${correo}`} className={`${ENLACE} break-all`}>
      {correo}
    </a>
  );

  return (
    <main className="mx-auto w-full max-w-[40rem] px-4 pt-(--arriba) [--arriba:calc(0.75rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <PageHeader volver={volver} title="Tu privacidad en Manada" />
      <p>
        Manada guarda lo necesario para que tu familia comparta el cuidado de sus mascotas. No
        vendemos tus datos, no mostramos publicidad y no los usamos para entrenar inteligencia
        artificial.
      </p>
      <p className="mt-2 text-sm text-muted">Última actualización: 28 de diciembre de 2026.</p>

      <Seccion titulo="Quién responde por tus datos">
        {responsable && <p>{responsable}.</p>}
        {contacto ? (
          <p>Para cualquier duda o pedido, escribe a {contacto}.</p>
        ) : (
          <FormMessage tono="info">
            Todavía estamos completando los datos de contacto. Mientras tanto, habla con la persona
            que te invitó a Manada.
          </FormMessage>
        )}
      </Seccion>

      <Seccion titulo="Qué guardamos y para qué">
        <Lista>
          <li>
            <strong>Tu cuenta:</strong> tu correo y tu nombre, para que entres y tu familia sepa
            quién hizo cada cosa. Si entras con Google, también nos llegan tu identificador y el
            enlace a tu foto de perfil, que no mostramos. No vemos tu contraseña ni nada más de tu
            cuenta de Google.
          </li>
          <li>
            <strong>Tus mascotas:</strong> lo que tú y tu familia anotan. Puede ser su perfil,
            salud, síntomas, peso, cuidados, gastos, fotos, documentos, indicaciones de la casa y los
            teléfonos de su veterinario y su clínica.
          </li>
          <li>
            <strong>Tus avisos:</strong> la hora que eliges y los datos que da tu navegador para
            enviarlos, solo si los activas.
          </li>
          <li>
            <strong>Tu sesión:</strong> una cookie para no pedirte entrar cada vez, otra para recordar
            si ocultaste la guía de primeros pasos, y la dirección IP y el tipo de navegador, por
            seguridad. No usamos cookies de publicidad ni de
            seguimiento.
          </li>
        </Lista>
        <p>
          El correo y el nombre hacen falta para usar Manada. Todo lo demás es opcional. Evita
          anotar datos delicados de personas en las notas.
        </p>
      </Seccion>

      <Seccion titulo="Quién los ve">
        <Lista>
          <li>
            Las personas con las que compartes una mascota ven tu nombre y todo lo de esa mascota,
            incluidos los gastos. No ven tu correo ni tus otras mascotas.
          </li>
          <li>
            Si invitas a alguien por unos días, deja de ver todo al terminar el último. Las
            indicaciones de la casa las ven solo los dueños y esa persona, mientras tenga acceso.
            Los dueños la siguen viendo en su lista hasta que salga o la retiren, y los demás
            miembros pueden ver su nombre en lo que hizo.
          </li>
          <li>
            Si guardó el link del carné de vacunas, podrá abrirlo hasta que un dueño lo desactive.
          </li>
          <li>
            Quien tenga un link de invitación vigente ve el nombre y la foto de la mascota, y las
            fechas del acceso si es por unos días. El link vence a los 7 días o antes.
          </li>
          <li>
            Si un dueño crea el link del carné de vacunas, quien lo tenga ve sin cuenta el nombre, la
            foto, el color de collar, la especie, la raza, el sexo, el nacimiento, las vacunas, las
            desparasitaciones y sus próximas fechas. No ve síntomas, notas, adjuntos, gastos ni personas. Ese link no vence: un
            dueño puede desactivarlo cuando quiera.
          </li>
          <li>
            Quien administra Manada puede acceder a la base de datos, solo para mantener el
            servicio o ayudarte. También cuenta cuántas familias marcan cuidados cada semana, para
            saber si la app sirve: ve totales, no lo que hizo cada persona.
          </li>
        </Lista>
      </Seccion>

      <Seccion titulo="Dónde están">
        <p>
          Los datos se guardan en Estados Unidos, fuera del Perú. Para funcionar, Manada usa estos
          servicios:
        </p>
        <Lista>
          <li>Supabase: la base de datos, los archivos y el ingreso.</li>
          <li>Vercel: el sitio web.</li>
          <li>GitHub: las copias de seguridad, cifradas.</li>
          {conCorreo && (
            <li>
              Un servicio de correo: tu código de ingreso y, si no te llegan avisos al celular, tus
              recordatorios.
            </li>
          )}
          <li>
            Google, si entras con tu cuenta de Google; y el servicio de avisos de tu navegador, si
            los activas.
          </li>
        </Lista>
      </Seccion>

      <Seccion titulo="Cuánto tiempo">
        <p>
          Los guardamos mientras tengas tu cuenta. Si borras algo, puede seguir hasta 30 días en
          las copias de seguridad.
        </p>
      </Seccion>

      <Seccion titulo="Qué puedes hacer">
        <Lista>
          <li>Ver y corregir tus datos en la app.</li>
          <li>
            Borrar tu cuenta en{" "}
            <Link href="/ajustes/cuenta" className={ENLACE}>
              Ajustes
            </Link>
            . Se borran también las mascotas que nadie más cuida. Las compartidas siguen con tu
            familia, sin tu nombre en lo que anotaste.
          </li>
          <li>
            Pedir una copia de tus datos, corregirlos, borrarlos u oponerte a su uso
            {contacto ? <> escribiendo a {contacto}</> : null}. Respondemos en 20 días si pides
            verlos y en 10 días en los demás casos.
          </li>
          <li>
            Si no estás conforme, puedes reclamar ante la Autoridad Nacional de Protección de Datos
            Personales del Perú.
          </li>
        </Lista>
      </Seccion>

      <Seccion titulo="Menores de edad">
        <p>
          Entre los 14 y los 17 años puedes usar Manada si entiendes esta página. Si tienes menos de
          14, tu mamá, tu papá o tu tutor debe autorizarlo.
        </p>
      </Seccion>

      <Seccion titulo="Si algo cambia">
        <p>
          Actualizaremos esta página y su fecha. Si un problema de seguridad afecta tus datos, te
          avisaremos.
        </p>
      </Seccion>
    </main>
  );
}

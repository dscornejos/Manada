import { describe, expect, it } from "vitest";
import { conMascota, esquemaSintoma, momento, resumirSintomas } from "./modelo";

const HOY = "2026-12-28";
const uno = (kind: "vomit" | "other", occurred_on: string, title: string | null = null) => ({
  kind,
  title,
  occurred_on,
});

describe("resumirSintomas", () => {
  it("cuenta por síntoma, con lo más repetido primero y su última fecha", () => {
    const resumen = resumirSintomas(
      [
        uno("other", HOY, "Estornudos"),
        uno("vomit", "2026-12-20"),
        uno("vomit", "2026-12-27"),
        uno("vomit", "2026-12-01"),
        uno("other", "2026-12-26", "estornudos "),
      ],
      HOY,
    );
    expect(resumen.map(({ nombre, veces, ultima }) => [nombre, veces, ultima])).toEqual([
      ["Vomitó", 3, "2026-12-27"],
      ["Estornudos", 2, HOY],
    ]);
  });

  it("abarca 30 días con hoy incluido", () => {
    expect(resumirSintomas([uno("vomit", "2026-11-29")], HOY)).toHaveLength(1);
    expect(resumirSintomas([uno("vomit", "2026-11-28")], HOY)).toEqual([]);
  });
});

describe("textos", () => {
  it("une el nombre de la mascota con lo que pasó", () => {
    expect(conMascota("Luna", { kind: "no_appetite", title: null })).toBe("Luna no comió");
    expect(conMascota("Luna", { kind: "other", title: "Estornudos" })).toBe("Luna: Estornudos");
  });

  it("dice el día y, si se sabe, la hora", () => {
    expect(momento({ occurred_on: HOY, occurred_at: "15:20:00" }, HOY)).toBe(
      "hoy, 3:20\u00a0p.\u00a0m.",
    );
    expect(momento({ occurred_on: "2026-12-27", occurred_at: null }, HOY)).toBe("ayer");
  });
});

describe("esquemaSintoma", () => {
  const leer = (cambios: Record<string, string>) =>
    esquemaSintoma({ dia: HOY, hora: "15:20" }).safeParse({
      kind: "vomit",
      title: "",
      occurred_on: HOY,
      occurred_at: "",
      note: "",
      ...cambios,
    });
  const campos = (cambios: Record<string, string>) =>
    leer(cambios).error?.issues.map((i) => i.path[0]);

  it("acepta lo mínimo y deja vacío lo que no se escribió", () => {
    expect(leer({}).data).toEqual({
      kind: "vomit",
      title: null,
      occurred_on: HOY,
      occurred_at: null,
      note: null,
    });
  });

  it("pide decir qué pasó solo en otra cosa", () => {
    expect(campos({ kind: "other", title: "  " })).toEqual(["title"]);
    expect(leer({ kind: "other", title: " Estornudos " }).data?.title).toBe("Estornudos");
    expect(leer({ title: "quedó escrito" }).data?.title).toBeNull();
  });

  it("no acepta un momento futuro ni datos inválidos", () => {
    expect(campos({ occurred_on: "2026-12-29" })).toEqual(["occurred_on"]);
    expect(campos({ occurred_at: "15:21" })).toEqual(["occurred_at"]);
    expect(campos({ occurred_on: "2026-12-27", occurred_at: "23:00" })).toBeUndefined();
    expect(campos({ kind: "" })).toEqual(["kind"]);
    expect(campos({ occurred_on: "" })?.[0]).toBe("occurred_on");
    expect(campos({ occurred_at: "25:00" })?.[0]).toBe("occurred_at");
  });
});

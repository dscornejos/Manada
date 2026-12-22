import { describe, expect, it } from "vitest";
import {
  claveEnBytes,
  esIOS,
  esquemaHora,
  esquemaSuscripcion,
  estadoAvisos,
  mismaClave,
  nombreDispositivo,
  nombreZona,
} from "./dispositivo";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const IPAD =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Mobile Safari/537.36";

describe("esIOS", () => {
  it("reconoce iPhone y el iPad que se presenta como Mac", () => {
    expect(esIOS(IPHONE, 5)).toBe(true);
    expect(esIOS(IPAD, 5)).toBe(true);
  });
  it("no confunde una Mac ni un Android", () => {
    expect(esIOS(IPAD, 0)).toBe(false);
    expect(esIOS(ANDROID, 5)).toBe(false);
  });
});

describe("nombreDispositivo", () => {
  it.each([
    [IPHONE, "Safari en iPhone"],
    [ANDROID, "Chrome en Android"],
    ["Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/141 Safari/537.36 Edg/141", "Edge en Windows"],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0", "Firefox en Linux"],
    [null, "Dispositivo"],
  ])("describe el equipo", (agente, nombre) => {
    expect(nombreDispositivo(agente)).toBe(nombre);
  });
});

describe("estadoAvisos", () => {
  const base = {
    configurado: true,
    soportado: true,
    ios: false,
    instalada: false,
    permiso: "default" as const,
    registrado: false,
  };
  it.each([
    [{ configurado: false }, "sin-configurar"],
    // En iPhone, fuera de la pantalla de inicio no hay PushManager.
    [{ ios: true, soportado: false }, "ios-sin-instalar"],
    [{ soportado: false }, "no-soportado"],
    [{ permiso: "denied" as const }, "bloqueado"],
    [{}, "inactivo"],
    [{ permiso: "granted" as const }, "inactivo"],
    [{ permiso: "granted" as const, registrado: true }, "activo"],
    [{ ios: true, instalada: true }, "inactivo"],
  ])("%o es %s", (cambios, estado) => {
    expect(estadoAvisos({ ...base, ...cambios })).toBe(estado);
  });
});

describe("claves", () => {
  it("convierte base64url a bytes y compara", () => {
    const bytes = claveEnBytes("AQID_-8");
    expect([...bytes]).toEqual([1, 2, 3, 255, 239]);
    expect(mismaClave(bytes.buffer, claveEnBytes("AQID_-8"))).toBe(true);
    expect(mismaClave(bytes.buffer, claveEnBytes("AQID"))).toBe(false);
    expect(mismaClave(null, bytes)).toBe(false);
  });
});

describe("esquemaSuscripcion", () => {
  const valida = { endpoint: "https://push.example/abc", keys: { p256dh: "k", auth: "a" } };
  it("acepta lo que entrega el navegador", () => {
    expect(esquemaSuscripcion.safeParse({ ...valida, expirationTime: null }).success).toBe(true);
  });
  it.each([
    { ...valida, endpoint: "http://push.example/abc" },
    { ...valida, endpoint: `https://push.example/${"a".repeat(2000)}` },
    { ...valida, keys: { p256dh: "", auth: "a" } },
    { endpoint: valida.endpoint },
  ])("rechaza datos malos", (suscripcion) => {
    expect(esquemaSuscripcion.safeParse(suscripcion).success).toBe(false);
  });
});

describe("hora", () => {
  it("acepta HH:MM y recorta los segundos", () => {
    expect(esquemaHora.parse("07:30")).toBe("07:30");
    expect(esquemaHora.parse("07:30:00")).toBe("07:30");
  });
  it.each(["", "24:00", "7:30", "12:60"])("rechaza %s", (hora) => {
    expect(esquemaHora.safeParse(hora).success).toBe(false);
  });
  it("nombra la zona", () => {
    expect(nombreZona("America/Lima")).toBe("Lima");
    expect(nombreZona("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
  });
});

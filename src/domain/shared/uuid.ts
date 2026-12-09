const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuidV4(value: string): boolean {
  return UUID_V4.test(value);
}

export function generateUuidV4(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID !== "function") {
    throw new DomainUuidError(
      "UUID v4 generation is unavailable: crypto.randomUUID is not present.",
    );
  }
  return cryptoApi.randomUUID();
}

class DomainUuidError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainUuidError";
  }
}

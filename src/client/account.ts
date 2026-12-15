import {
  AccountCode,
  CharacterAppearance,
  CloseCode,
  JoinErrorCode,
  type AccountCode as AccountCodeValue,
  type CharacterCreateInput,
  type CharacterAppearance as CharacterAppearanceInput,
} from "../shared/protocol.js";

type CharacterSummary = { id: number; name: string; appearance: CharacterAppearanceInput };

export type SessionResult =
  | { kind: "signed-out" }
  | { kind: "authenticated"; character: CharacterSummary | null }
  | { kind: "error"; code?: AccountCodeValue };

export type RoomRecovery =
  | { kind: "signed-out"; message: string }
  | { kind: "needs-character"; message: string }
  | { kind: "connection-error"; message: string; replaced?: boolean; allowRetry: boolean };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function accountCode(value: unknown): AccountCodeValue | undefined {
  const parsed = AccountCode.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export async function readSession(fetcher: typeof fetch = fetch): Promise<SessionResult> {
  const response = await fetcher("/api/auth/me", { credentials: "same-origin" });
  const payload = await parseJson(response);
  if (!isRecord(payload)) return { kind: "error" };

  if (!response.ok || payload.ok !== true) {
    const code = accountCode(payload.code);
    return code === "account.unauthenticated" ? { kind: "signed-out" } : { kind: "error", code };
  }

  const character = payload.character;
  if (character === null) return { kind: "authenticated", character: null };
  const appearance = isRecord(character) ? CharacterAppearance.safeParse(character.appearance) : undefined;
  if (
    isRecord(character) &&
    typeof character.id === "number" &&
    Number.isSafeInteger(character.id) &&
    typeof character.name === "string" &&
    appearance?.success
  ) {
    return {
      kind: "authenticated",
      character: {
        id: character.id,
        name: character.name,
        appearance: appearance.data,
      },
    };
  }
  return { kind: "error" };
}

export async function createLocalDevSession(fetcher: typeof fetch = fetch): Promise<{ kind: "ok" } | { kind: "error"; code?: AccountCodeValue }> {
  const response = await fetcher("/api/auth/dev-login", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ devId: "client-login" }),
  });
  const payload = await parseJson(response);
  if (response.ok && isRecord(payload) && payload.ok === true) return { kind: "ok" };
  return { kind: "error", code: isRecord(payload) ? accountCode(payload.code) : undefined };
}

export async function logoutSession(fetcher: typeof fetch = fetch): Promise<{ kind: "ok" } | { kind: "error"; code?: AccountCodeValue }> {
  const response = await fetcher("/api/auth/logout", {
    method: "POST",
    credentials: "same-origin",
  });
  const payload = await parseJson(response);
  if (response.ok && isRecord(payload) && payload.ok === true) return { kind: "ok" };
  const code = isRecord(payload) ? accountCode(payload.code) : undefined;
  if (code === "account.unauthenticated") return { kind: "ok" };
  return { kind: "error", code };
}

export async function createCharacter(input: CharacterCreateInput, fetcher: typeof fetch = fetch): Promise<{ kind: "ok" } | { kind: "error"; code?: AccountCodeValue }> {
  const response = await fetcher("/api/character", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const payload = await parseJson(response);
  if (response.ok && isRecord(payload) && payload.ok === true) return { kind: "ok" };
  return { kind: "error", code: isRecord(payload) ? accountCode(payload.code) : undefined };
}

export async function updateCharacterAppearance(appearance: CharacterAppearanceInput, fetcher: typeof fetch = fetch): Promise<{ kind: "ok" } | { kind: "error"; code?: AccountCodeValue }> {
  const response = await fetcher("/api/character/appearance", {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(appearance),
  });
  const payload = await parseJson(response);
  if (response.ok && isRecord(payload) && payload.ok === true) return { kind: "ok" };
  return { kind: "error", code: isRecord(payload) ? accountCode(payload.code) : undefined };
}

export function classifyRoomError(error: unknown): RoomRecovery {
  const code = isRecord(error) && typeof error.code === "number" ? error.code : undefined;
  if (code === JoinErrorCode.unauthenticated) {
    return { kind: "signed-out", message: accountErrorMessage("account.unauthenticated") };
  }
  if (code === JoinErrorCode.noCharacter) {
    return { kind: "needs-character", message: accountErrorMessage("account.no_character") };
  }
  if (code === JoinErrorCode.badOrigin) {
    return { kind: "connection-error", message: accountErrorMessage("account.bad_origin"), allowRetry: false };
  }
  return {
    kind: "connection-error",
    message: "เชื่อมต่อเมืองไม่ได้ ตรวจสอบเซิร์ฟเวอร์แล้วลองอีกครั้ง",
    allowRetry: true,
  };
}

export function classifyRoomLeave(code: number): RoomRecovery {
  if (code === CloseCode.replaced) {
    return {
      kind: "connection-error",
      message: "บัญชีนี้ถูกเข้าใช้งานจากแท็บหรืออุปกรณ์อื่นแล้ว ระบบจะไม่เชื่อมต่อกลับอัตโนมัติ",
      replaced: true,
      allowRetry: true,
    };
  }
  if (code === CloseCode.characterDeleted) {
    return {
      kind: "needs-character",
      message: "ตัวละครเดิมถูกลบแล้ว สามารถสร้างตัวละครใหม่หรือออกจากระบบได้",
    };
  }
  if (code === JoinErrorCode.unauthenticated) {
    return { kind: "signed-out", message: accountErrorMessage("account.unauthenticated") };
  }
  if (code === JoinErrorCode.noCharacter) {
    return { kind: "needs-character", message: accountErrorMessage("account.no_character") };
  }
  if (code === JoinErrorCode.badOrigin) {
    return { kind: "connection-error", message: accountErrorMessage("account.bad_origin"), allowRetry: false };
  }
  return {
    kind: "connection-error",
    message: "หลุดจากเมือง ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
    allowRetry: true,
  };
}

export function accountErrorMessage(code?: AccountCodeValue): string {
  const messages: Partial<Record<AccountCodeValue, string>> = {
    "account.unauthenticated": "เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง",
    "account.bad_origin": "ที่อยู่นี้ไม่ได้รับอนุญาตให้เข้าสู่ระบบ",
    "account.google_not_configured": "ระบบเข้าสู่ระบบ Google ยังไม่ได้ตั้งค่า",
    "account.google_failed": "เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง",
    "account.has_character": "บัญชีนี้มีตัวละครแล้ว",
    "account.no_character": "บัญชีนี้ยังไม่มีตัวละคร",
    "account.invalid_name": "ชื่อตัวละครไม่ถูกต้อง",
    "account.name_taken": "ชื่อนี้มีคนใช้แล้ว",
    "account.has_debt": "ยังทำรายการนี้ไม่ได้เพราะมีหนี้ค้าง",
    "account.in_jail": "ยังทำรายการนี้ไม่ได้ขณะติดคุก",
    "account.delete_cooldown": "ต้องรอก่อนจึงจะลบตัวละครได้อีกครั้ง",
    invalid_payload: "ข้อมูลที่ส่งไม่ถูกต้อง",
  };
  return (code && messages[code]) || "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง";
}

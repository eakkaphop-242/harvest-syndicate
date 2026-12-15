import { describe, expect, it } from "vitest";
import { CloseCode, DEFAULT_CHARACTER_APPEARANCE, JoinErrorCode } from "../shared/protocol.js";
import {
  classifyRoomError,
  classifyRoomLeave,
  createCharacter,
  createLocalDevSession,
  logoutSession,
  readSession,
  updateCharacterAppearance,
} from "./account.js";

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("client account session", () => {
  it("uses the same-origin cookie and identifies an unauthenticated session", async () => {
    let options: RequestInit | undefined;
    const fetcher: typeof fetch = async (_input, init) => {
      options = init;
      return jsonResponse(401, { ok: false, code: "account.unauthenticated" });
    };

    await expect(readSession(fetcher)).resolves.toEqual({ kind: "signed-out" });
    expect(options?.credentials).toBe("same-origin");
  });

  it("distinguishes an authenticated account without a character", async () => {
    const fetcher: typeof fetch = async () => jsonResponse(200, { ok: true, character: null });
    await expect(readSession(fetcher)).resolves.toEqual({ kind: "authenticated", character: null });
  });

  it("returns the existing character needed before joining town", async () => {
    const fetcher: typeof fetch = async () =>
      jsonResponse(200, { ok: true, character: { id: 8, name: "ชาวสวน", appearance: DEFAULT_CHARACTER_APPEARANCE } });
    await expect(readSession(fetcher)).resolves.toEqual({
      kind: "authenticated",
      character: { id: 8, name: "ชาวสวน", appearance: DEFAULT_CHARACTER_APPEARANCE },
    });
  });

  it("rejects malformed appearance data in the session response", async () => {
    const fetcher: typeof fetch = async () =>
      jsonResponse(200, { ok: true, character: { id: 8, name: "ชาวสวน", appearance: { ...DEFAULT_CHARACTER_APPEARANCE, gender: "unknown" } } });
    await expect(readSession(fetcher)).resolves.toEqual({ kind: "error" });
  });

  it("does not expose the dev session token to the caller", async () => {
    const fetcher: typeof fetch = async () => jsonResponse(200, { ok: true, token: "session-token" });
    await expect(createLocalDevSession(fetcher)).resolves.toEqual({ kind: "ok" });
  });

  it("creates a character through the same-origin session", async () => {
    let request: { input: RequestInfo | URL; init?: RequestInit } | undefined;
    const fetcher: typeof fetch = async (input, init) => {
      request = { input, init };
      return jsonResponse(200, { ok: true, playerId: 12 });
    };

    const input = { name: "มะลิ", appearance: { ...DEFAULT_CHARACTER_APPEARANCE, gender: "female" as const, bottomStyle: "skirt" as const } };
    await expect(createCharacter(input, fetcher)).resolves.toEqual({ kind: "ok" });
    expect(request?.input).toBe("/api/character");
    expect(request?.init).toMatchObject({
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  });

  it("returns server validation codes for character creation", async () => {
    const fetcher: typeof fetch = async () => jsonResponse(409, { ok: false, code: "account.name_taken" });
    await expect(createCharacter({ name: "มะลิ", appearance: DEFAULT_CHARACTER_APPEARANCE }, fetcher)).resolves.toEqual({ kind: "error", code: "account.name_taken" });
  });

  it("updates appearance through the same-origin wardrobe endpoint", async () => {
    let request: { input: RequestInfo | URL; init?: RequestInit } | undefined;
    const fetcher: typeof fetch = async (input, init) => {
      request = { input, init };
      return jsonResponse(200, { ok: true });
    };
    const appearance = { ...DEFAULT_CHARACTER_APPEARANCE, hairStyle: "braid" as const };

    await expect(updateCharacterAppearance(appearance, fetcher)).resolves.toEqual({ kind: "ok" });
    expect(request?.input).toBe("/api/character/appearance");
    expect(request?.init).toMatchObject({
      method: "PATCH",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(appearance),
    });
  });

  it("logs out through the same-origin endpoint and treats expired sessions as signed out", async () => {
    let request: { input: RequestInfo | URL; init?: RequestInit } | undefined;
    const fetcher: typeof fetch = async (input, init) => {
      request = { input, init };
      return jsonResponse(200, { ok: true });
    };

    await expect(logoutSession(fetcher)).resolves.toEqual({ kind: "ok" });
    expect(request?.input).toBe("/api/auth/logout");
    expect(request?.init).toMatchObject({ method: "POST", credentials: "same-origin" });

    const expiredFetcher: typeof fetch = async () => jsonResponse(401, { ok: false, code: "account.unauthenticated" });
    await expect(logoutSession(expiredFetcher)).resolves.toEqual({ kind: "ok" });

    const badOriginFetcher: typeof fetch = async () => jsonResponse(403, { ok: false, code: "account.bad_origin" });
    await expect(logoutSession(badOriginFetcher)).resolves.toEqual({ kind: "error", code: "account.bad_origin" });

    const proxyErrorFetcher: typeof fetch = async () => new Response("Bad Gateway", { status: 502 });
    await expect(logoutSession(proxyErrorFetcher)).resolves.toEqual({ kind: "error", code: undefined });
  });

  it("classifies town room join errors and leave close codes for recovery", () => {
    expect(classifyRoomError({ code: JoinErrorCode.unauthenticated })).toMatchObject({ kind: "signed-out" });
    expect(classifyRoomError({ code: JoinErrorCode.noCharacter })).toMatchObject({ kind: "needs-character" });
    expect(classifyRoomError({ code: JoinErrorCode.badOrigin })).toMatchObject({ kind: "connection-error", allowRetry: false });
    expect(classifyRoomError(new Error("network down"))).toMatchObject({ kind: "connection-error", allowRetry: true });

    expect(classifyRoomLeave(CloseCode.replaced)).toMatchObject({ kind: "connection-error", replaced: true, allowRetry: true });
    expect(classifyRoomLeave(CloseCode.characterDeleted)).toMatchObject({ kind: "needs-character" });
    expect(classifyRoomLeave(JoinErrorCode.unauthenticated)).toMatchObject({ kind: "signed-out" });
    expect(classifyRoomLeave(JoinErrorCode.noCharacter)).toMatchObject({ kind: "needs-character" });
    expect(classifyRoomLeave(JoinErrorCode.badOrigin)).toMatchObject({ kind: "connection-error", allowRetry: false });
    expect(classifyRoomLeave(1006)).toMatchObject({ kind: "connection-error", allowRetry: true });
  });
});

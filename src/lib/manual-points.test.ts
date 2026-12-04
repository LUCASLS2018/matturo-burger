import { describe, expect, it, vi } from "vitest";
import { manualPointsInput } from "./manual-points";

const { creditRpc } = vi.hoisted(() => ({ creditRpc: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (handler: unknown) => handler };
  return builder;
} }));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: vi.fn() }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: creditRpc } }));
import { creditManualPoints } from "./manual-points.functions";

const entry = { phone: "969000111", points: 20, reason: "Fatura FT 2026/123", requestId: "6e5d9cd2-1873-48ee-9bac-6fdb5e0f7e99" };
type HandlerInput = { data: ReturnType<typeof manualPointsInput.parse>; context: { userId: string; supabase: { rpc: ReturnType<typeof vi.fn> } } };
const invoke = creditManualPoints as unknown as (input: HandlerInput) => Promise<{ balance: number; points: number; phone: string }>;

describe("manual loyalty credits", () => {
  it("attributes 20 points to the canonical customer telephone without requiring order details", () => {
    expect(manualPointsInput.parse(entry)).toEqual({ ...entry, phone: "+351969000111" });
  });
  it("rejects zero, negative and fractional credits", () => {
    for (const points of [0, -5, 1.5]) expect(manualPointsInput.safeParse({ ...entry, points }).success).toBe(false);
  });
  it("requires a valid telephone and an audit reason", () => {
    expect(() => manualPointsInput.parse({ ...entry, phone: "123" })).toThrow();
    expect(manualPointsInput.safeParse({ ...entry, reason: " " }).success).toBe(false);
  });
  it("denies non-admin users before touching the wallet", async () => {
    creditRpc.mockClear();
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    await expect(invoke({ data: manualPointsInput.parse(entry), context: { userId: "courier", supabase: { rpc } } })).rejects.toThrow("Acesso reservado ao administrador.");
    expect(creditRpc).not.toHaveBeenCalled();
  });
  it("credits the wallet through the atomic RPC without creating an order", async () => {
    creditRpc.mockReset().mockResolvedValue({ data: 70, error: null });
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    const result = await invoke({ data: manualPointsInput.parse(entry), context: { userId: "admin-id", supabase: { rpc } } });
    expect(creditRpc).toHaveBeenCalledExactlyOnceWith("matturo_credit_manual_points", { p_phone: "+351969000111", p_points: 20, p_reason: entry.reason, p_request_id: entry.requestId, p_actor_id: "admin-id" });
    expect(result).toEqual({ phone: "+351969000111", balance: 70, points: 20 });
  });
  it("never reports success when persistence fails", async () => {
    creditRpc.mockReset().mockResolvedValue({ data: null, error: { message: "failure" } });
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    await expect(invoke({ data: manualPointsInput.parse(entry), context: { userId: "admin-id", supabase: { rpc } } })).rejects.toThrow("Não foi possível atribuir os pontos.");
  });
});
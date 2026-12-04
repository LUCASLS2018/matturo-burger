import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { manualPointsInput } from "./manual-points";

export const creditManualPoints = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => manualPointsInput.parse(input))
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "no-store");
    const role = await context.supabase.rpc("matturo_has_role", { wanted: "admin" });
    if (role.error || !role.data) throw new Error("Acesso reservado ao administrador.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.rpc("matturo_credit_manual_points", {
      p_phone: data.phone, p_points: data.points, p_reason: data.reason,
      p_request_id: data.requestId, p_actor_id: context.userId,
    });
    if (result.error || result.data === null) throw new Error("Não foi possível atribuir os pontos. Tente novamente.");
    return { phone: data.phone, balance: result.data, points: data.points };
  });
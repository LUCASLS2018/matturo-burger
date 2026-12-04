import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { creditManualPoints } from "@/lib/manual-points.functions";
import { manualPointsInput } from "@/lib/manual-points";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export function ManualPoints() {
  const credit = useServerFn(creditManualPoints);
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState("");
  const [points, setPoints] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<ReturnType<typeof manualPointsInput.parse> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  async function submit() {
    if (!pending || busy) return;
    setBusy(true); setError("");
    try {
      const result = await credit({ data: pending });
      setSuccess(`${result.points} pontos atribuídos a ${result.phone}. Saldo: ${result.balance} pontos.`);
      setPhone(""); setPoints(""); setReason(""); setPending(null);
      await queryClient.invalidateQueries({ queryKey: ["matturo-admin-loyalty"] });
      await queryClient.invalidateQueries({ queryKey: ["matturo-phone-points"] });
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível atribuir os pontos."); }
    finally { setBusy(false); }
  }
  return <section className="mt-6 max-w-xl">
    <h2 className="text-xl font-semibold">Atribuir pontos</h2>
    <form className="mt-5 space-y-4" onSubmit={(e) => {
      e.preventDefault(); setError(""); setSuccess("");
      try { setPending(manualPointsInput.parse({ phone, points: Number(points), reason, requestId: crypto.randomUUID() })); }
      catch { setError("Indique um telemóvel válido, uma quantidade inteira de pontos e o motivo ou referência da fatura."); }
    }}>
      <div><Label htmlFor="points-phone">Telemóvel do cliente</Label><Input id="points-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required /></div>
      <div><Label htmlFor="points-count">Pontos a atribuir</Label><Input id="points-count" type="number" min={1} max={1000000} step={1} value={points} onChange={(e) => setPoints(e.target.value)} required /></div>
      <div><Label htmlFor="points-reason">Motivo / referência da fatura</Label><Input id="points-reason" maxLength={250} value={reason} onChange={(e) => setReason(e.target.value)} required /></div>
      {error && !pending && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {success && <p role="status" className="text-sm text-primary">{success}</p>}
      <Button type="submit" disabled={busy}><Plus className="mr-2 h-4 w-4" />Atribuir pontos</Button>
    </form>
    <AlertDialog open={Boolean(pending)} onOpenChange={(open) => { if (!open && !busy) setPending(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Confirmar atribuição</AlertDialogTitle><AlertDialogDescription>Atribuir {pending?.points} pontos ao telemóvel {pending?.phone}? Motivo: {pending?.reason}</AlertDialogDescription></AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter><AlertDialogCancel disabled={busy}>Voltar</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); void submit(); }}>{busy && <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />}Confirmar</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
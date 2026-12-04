import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { credit } = vi.hoisted(() => ({ credit: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => credit }));
vi.mock("@/lib/manual-points.functions", () => ({ creditManualPoints: vi.fn() }));
import { ManualPoints } from "@/components/restaurant/ManualPoints";
afterEach(cleanup);

describe("manual points submission", () => {
  it("requires confirmation then sends 20 points without any order", async () => {
    credit.mockReset().mockResolvedValue({ phone: "+351969000111", balance: 70, points: 20 });
    render(<QueryClientProvider client={new QueryClient()}><ManualPoints /></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText("Telemóvel do cliente"), { target: { value: "969000111" } });
    fireEvent.change(screen.getByLabelText("Pontos a atribuir"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("Motivo / referência da fatura"), { target: { value: "FT123" } });
    fireEvent.click(screen.getByRole("button", { name: "Atribuir pontos" }));
    expect(credit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(credit).toHaveBeenCalledTimes(1));
    expect(credit).toHaveBeenCalledWith({ data: { phone: "+351969000111", points: 20, reason: "FT123", requestId: expect.any(String) } });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saldo: 70 pontos."));
  });
  it("retries a failed submission with the same unique reference", async () => {
    credit.mockReset().mockRejectedValueOnce(new Error("Falha de ligação")).mockResolvedValueOnce({ phone: "+351969000111", balance: 20, points: 20 });
    render(<QueryClientProvider client={new QueryClient()}><ManualPoints /></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText("Telemóvel do cliente"), { target: { value: "969000111" } });
    fireEvent.change(screen.getByLabelText("Pontos a atribuir"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("Motivo / referência da fatura"), { target: { value: "FT123" } });
    fireEvent.click(screen.getByRole("button", { name: "Atribuir pontos" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(credit).toHaveBeenCalledTimes(2));
    expect(credit.mock.calls[1]).toEqual(credit.mock.calls[0]);
  });
});
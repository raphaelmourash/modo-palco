import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const mass = {
  id: 1, title: "Missa teste", date: "2026-11-01",
  items: [
    { id: 10, moment: "ENTRADA", songId: 1, customKey: null, customCapo: 2, slideDurations: null,
      song: { id: 1, title: "Canto A", artist: "X", defaultKey: "D", defaultCapo: 0, slides: ["D     A\nPrimeira linha", "G\nSegunda linha", "D\nTerceira"] } },
    { id: 11, moment: "SANTO", songId: 2, customKey: "E", customCapo: null, slideDurations: null,
      song: { id: 2, title: "Canto B", artist: null, defaultKey: "D", defaultCapo: 0, slides: ["D\nSanto"] } }
  ]
};
const song = { id: 5, title: "Canto", artist: "", defaultKey: "G", defaultCapo: 0, bpm: null, source: "manual", slides: ["G       C\nAmazing grace"] };

vi.mock("../services/api", async (orig) => {
  const real = await orig();
  return {
    ...real,
    fetchMassById: vi.fn(async () => mass),
    getCachedMass: vi.fn(() => null),
    fetchSong: vi.fn(async () => song),
    createSong: vi.fn(async (b) => ({ id: 9, ...b })),
    updateSong: vi.fn(async (id, b) => ({ id, ...b })),
    saveSlideDurations: vi.fn(async () => ({}))
  };
});
import StagePage from "../pages/StagePage";
import SongEditorPage from "../pages/SongEditorPage";
import * as api from "../services/api";

const stage = () => (
  <StrictMode>
    <MemoryRouter initialEntries={["/palco/1"]}>
      <Routes><Route path="/palco/:massId" element={<StagePage />} /></Routes>
    </MemoryRouter>
  </StrictMode>
);

beforeEach(() => { localStorage.clear(); vi.useRealTimers(); });

describe("Modo Palco", () => {
  it("aplica o capo do primeiro canto logo ao abrir (formas = tom − capo)", async () => {
    render(stage());
    expect(await screen.findByText("Canto A")).toBeInTheDocument();
    expect(screen.getByText("formas C")).toBeInTheDocument(); // D com capo na 2ª casa → formas de C
    expect(screen.getByText(/^C\s+G$/)).toBeInTheDocument();  // D A → C G
  });

  it("usa o tom do roteiro (customKey) e transpõe de verdade as cifras", async () => {
    render(stage());
    await screen.findByText("Canto A");
    fireEvent.keyDown(window, { key: "ArrowDown" }); fireEvent.keyDown(window, { key: "ArrowDown" }); fireEvent.keyDown(window, { key: "ArrowDown" });
    expect(await screen.findByText("Canto B")).toBeInTheDocument();
    // tom do roteiro E (original D): o rótulo e a cifra "D" do slide passam a E
    expect(screen.getAllByText("E")).toHaveLength(2);
  });

  it("avança 1 slide por vez, mesmo em StrictMode", async () => {
    vi.useFakeTimers();
    render(stage());
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    fireEvent.click(screen.getByRole("button", { name: /Ajustes/ }));
    const secs = screen.getByLabelText("Segundos por slide");
    fireEvent.change(secs, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: /Auto/ }));
    expect(screen.getByText(/Slide 1\/3/)).toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(3300); });
    expect(screen.getByText(/Slide 2\/3/)).toBeInTheDocument(); // com o bug antigo pulava para 3
  });

  it("lembra o tom escolhido por canto", async () => {
    render(stage());
    await screen.findByText("Canto A");
    fireEvent.click(screen.getByRole("button", { name: "Subir meio tom" }));
    expect(JSON.parse(localStorage.getItem("modo_palco_prefs_1"))["10"].tone).toBe(1);
  });
});

describe("Editor de canto", () => {
  it("transpõe o texto ao trocar o tom e salva em cifra-acima-da-letra", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/cantos/5"]}>
        <Routes><Route path="/cantos/:id" element={<SongEditorPage />} /></Routes>
      </MemoryRouter>
    );
    const ta = await screen.findByLabelText("Texto da cifra");
    expect(ta.value).toBe("[G]Amazing [C]grace");
    await user.selectOptions(screen.getByLabelText("Tom"), "A");
    expect(ta.value).toBe("[A]Amazing [D]grace");
    await user.click(screen.getByRole("button", { name: /Salvar/ }));
    await waitFor(() => expect(api.updateSong).toHaveBeenCalled());
    const body = api.updateSong.mock.calls[0][1];
    expect(body.defaultKey).toBe("A");
    expect(body.slides).toEqual(["A       D\nAmazing grace"]);
  });

  it("insere acorde da paleta na posição do cursor", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/cantos/5"]}>
        <Routes><Route path="/cantos/:id" element={<SongEditorPage />} /></Routes>
      </MemoryRouter>
    );
    const ta = await screen.findByLabelText("Texto da cifra");
    ta.setSelectionRange(0, 0);
    await user.click(screen.getByRole("button", { name: "Em" }));
    expect(ta.value.startsWith("[Em]")).toBe(true);
  });
});

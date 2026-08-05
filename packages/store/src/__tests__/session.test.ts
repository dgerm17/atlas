import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ACTIVE_MODULE_KEY = "atlas:activeModule";

/** Minimal in-memory `localStorage`. Enough for the two behaviours under test
 *  — read at boot, write on navigate — without pulling in jsdom. */
function fakeStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  } as Storage;
}

/** The store reads localStorage at module scope, so each case needs a fresh
 *  import against freshly seeded storage. */
async function bootWith(seed: Record<string, string>) {
  vi.stubGlobal("localStorage", fakeStorage(seed));
  vi.resetModules();
  const { useSession } = await import("../session");
  return useSession;
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("active module persistence", () => {
  it("opens on Overview with nothing persisted", async () => {
    const useSession = await bootWith({});
    expect(useSession.getState().activeModule).toBe("overview");
  });

  it("restores a module that is still registered", async () => {
    const useSession = await bootWith({ [ACTIVE_MODULE_KEY]: "kinematics" });
    expect(useSession.getState().activeModule).toBe("kinematics");
  });

  it("falls back to Overview when the persisted module no longer exists", async () => {
    // What an installed copy sees after a module is renamed or removed. The
    // router has no arm for an unknown id, so without this the window boots
    // blank with no way back.
    const useSession = await bootWith({ [ACTIVE_MODULE_KEY]: "torsion-bars" });
    expect(useSession.getState().activeModule).toBe("overview");
  });

  it("clears the stale id rather than re-testing it every launch", async () => {
    await bootWith({ [ACTIVE_MODULE_KEY]: "torsion-bars" });
    expect(localStorage.getItem(ACTIVE_MODULE_KEY)).toBeNull();
  });

  it("survives storage that throws", async () => {
    vi.stubGlobal("localStorage", {
      getItem() {
        throw new Error("denied");
      },
      setItem() {
        throw new Error("denied");
      },
      removeItem() {
        throw new Error("denied");
      },
    } as unknown as Storage);
    vi.resetModules();
    const { useSession } = await import("../session");

    expect(useSession.getState().activeModule).toBe("overview");
    expect(() => useSession.getState().setActiveModule("vehicle")).not.toThrow();
    expect(useSession.getState().activeModule).toBe("vehicle");
  });

  it("persists a navigation", async () => {
    const useSession = await bootWith({});
    useSession.getState().setActiveModule("optimizer");
    expect(localStorage.getItem(ACTIVE_MODULE_KEY)).toBe("optimizer");
  });
});

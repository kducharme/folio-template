"use client";

import { createContext, useContext, type ReactNode } from "react";

/** What a block can ask of the page it sits on. The thread provides a real
 *  host; anywhere else (project pages) a prompt action opens the thread. */
export type BlockHost = {
  sendPrompt?: (text: string) => void;
};

const Ctx = createContext<BlockHost>({});

export function BlockHostProvider({ value, children }: { value: BlockHost; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useBlockHost = () => useContext(Ctx);

/** Whether a block sits in the thread's latest turn; older turns' suggestion
 *  menus fade. Anywhere outside the thread counts as latest. */
const LatestCtx = createContext(true);

export function LatestTurnProvider({ latest, children }: { latest: boolean; children: ReactNode }) {
  return <LatestCtx.Provider value={latest}>{children}</LatestCtx.Provider>;
}

export const useLatestTurn = () => useContext(LatestCtx);

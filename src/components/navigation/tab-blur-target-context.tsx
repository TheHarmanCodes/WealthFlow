import React, { createContext, useContext, useState } from "react";
import type { View } from "react-native";

interface TabBlurTargetContextValue {
  blurTarget: React.RefObject<React.ComponentRef<typeof View> | null> | undefined;
  setTabBlurTarget: (
    ref: React.RefObject<React.ComponentRef<typeof View> | null> | undefined,
  ) => void;
}

const TabBlurTargetContext = createContext<TabBlurTargetContextValue>({
  blurTarget: undefined,
  setTabBlurTarget: () => {},
});

export function TabBlurTargetProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [blurTarget, setTabBlurTarget] = useState<
    React.RefObject<React.ComponentRef<typeof View> | null> | undefined
  >(undefined);

  return (
    <TabBlurTargetContext.Provider value={{ blurTarget, setTabBlurTarget }}>
      {children}
    </TabBlurTargetContext.Provider>
  );
}

export function useTabBlurTarget() {
  return useContext(TabBlurTargetContext);
}

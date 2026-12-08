import { Tabs } from "expo-router";
import { FloatingGlassTabBar } from "@/components/navigation/floating-glass-tab-bar";
import { TabBlurTargetProvider } from "@/components/navigation/tab-blur-target-context";

export default function TabLayout() {
  return (
    <TabBlurTargetProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
        }}
        tabBar={(props) => <FloatingGlassTabBar {...props} />}
      >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: "Stats",
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: "AI",
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: "Wallet",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
        }}
      />
      </Tabs>
    </TabBlurTargetProvider>
  );
}

import React, { useRef } from "react";
import { ScrollView, StyleSheet, View, useColorScheme } from "react-native";
import { BlurTargetView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DynamicScreenHeader } from "./dynamic-screen-header";

interface TabScreenWrapperProps {
  title: string;
  children?: React.ReactNode;
}

export function TabScreenWrapper({ title, children }: TabScreenWrapperProps) {
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const blurTargetRef = useRef<View | null>(null);
  const headerTop = Math.max(insets.top, 16);

  return (
    <View
      style={[
        styles.screenRoot,
        { backgroundColor: isDark ? "#000000" : "#F8FAFC" },
      ]}
    >
      {/* BlurTargetView wraps screen content so sibling BlurViews (header & popover) blur it live */}
      <BlurTargetView ref={blurTargetRef} style={styles.screenRoot}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.contentContainer,
            {
              // 64px header height + 12px top gap + safe-area top
              paddingTop: headerTop + 76,
              // 120 padding bottom ensures content can scroll underneath the floating glass tab bar
              paddingBottom: insets.bottom + 120,
            },
          ]}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
        >
          {children}
        </ScrollView>
      </BlurTargetView>

      {/* Shared Reusable Dynamic Top Header & Popover Overlay */}
      <DynamicScreenHeader
        title={title}
        blurTarget={blurTargetRef}
        topOffset={headerTop}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
  },
});

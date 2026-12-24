import React, { useCallback, useRef } from "react";
import { ScrollView, StyleSheet, View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";
import { BlurTargetView } from "expo-blur";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  DynamicScreenHeader,
  HEADER_TOP_MARGIN,
  type HeaderMenuItem,
} from "./dynamic-screen-header";
import { useTabBlurTarget } from "./tab-blur-target-context";

interface TabScreenWrapperProps {
  title: string;
  hideTitle?: boolean;
  lightBackgroundColor?: string;
  onBackPress?: () => void;
  menuItems?: HeaderMenuItem[];
  blurTargetRefOverride?: React.RefObject<React.ComponentRef<typeof View> | null>;
  overlay?: React.ReactNode;
  children?: React.ReactNode;
}

export function TabScreenWrapper({
  title,
  hideTitle = false,
  lightBackgroundColor = "#F8FAFC",
  onBackPress,
  menuItems = [],
  blurTargetRefOverride,
  overlay,
  children,
}: TabScreenWrapperProps) {
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === "dark";
  const internalBlurRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const blurTargetRef = blurTargetRefOverride ?? internalBlurRef;
  const { setTabBlurTarget } = useTabBlurTarget();
  const headerTop = Math.max(insets.top, 16) + HEADER_TOP_MARGIN;

  useFocusEffect(
    useCallback(() => {
      if (blurTargetRef.current) {
        setTabBlurTarget(blurTargetRef);
      }
    }, [blurTargetRef, setTabBlurTarget]),
  );

  return (
    <View
      style={[
        styles.screenRoot,
        { backgroundColor: isDark ? "#000000" : lightBackgroundColor },
      ]}
    >
      {/* BlurTargetView wraps screen content so sibling BlurViews (header & popover) blur it live */}
      <BlurTargetView ref={blurTargetRef} style={styles.screenRoot}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.contentContainer,
            {
              // Aligns scrollable title row with the fixed 40×40 three-dot ring (headerTop + 12px py-3)
              paddingTop: headerTop + 12,
              // 120 padding bottom ensures content can scroll underneath the floating glass tab bar
              paddingBottom: insets.bottom + 120,
            },
          ]}
          showsVerticalScrollIndicator={false}
          contentInsetAdjustmentBehavior="automatic"
        >
          {/* Scrollable screen title — moves with content while the three-dot ring stays fixed */}
          {!hideTitle && (
            <View className="min-h-[40px] justify-center pr-14 mb-4">
              <Text
                variant="screenTitle"
                textRole="chrome"
                numberOfLines={1}
                className="text-[28px] tracking-[-0.5px] font-jakarta-bold text-black dark:text-white"
              >
                {title}
              </Text>
            </View>
          )}
          {children}
        </ScrollView>
      </BlurTargetView>

      {/* Fixed Top-Right Three-Dots Ring & Optional Top-Left Back Button */}
      <DynamicScreenHeader
        blurTarget={blurTargetRef}
        topOffset={headerTop}
        onBackPress={onBackPress}
        menuItems={menuItems}
      />

      {overlay}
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

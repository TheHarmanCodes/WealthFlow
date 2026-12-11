import { Stack } from "expo-router";
import React from "react";
import { useColorScheme } from "react-native";

export default function TaxLayout() {
  const isDark = useColorScheme() === "dark";

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
        contentStyle: {
          backgroundColor: isDark ? "#000000" : "#F2F2F7",
        },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="salary" />
      <Stack.Screen name="gst" />
      <Stack.Screen name="freelance-gains" />
    </Stack>
  );
}

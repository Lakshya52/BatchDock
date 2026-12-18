import { createContext, useContext, useEffect, useState } from 'react';
import { Tabs } from 'expo-router';
import type { BottomTabBarButtonProps } from 'expo-router/js-tabs';
import { Package, FileText, House, QrCode, Truck } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface DispatchTabConfig {
  name: string;
  title: string;
  Icon: LucideIcon;
}

const TabFocusedContext = createContext(false);

/** Icon with a green oval that expands from the centre when the tab activates. */
function DispatchTabIcon({
  focused,
  size,
  Icon,
}: {
  focused: boolean;
  size: number;
  Icon: LucideIcon;
}) {
  const tabFocused = useContext(TabFocusedContext);
  const [progress] = useState(() => new Animated.Value(tabFocused ? 1 : 0));

  useEffect(() => {
    if (tabFocused) {
      progress.setValue(0);
    }
    const animation = Animated.timing(progress, {
      toValue: tabFocused ? 1 : 0,
      duration: tabFocused ? 220 : 140,
      easing: tabFocused ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [tabFocused, progress]);

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 1],
  });

  return (
    <View className="h-10 w-18 items-center justify-center">
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          borderRadius: 9999,
          backgroundColor: 'rgba(11, 140, 111, 0.1)',
          opacity: progress,
          transform: [{ scale }],
        }}
      />
      <Icon
        size={size ?? 22}
        color={focused ? '#0b8c6f' : '#5b6b8c'}
        strokeWidth={focused ? 2.4 : 1.8}
      />
    </View>
  );
}

/**
 * Tab button without the default Android ripple, so only the custom green
 * active oval is visible when a tab is pressed.
 */
function DispatchTabButton({
  children,
  style,
  onPress,
  onLongPress,
  href,
  android_ripple,
  hoverEffect,
  pressOpacity,
  ref,
  accessibilityLargeContentTitle,
  accessibilityShowsLargeContentViewer,
  ...pressableProps
}: BottomTabBarButtonProps) {
  void [
    href,
    android_ripple,
    hoverEffect,
    pressOpacity,
    ref,
    accessibilityLargeContentTitle,
    accessibilityShowsLargeContentViewer,
  ];

  const focused = Boolean(pressableProps['aria-selected']);

  return (
    <TabFocusedContext.Provider value={focused}>
      <Pressable
        {...pressableProps}
        onPress={onPress}
        onLongPress={onLongPress}
        style={style}
        android_ripple={{ color: 'transparent' }}>
        {children}
      </Pressable>
    </TabFocusedContext.Provider>
  );
}

/**
 * Dispatch-only persistent bottom navigation.
 * Each tab owns a nested stack so pushed work-flow screens keep the tab bar
 * visible and preserve per-tab navigation state.
 */
const DISPATCH_TABS: DispatchTabConfig[] = [
  { name: 'home', title: 'Home', Icon: House },
  { name: 'batches', title: 'Batches', Icon: Package },
  { name: 'qr-print', title: 'QR Status', Icon: QrCode },
  { name: 'dispatch', title: 'Dispatch', Icon: FileText },
  { name: 'loading', title: 'Loading', Icon: Truck },
];

export function DispatchBottomNavigation() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Always land on a tab's root screen when returning to it.
        popToTopOnBlur: true,
        tabBarButton: (props) => <DispatchTabButton {...props} />,
        tabBarActiveTintColor: '#0b8c6f',
        tabBarInactiveTintColor: '#5b6b8c',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#dfe3ee',
          height: 66 + Math.max(insets.bottom, 8),
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarItemStyle: { paddingVertical: 2 },
        tabBarIconStyle: { marginBottom: 2 },
        tabBarLabelStyle: { fontSize: 11, fontFamily: 'LexendDeca-SemiBold' },
      }}>
      {DISPATCH_TABS.map(({ name, title, Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ focused, size }) => (
              <DispatchTabIcon focused={focused} size={size} Icon={Icon} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

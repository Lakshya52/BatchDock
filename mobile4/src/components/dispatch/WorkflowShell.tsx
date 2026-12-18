import type { PropsWithChildren, ReactNode } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';

import { ScreenContainer } from '@/components/common/ScreenContainer';
import { CloseHeader } from '@/components/common/Primitives';

interface WorkflowShellProps extends PropsWithChildren {
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Rendered outside the scroll view, pinned above the bottom tab bar. */
  footer?: ReactNode;
}

/** Shell for workflow screens that use the X close header from the designs. */
export function WorkflowShell({ children, refreshing, onRefresh, footer }: WorkflowShellProps) {
  return (
    <View className="flex-1 bg-canvas">
      <CloseHeader onClose={() => router.back()} />
      <ScreenContainer edges={[]} scroll refreshing={refreshing} onRefresh={onRefresh}>
        <View className="px-5 pt-2">
          {children}
          <View className={footer ? 'h-6' : 'h-28'} />
        </View>
      </ScreenContainer>
      {footer ? (
        <View className="border-t border-[#e6e9f2] bg-canvas px-5 pb-3 pt-3">{footer}</View>
      ) : null}
    </View>
  );
}

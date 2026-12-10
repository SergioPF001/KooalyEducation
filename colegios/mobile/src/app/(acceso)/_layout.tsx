import { Stack } from 'expo-router';
import { useTema } from '@/tema/tema';

export default function LayoutAcceso() {
  const { c } = useTema();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        gestureEnabled: false,
        fullScreenGestureEnabled: false,
        contentStyle: { backgroundColor: c.background },
      }}
    />
  );
}

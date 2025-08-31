import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/useColorScheme';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  // Load SpaceMono font
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  if (!loaded) {
    return null; // Blank screen while font loads
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      {/* Status bar matches theme */}
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />

      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colorScheme === 'dark' ? '#000' : '#fff' },
          headerTitleStyle: { fontFamily: 'SpaceMono', color: colorScheme === 'dark' ? '#fff' : '#000' },
        }}
      >
        {/* Default screen */}
        <Stack.Screen
  name="index"
  options={{
    title: '',
    headerStyle: {
      backgroundColor: '#f5f5f5', // White header background
    
    },
    headerTitleStyle: {
      fontFamily: 'SpaceMono',
      color: '#000', // Black title text
    },
  }}
/>


        {/* Not found screen */}
        <Stack.Screen
          name="+not-found"
          options={{ title: 'Oops!' }}
        />
      </Stack>
    </ThemeProvider>
  );
}

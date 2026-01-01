# PlanIt iOS Migration Guide

## Recommended Approach: React Native with Expo

### Why React Native + Expo?

1. **Code Reuse**: ~70-80% of your React code can be reused
2. **Same Language**: TypeScript (no learning curve)
3. **Same Patterns**: TanStack Query, Supabase, React Router all work
4. **Native Performance**: Compiles to native iOS code
5. **Fast Development**: Expo handles builds, OTA updates, testing

---

## Migration Strategy

### Phase 1: Setup (1-2 days)

```bash
# Install Expo CLI
npm install -g expo-cli

# Create new Expo project
npx create-expo-app planit-mobile --template expo-template-blank-typescript

# Install dependencies
cd planit-mobile
npm install @supabase/supabase-js @tanstack/react-query react-native-maps
npm install expo-location expo-calendar expo-notifications
```

### Phase 2: Core Services Migration

#### ✅ Easy to Port (90% code reuse):
- **Supabase Client**: Works identically
- **TanStack Query**: Same API
- **Business Logic**: All your services (`calendarService.ts`, `locationService.ts`, etc.)
- **State Management**: React hooks, context

#### ⚠️ Needs Adaptation:
- **Navigation**: Replace `react-router-dom` → `@react-navigation/native`
- **Maps**: Replace `react-map-gl` → `react-native-maps` (native MapKit)
- **UI Components**: Replace Radix UI → React Native components or NativeBase/React Native Paper
- **Styling**: Replace Tailwind → StyleSheet or NativeWind (Tailwind for RN)

### Phase 3: Platform-Specific Features

#### iOS Native Features to Add:
- **Background Location**: Use `expo-location` with background tasks
- **Push Notifications**: `expo-notifications` for circle invites, location updates
- **Calendar Integration**: `expo-calendar` (native iOS Calendar access)
- **Haptic Feedback**: Native iOS haptics for timeline scrubbing
- **Share Sheet**: Native iOS share for invite links

---

## Alternative Options (Ranked)

### Option 2: Native Swift/SwiftUI ⭐⭐⭐⭐
**Best for**: Maximum iOS performance, App Store optimization

**Pros:**
- Best performance and battery life
- Full iOS feature access
- Best App Store ranking potential
- Native iOS look/feel

**Cons:**
- Complete rewrite required
- Need to learn Swift/SwiftUI
- Can't share code with web
- Longer development time

**Language**: Swift + SwiftUI

---

### Option 3: Capacitor ⭐⭐⭐
**Best for**: Quickest path to App Store

**Pros:**
- Wrap existing web app (minimal changes)
- Keep all your React code
- Fastest to ship

**Cons:**
- Less native feel
- Performance limitations
- Limited native iOS features
- WebView-based (feels like web)

**Language**: TypeScript (your existing code)

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap init
npx cap add ios
npx cap sync
```

---

### Option 4: Flutter ⭐⭐
**Best for**: If starting fresh

**Pros:**
- Great cross-platform
- Good performance
- Modern framework

**Cons:**
- Complete rewrite
- Need to learn Dart
- Can't reuse React code

**Language**: Dart

---

## Recommended Tech Stack for React Native

### Navigation
```bash
npm install @react-navigation/native @react-navigation/stack @react-navigation/bottom-tabs
npm install react-native-screens react-native-safe-area-context
```

### Maps
```bash
npm install react-native-maps
# Or use Expo's built-in MapView
```

### UI Components
```bash
# Option A: NativeWind (Tailwind for React Native)
npm install nativewind tailwindcss

# Option B: React Native Paper (Material Design)
npm install react-native-paper

# Option C: NativeBase
npm install native-base
```

### Location Services
```bash
npm install expo-location
# For background location tracking
```

### Calendar
```bash
npm install expo-calendar
```

---

## Code Comparison Examples

### Current (Web - React Router)
```typescript
import { useNavigate } from 'react-router-dom';

const navigate = useNavigate();
navigate('/map');
```

### React Native (React Navigation)
```typescript
import { useNavigation } from '@react-navigation/native';

const navigation = useNavigation();
navigation.navigate('Map');
```

### Current (Web - Mapbox)
```typescript
import Map, { Marker } from 'react-map-gl';

<Map mapboxAccessToken={token} ... />
```

### React Native (Native Maps)
```typescript
import MapView, { Marker } from 'react-native-maps';

<MapView ...>
  <Marker coordinate={{ latitude, longitude }} />
</MapView>
```

---

## Migration Timeline Estimate

| Phase | Duration | Effort |
|-------|----------|--------|
| Setup & Project Structure | 2-3 days | Low |
| Core Services Port | 1 week | Medium |
| UI Component Migration | 2-3 weeks | High |
| Maps & Location | 1 week | Medium |
| Native Features (Push, Calendar) | 1 week | Medium |
| Testing & Polish | 1-2 weeks | Medium |
| **Total** | **6-8 weeks** | |

---

## Key Decisions Needed

1. **UI Framework**: 
   - NativeWind (keep Tailwind) ✅ Recommended
   - React Native Paper (Material Design)
   - Custom StyleSheet

2. **Maps Provider**:
   - `react-native-maps` (uses Apple MapKit) ✅ Recommended for iOS
   - Mapbox React Native SDK (if you want consistency)

3. **State Management**:
   - Keep TanStack Query ✅
   - Add Zustand/Redux if needed

4. **Navigation Pattern**:
   - Bottom tabs (like your current nav) ✅
   - Stack navigation for detail screens

---

## Next Steps

1. **Start with Expo**: `npx create-expo-app planit-mobile`
2. **Port one page first**: Start with Home or Auth page
3. **Test on iOS Simulator**: `npx expo start --ios`
4. **Gradually migrate**: One feature at a time
5. **Keep web version**: Run both in parallel during migration

---

## Resources

- [Expo Documentation](https://docs.expo.dev/)
- [React Native Maps](https://github.com/react-native-maps/react-native-maps)
- [React Navigation](https://reactnavigation.org/)
- [NativeWind](https://www.nativewind.dev/)
- [Supabase React Native](https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native)

---

## Recommendation Summary

**✅ Use React Native with Expo** because:
- You already know TypeScript/React
- Can reuse 70-80% of code
- Native performance
- Fast development cycle
- Can ship to both iOS and Android

**Start with**: Expo + NativeWind + React Navigation + react-native-maps


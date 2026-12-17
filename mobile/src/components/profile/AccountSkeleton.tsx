import React from 'react';
import {ScrollView, StyleSheet, View} from 'react-native';
import {Stack} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Card, CONTENT_WIDTH, Skeleton} from '@/components/ui';
import {colors, spacing} from '@/styles/tokens';

/** Layout-matched skeleton for AccountScreen during auth hydration (zero flash/jump). */
export function AccountSkeleton() {
    const insets = useSafeAreaInsets();
    return (
        <View style={styles.root}>
            <Stack.Screen options={{headerShown: false}}/>
            <ScrollView
                style={styles.root}
                contentInsetAdjustmentBehavior="never"
                automaticallyAdjustContentInsets={false}
                contentContainerStyle={[styles.scrollContent, {paddingBottom: Math.max(insets.bottom + 96, 112)}]}>
                <View style={[styles.hero, {paddingTop: insets.top + spacing.sm}]}>
                    <View style={styles.topRow}>
                        <Skeleton width={56} height={22} style={styles.heroPill}/>
                        <View style={styles.icons}>
                            <Skeleton width={32} height={32} style={styles.heroCircle}/>
                            <Skeleton width={32} height={32} style={styles.heroCircle}/>
                        </View>
                    </View>
                    <View style={styles.identity}>
                        <Skeleton width={60} height={60} style={styles.heroAvatar}/>
                        <View style={styles.flex}>
                            <Skeleton width="60%" height={16} style={styles.heroPill}/>
                            <Skeleton width="46%" height={12} style={[styles.heroPill, styles.mt]}/>
                            <Skeleton width={80} height={20} style={[styles.heroPill, styles.mt]}/>
                        </View>
                    </View>
                </View>
                <View style={styles.body}>
                    <Card>
                        <Skeleton width={128} height={16}/>
                        <View style={styles.iconRow}>
                            {[0, 1, 2, 3, 4].map(idx => (
                                <View key={idx} style={styles.iconCol}>
                                    <Skeleton width={38} height={38} style={styles.circle}/>
                                    <Skeleton width={42} height={10}/>
                                </View>
                            ))}
                        </View>
                    </Card>
                    <Card>
                        <View style={styles.iconRow}>
                            {[0, 1, 2, 3, 4].map(idx => (
                                <View key={idx} style={styles.iconCol}>
                                    <Skeleton width={40} height={40} style={styles.circle}/>
                                    <Skeleton width={40} height={10}/>
                                </View>
                            ))}
                        </View>
                    </Card>
                    <Card>
                        <Skeleton width="72%" height={15}/>
                        <Skeleton width="58%" height={15}/>
                    </Card>
                </View>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {flex: 1, backgroundColor: colors.canvas},
    scrollContent: {gap: spacing.lg},
    body: {width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: spacing.lg, gap: spacing.lg},
    hero: {paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.md, backgroundColor: colors.canvas},
    topRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
    icons: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
    identity: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
    flex: {flex: 1},
    mt: {marginTop: spacing.xs6},
    heroPill: {borderRadius: 8},
    heroCircle: {borderRadius: 10},
    heroAvatar: {borderRadius: 30},
    iconRow: {flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs},
    iconCol: {flex: 1, alignItems: 'center', gap: spacing.xs},
    circle: {borderRadius: 20},
});

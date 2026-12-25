import React, {useEffect, useState} from 'react';
import {AccessibilityInfo, Animated, Easing, StyleSheet} from 'react-native';
import Svg, {Circle, Ellipse, G, Path, Rect} from 'react-native-svg';
import {colors} from '@/styles/tokens';

/** Same friendly UAV as the web popup: hard hat and wrench while the system is upgraded, sad when the phone is offline. */
export function CuteUavMascot({mood}: { mood: 'upgrading' | 'lost' }) {
    const [lift] = useState(() => new Animated.Value(0));

    useEffect(() => {
        let loop: Animated.CompositeAnimation | undefined;
        let active = true;
        void AccessibilityInfo.isReduceMotionEnabled().catch(() => true).then(reduce => {
            if (!active || reduce) return;
            const move = (toValue: number) =>
                Animated.timing(lift, {toValue, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true});
            loop = Animated.loop(Animated.sequence([move(-7), move(0)]));
            loop.start();
        });
        return () => {
            active = false;
            loop?.stop();
        };
    }, [lift]);

    return (
        <Animated.View
            style={[styles.wrap, {transform: [{translateY: lift}]}]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <Svg width={210} height={154} viewBox="0 0 240 176">
                <Path d="M28 120a16 16 0 0 1 6-31 22 22 0 0 1 42-6 18 18 0 0 1 10 34z" fill={colors.mascotCloud}/>
                <Path d="M164 132a13 13 0 0 1 4-25 18 18 0 0 1 34-5 15 15 0 0 1 9 28z" fill={colors.mascotCloud}/>
                <Path d="M84 84 48 64M156 84l36-20" stroke={colors.slate} strokeWidth={7} strokeLinecap="round"/>
                <Path d="M48 64V54M192 64V54" stroke={colors.slate} strokeWidth={5} strokeLinecap="round"/>
                <Ellipse cx={48} cy={52} rx={30} ry={5} fill={colors.muted}/>
                <Ellipse cx={192} cy={52} rx={30} ry={5} fill={colors.muted}/>
                <Path d="M96 132l-8 18h18M144 132l8 18h-18" fill="none" stroke={colors.slate} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>
                <Rect x={72} y={58} width={96} height={78} rx={34} fill={colors.surface} stroke={colors.primary} strokeWidth={5}/>
                <Rect x={84} y={76} width={72} height={42} rx={20} fill={colors.slate900}/>
                <Ellipse cx={105} cy={94} rx={7} ry={9} fill={colors.white}/>
                <Ellipse cx={135} cy={94} rx={7} ry={9} fill={colors.white}/>
                <Circle cx={107} cy={91} r={2.6} fill={colors.slate900}/>
                <Circle cx={137} cy={91} r={2.6} fill={colors.slate900}/>
                <Circle cx={93} cy={106} r={4.5} fill={colors.mascotCheek}/>
                <Circle cx={147} cy={106} r={4.5} fill={colors.mascotCheek}/>
                <Path d={mood === 'upgrading' ? 'M113 105q7 8 14 0' : 'M113 110q7-7 14 0'} fill="none" stroke={colors.white} strokeWidth={3} strokeLinecap="round"/>
                {mood === 'upgrading' ? (
                    <>
                        <Path d="M90 60a30 27 0 0 1 60 0z" fill={colors.mascotHat}/>
                        <Rect x={82} y={57} width={76} height={8} rx={4} fill={colors.mascotHatBrim}/>
                        <Rect x={115} y={32} width={10} height={26} rx={5} fill={colors.mascotHatBrim}/>
                        <G transform="rotate(28 176 116)">
                            <Rect x={172} y={104} width={8} height={34} rx={4} fill={colors.slate}/>
                            <Path d="M176 88a11 11 0 0 1 11 11 11 11 0 0 1-22 0 11 11 0 0 1 6-10v9h10v-9z" fill={colors.slate}/>
                        </G>
                    </>
                ) : (
                    <>
                        <Path d="M120 58V42" stroke={colors.slate} strokeWidth={4} strokeLinecap="round"/>
                        <Circle cx={120} cy={38} r={5} fill={colors.muted}/>
                        <Path d="M106 28q14-13 28 0" fill="none" stroke={colors.muted} strokeWidth={4} strokeLinecap="round" strokeDasharray="5 7"/>
                    </>
                )}
            </Svg>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    wrap: {alignItems: 'center', paddingTop: 8},
});

import React from 'react';
import {NativeTabs} from 'expo-router/native-tabs';
import {useNotifications} from '@/hooks/useNotifications';
import {useAuth} from '@/providers/AuthContext';
import {useI18n} from '@/providers/I18nContext';
import {colors} from '@/styles/tokens';

/**
 * System Liquid Glass tab bar aligned with Shopee buyer & seller journey:
 * Trang chủ -> Khám phá -> Dự án -> Thông báo -> Tôi
 */
export default function CustomerTabs() {
    const {t} = useI18n();
    const {status} = useAuth();
    const {unreadCount} = useNotifications();
    const badgeCount = status === 'signed-in' ? unreadCount : 0;
    return (
        <NativeTabs tintColor={colors.primary} minimizeBehavior="never" disableTransparentOnScrollEdge>
            <NativeTabs.Trigger name="home">
                <NativeTabs.Trigger.Icon sf={{default: 'house', selected: 'house.fill'}} md="home"/>
                <NativeTabs.Trigger.Label>{t('mobile.nav.home')}</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="services">
                <NativeTabs.Trigger.Icon sf={{default: 'square.grid.2x2', selected: 'square.grid.2x2.fill'}} md="grid_view"/>
                <NativeTabs.Trigger.Label>{t('mobile.nav.explore')}</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="missions">
                <NativeTabs.Trigger.Icon sf={{default: 'folder', selected: 'folder.fill'}} md="folder"/>
                <NativeTabs.Trigger.Label>{t('mobile.overnight.navProjects')}</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="notifications">
                <NativeTabs.Trigger.Icon sf={{default: 'bell', selected: 'bell.fill'}} md="notifications"/>
                <NativeTabs.Trigger.Label>{t('nav.notifications')}</NativeTabs.Trigger.Label>
                {badgeCount > 0 && <NativeTabs.Trigger.Badge>{badgeCount > 99 ? '99+' : String(badgeCount)}</NativeTabs.Trigger.Badge>}
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="account">
                <NativeTabs.Trigger.Icon sf={{default: 'person.crop.circle', selected: 'person.crop.circle.fill'}} md="account_circle"/>
                <NativeTabs.Trigger.Label>{t('mobile.nav.me')}</NativeTabs.Trigger.Label>
            </NativeTabs.Trigger>
        </NativeTabs>
    );
}

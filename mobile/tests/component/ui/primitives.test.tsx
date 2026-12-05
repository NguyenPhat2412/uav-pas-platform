import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {fireEvent, screen} from '@testing-library/react';
import {Text} from 'react-native';
import {
    AppText, Badge, Button, Card, ChipGroup, EmptyState, ErrorState, KeyboardAnchor, LoadingState, Screen,
    SectionTitle, TextField,
} from '@/components/ui';
import {GlassSelectCards, GlassSelectField} from '@/components/ui/GlassSelect';
import {renderWithProviders} from '../_setup/render';

describe('ui primitives', () => {
    test('Button fires onPress and blocks presses while loading or disabled', () => {
        const onPress = vi.fn();
        renderWithProviders(
            <>
                <Button label="Lưu" onPress={onPress}/>
                <Button label="Đang lưu" onPress={onPress} loading tone="danger" size="sm"/>
                <Button label="Khoá" onPress={onPress} disabled tone="ghost"/>
            </>,
        );
        fireEvent.click(screen.getByRole('button', {name: 'Lưu'}));
        fireEvent.click(screen.getByRole('button', {name: 'Đang lưu'}));
        fireEvent.click(screen.getByRole('button', {name: 'Khoá'}));
        expect(onPress).toHaveBeenCalledTimes(1);
    });

    test('Card is pressable only with onPress', () => {
        const onPress = vi.fn();
        renderWithProviders(
            <>
                <Card><Text>Tĩnh</Text></Card>
                <Card onPress={onPress} accessibilityLabel="Mở thẻ"><Text>Bấm</Text></Card>
            </>,
        );
        expect(screen.queryAllByRole('button')).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', {name: 'Mở thẻ'}));
        expect(onPress).toHaveBeenCalled();
    });

    test('TextField shows error over hint and toggles password visibility', () => {
        const onChangeText = vi.fn();
        renderWithProviders(
            <>
                <TextField label="Mật khẩu" secureTextEntry value="abc" onChangeText={onChangeText} error="Sai mật khẩu" hint="ẩn"/>
                <TextField label="Ghi chú" hint="Tối đa 200 ký tự" optional/>
            </>,
        );
        expect(screen.getByRole('alert').textContent).toBe('Sai mật khẩu');
        expect(screen.queryByText('ẩn')).toBeNull();
        expect(screen.getByText('Tối đa 200 ký tự')).toBeTruthy();
        const input = screen.getByLabelText('Mật khẩu') as HTMLInputElement;
        expect(input.type).toBe('password');
        const eyes = screen.getAllByRole('button');
        fireEvent.click(eyes[0]);
        expect((screen.getByLabelText('Mật khẩu') as HTMLInputElement).type).not.toBe('password');
        fireEvent.focus(input);
        fireEvent.blur(input);
        fireEvent.change(input, {target: {value: 'xyz'}});
        expect(onChangeText).toHaveBeenCalledWith('xyz');
    });

    test('ChipGroup marks the active chip and reports changes, wrapped or scrolling', () => {
        const onChange = vi.fn();
        const options = [{value: 'a', label: 'Tất cả'}, {value: 'b', label: 'Đang bay'}];
        const {rerender} = renderWithProviders(<ChipGroup options={options} value="a" onChange={onChange}/>);
        fireEvent.click(screen.getByRole('button', {name: 'Đang bay'}));
        expect(onChange).toHaveBeenCalledWith('b');
        rerender(<ChipGroup options={options} value="b" onChange={onChange} wrap/>);
        fireEvent.click(screen.getByRole('button', {name: 'Tất cả'}));
        expect(onChange).toHaveBeenLastCalledWith('a');
    });

    test('state views render message, retry action and badge text', () => {
        const onRetry = vi.fn();
        renderWithProviders(
            <Screen onRefresh={() => undefined} edges={['top']}>
                <SectionTitle title="Nhiệm vụ" action={<Text>Xem tất cả</Text>}/>
                <AppText variant="display">Tiêu đề</AppText>
                <Badge label="Sẵn sàng"/>
                <ErrorState message="Lỗi tải" retryLabel="Thử lại" onRetry={onRetry}/>
                <EmptyState message="Chưa có dữ liệu" action={<Text>Tạo mới</Text>}/>
                <LoadingState label="Đang tải"/>
                <KeyboardAnchor><Text>Gửi</Text></KeyboardAnchor>
            </Screen>,
        );
        expect(screen.getByText('Nhiệm vụ')).toBeTruthy();
        expect(screen.getByText('Sẵn sàng')).toBeTruthy();
        expect(screen.getByText('Chưa có dữ liệu')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Thử lại'}));
        expect(onRetry).toHaveBeenCalled();
    });

    test('Screen without scroll still renders its column', () => {
        renderWithProviders(<Screen scroll={false}><Text>Nội dung</Text></Screen>);
        expect(screen.getByText('Nội dung')).toBeTruthy();
    });

    test('GlassSelect cards and field report the chosen option', () => {
        const onChange = vi.fn();
        const options = [{value: 'vi', label: 'Tiếng Việt'}, {value: 'en', label: 'English'}];
        renderWithProviders(
            <>
                <GlassSelectCards label="Ngôn ngữ" value="vi" options={options} onChange={onChange}/>
                <GlassSelectField label="Ngôn ngữ 2" value="en" options={options} onChange={onChange}/>
            </>,
        );
        fireEvent.click(screen.getAllByRole('radio', {name: /English/})[0]);
        expect(onChange).toHaveBeenCalledWith('en');
        screen.getAllByRole('button').forEach(b => fireEvent.click(b));
        screen.getAllByRole('radio').forEach(b => fireEvent.click(b));
        expect(onChange).toHaveBeenCalledWith('vi');
    });
});
